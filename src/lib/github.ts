import type {
  DashboardData,
  GithubCommit,
  GithubIssue,
  GithubPull,
  GithubPullDetail,
  GithubRelease,
  GithubRepo,
  GithubWorkflowRun,
  MergedPrSummary,
  MetricsEntry,
  OpenPrForDependabot,
} from "../domain/types";
import { recentMergedPrs } from "../domain/stats";

const API_BASE = "https://api.github.com";
const REPO = "kitta81/todo-app";
/** TODOアプリ側 CI が蓄積するテスト／カバレッジ履歴（metrics ブランチ）。 */
export const METRICS_HISTORY_URL =
  "https://raw.githubusercontent.com/kitta81/todo-app/metrics/metrics/history.json";
/** PR 詳細を取得する直近マージ済み PR の件数。 */
export const PR_DETAIL_LIMIT = 20;
/** ストリーク集計のために取得する直近コミットの件数。 */
export const COMMIT_HISTORY_LIMIT = 100;
/** Dependabot 未処理 PR と直近コミットの集計対象リポジトリ。 */
export const TARGET_REPOS = [
  "todo-app",
  "reading-log",
  "pomodoro-timer",
  "firefly-lights",
  "bug-shooter",
  "todo-dev-dashboard",
  "muse-showcase",
] as const;
export const CACHE_KEY = "todo-dev-dashboard:cache:v3";
/** キャッシュの有効期間（10分）。 */
export const CACHE_TTL_MS = 10 * 60 * 1000;

interface CacheEntry {
  fetchedAt: number;
  data: DashboardData;
}

export interface LoadResult {
  data: DashboardData;
  /** データの取得時刻（epoch ms）。キャッシュの場合はキャッシュした時刻。 */
  fetchedAt: number;
  /** ネットワークから取得できずキャッシュを表示している場合は true。 */
  stale: boolean;
}

function readCache(): CacheEntry | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (typeof parsed.fetchedAt !== "number" || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(entry: CacheEntry): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // 容量超過などで保存できなくても表示は継続する
  }
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${path} が ${response.status} を返しました`);
  }
  return (await response.json()) as T;
}

interface SearchResult {
  total_count: number;
}

/** metrics 履歴を取得する。失敗してもダッシュボード全体は表示できるよう空配列を返す。 */
async function fetchMetricsHistory(): Promise<MetricsEntry[]> {
  try {
    const response = await fetch(METRICS_HISTORY_URL);
    if (!response.ok) return [];
    const parsed = (await response.json()) as unknown;
    return Array.isArray(parsed) ? (parsed as MetricsEntry[]) : [];
  } catch {
    return [];
  }
}

/**
 * 直近のマージ済み PR の詳細（変更行数・ファイル数・レビューコメント数）を取得する。
 * 1件の失敗で全体を落とさないよう、成功した分だけを返す。
 */
async function fetchPrDetails(
  pulls: GithubPull[],
): Promise<GithubPullDetail[]> {
  const targets = recentMergedPrs(pulls, PR_DETAIL_LIMIT);
  const results = await Promise.allSettled(
    targets.map((pull) =>
      fetchJson<GithubPullDetail>(`/repos/${REPO}/pulls/${pull.number}`),
    ),
  );
  return results
    .filter(
      (result): result is PromiseFulfilledResult<GithubPullDetail> =>
        result.status === "fulfilled",
    )
    .map((result) => result.value);
}

interface SearchIssuesResult {
  total_count: number;
  items: {
    number: number;
    title: string;
    html_url: string;
    state: string;
    created_at: string;
    repository_url: string;
    user: { login: string } | null;
  }[];
}

/**
 * オープン中の PR を search API で1回だけ取得する。
 * 7リポジトリ分を1クエリにまとめ、未認証の制限（60/hour/IP）に
 * 配慮して追加の呼び出しはこの1回に抑える。items が無ければ空配列にする。
 * Search API は未認証時の制限が厳しいため、失敗時は undefined を返し、
 * ダッシュボード全体の読み込みを落とさない（カードは「-」表示になる）。
 */
async function fetchDependabotOpenPrs(): Promise<
  OpenPrForDependabot[] | undefined
> {
  try {
    const [owner] = REPO.split("/");
    const repos = TARGET_REPOS.map((repo) => `repo:${owner}/${repo}`).join("+");
    const result = await fetchJson<SearchIssuesResult>(
      `/search/issues?q=author:dependabot%5Bbot%5D+type:pr+is:open+${repos}&per_page=100`,
    );
    const items = Array.isArray(result.items) ? result.items : [];
    return items.map((item) => ({
      number: item.number,
      title: item.title,
      html_url: item.html_url,
      repo: item.repository_url.split("/").at(-1) ?? "",
      state: item.state,
      user: item.user,
    }));
  } catch {
    return undefined;
  }
}

interface SearchCommitsResult {
  total_count: number;
  items: {
    commit: {
      committer: { date: string } | null;
    };
  }[];
}

/** 直近コミット取得で辿る最大ページ数（1ページ100件）。 */
export const COMMIT_SEARCH_MAX_PAGES = 3;

/**
 * 対象リポジトリの直近コミットの日時（committer date）を search API で取得する。
 * 7リポジトリ分を1クエリにまとめ、直近7日で100件を超えるため
 * 最大 COMMIT_SEARCH_MAX_PAGES ページまで辿る。日付の絞り込みは
 * タイムゾーンのずれを吸収するため8日前からとし、日別集計側で
 * 直近7日に切り取る。失敗時は undefined を返し、ダッシュボード全体の
 * 読み込みを落とさない（カードはプレースホルダ表示になる）。
 */
async function fetchRecentCommitDates(): Promise<string[] | undefined> {
  try {
    const [owner] = REPO.split("/");
    const repos = TARGET_REPOS.map((repo) => `repo:${owner}/${repo}`).join("+");
    const since = new Date(Date.now() - 8 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const dates: string[] = [];
    for (let page = 1; page <= COMMIT_SEARCH_MAX_PAGES; page++) {
      const result = await fetchJson<SearchCommitsResult>(
        `/search/commits?q=${repos}+committer-date:%3E%3D${since}` +
          `&sort=committer-date&order=desc&per_page=100&page=${page}`,
      );
      const items = Array.isArray(result.items) ? result.items : [];
      for (const item of items) {
        const date = item?.commit?.committer?.date;
        if (date) dates.push(date);
      }
      if (items.length < 100 || dates.length >= result.total_count) break;
    }
    return dates;
  } catch {
    return undefined;
  }
}

interface SearchMergedPrsResult {
  total_count: number;
  items: {
    number: number;
    html_url: string;
    repository_url: string;
    pull_request?: { merged_at: string | null } | null;
  }[];
}

/**
 * 対象リポジトリのマージ済み PR（直近100件）を search API で1回だけ取得する。
 * Dependabot・直近コミット取得と同じく、未認証の制限（60/hour/IP）に
 * 配慮して7リポジトリ分を1クエリにまとめる。更新日時の新しい順に取るため、
 * 直近100件に入らないリポジトリは「該当なし」として表示される。
 * 失敗時は undefined を返し、ダッシュボード全体の読み込みを落とさない。
 */
async function fetchMergedPrsByRepo(): Promise<MergedPrSummary[] | undefined> {
  try {
    const [owner] = REPO.split("/");
    const repos = TARGET_REPOS.map((repo) => `repo:${owner}/${repo}`).join("+");
    const result = await fetchJson<SearchMergedPrsResult>(
      `/search/issues?q=type:pr+is:merged+${repos}&sort=updated&order=desc&per_page=100`,
    );
    const items = Array.isArray(result.items) ? result.items : [];
    return items.map((item) => ({
      number: item.number,
      html_url: item.html_url,
      repo: item.repository_url.split("/").at(-1) ?? "",
      merged_at: item.pull_request?.merged_at ?? null,
    }));
  } catch {
    return undefined;
  }
}

interface OpenItemsResult {
  total: number;
  items: { repo: string; state: string; created_at: string }[];
}

/**
 * 対象リポジトリのオープン中 PR / Issue を search API で1回だけ取得する。
 * total_count（総数カード）と items（リポジトリ別ランキング）の両方に使い、
 * 追加の呼び出しはしない。items は最大100件のため、総数がそれを超えると
 * ランキングは取得できた範囲の集計になる。失敗時は undefined を返し、
 * ダッシュボード全体の読み込みを落とさない。
 */
async function fetchOpenItems(
  kind: "pr" | "issue",
): Promise<OpenItemsResult | undefined> {
  try {
    const [owner] = REPO.split("/");
    const repos = TARGET_REPOS.map((repo) => `repo:${owner}/${repo}`).join("+");
    const result = await fetchJson<SearchIssuesResult>(
      `/search/issues?q=type:${kind}+is:open+${repos}&per_page=100`,
    );
    if (typeof result.total_count !== "number") return undefined;
    const items = Array.isArray(result.items) ? result.items : [];
    return {
      total: result.total_count,
      items: items.map((item) => ({
        repo: item.repository_url.split("/").at(-1) ?? "",
        state: item.state,
        created_at: typeof item.created_at === "string" ? item.created_at : "",
      })),
    };
  } catch {
    return undefined;
  }
}

/**
 * 対象リポジトリの直近に作成された Issue / PR の作成日時を search API で1回だけ取得する。
 * 日付の絞り込みはタイムゾーンのずれを吸収するため8日前からとし、
 * 直近7日間の切り取りは集計側（newIssuesLast7Days / newPrsLast7Days）で行う。最大100件。
 * 失敗時は undefined を返し、ダッシュボード全体の読み込みを落とさない。
 */
async function fetchRecentCreatedDates(
  kind: "issue" | "pr",
): Promise<string[] | undefined> {
  try {
    const [owner] = REPO.split("/");
    const repos = TARGET_REPOS.map((repo) => `repo:${owner}/${repo}`).join("+");
    const since = new Date(Date.now() - 8 * 86_400_000).toISOString().slice(0, 10);
    const result = await fetchJson<SearchIssuesResult>(
      `/search/issues?q=type:${kind}+created:%3E%3D${since}+${repos}&sort=created&order=desc&per_page=100`,
    );
    const items = Array.isArray(result.items) ? result.items : [];
    return items
      .map((item) => item.created_at)
      .filter((date): date is string => typeof date === "string" && date !== "");
  } catch {
    return undefined;
  }
}

async function fetchDashboardData(): Promise<DashboardData> {
  const [
    repo,
    releases,
    pulls,
    runs,
    mergedSearch,
    closedIssueSearch,
    closedIssues,
    metrics,
    commits,
    dependabotOpenPrs,
    recentCommitDates,
    mergedPrsByRepo,
    openPrs,
    openIssues,
    recentIssueCreatedDates,
    recentPrCreatedDates,
  ] = await Promise.all([
    fetchJson<GithubRepo>(`/repos/${REPO}`),
    fetchJson<GithubRelease[]>(`/repos/${REPO}/releases?per_page=100`),
    fetchJson<GithubPull[]>(`/repos/${REPO}/pulls?state=closed&per_page=100`),
    fetchJson<{ workflow_runs: GithubWorkflowRun[] }>(
      `/repos/${REPO}/actions/runs?per_page=100`,
    ),
    fetchJson<SearchResult>(
      `/search/issues?q=repo:${REPO}+type:pr+is:merged&per_page=1`,
    ),
    fetchJson<SearchResult>(
      `/search/issues?q=repo:${REPO}+type:issue+is:closed&per_page=1`,
    ),
    fetchJson<GithubIssue[]>(`/repos/${REPO}/issues?state=closed&per_page=100`),
    fetchMetricsHistory(),
    fetchJson<GithubCommit[]>(
      `/repos/${REPO}/commits?per_page=${COMMIT_HISTORY_LIMIT}`,
    ),
    fetchDependabotOpenPrs(),
    fetchRecentCommitDates(),
    fetchMergedPrsByRepo(),
    fetchOpenItems("pr"),
    fetchOpenItems("issue"),
    fetchRecentCreatedDates("issue"),
    fetchRecentCreatedDates("pr"),
  ]);
  const prDetails = await fetchPrDetails(pulls);
  return {
    repo,
    releases: releases.filter((release) => !release.draft),
    pulls,
    runs: runs.workflow_runs,
    mergedPrTotal: mergedSearch.total_count,
    closedIssueTotal: closedIssueSearch.total_count,
    prDetails,
    closedIssues,
    metrics,
    commits,
    dependabotOpenPrs,
    recentCommitDates,
    mergedPrsByRepo,
    openPrTotal: openPrs?.total,
    openIssueTotal: openIssues?.total,
    openPrsByRepo: openPrs?.items,
    openIssuesByRepo: openIssues?.items,
    recentIssueCreatedDates,
    recentPrCreatedDates,
  };
}

/**
 * ダッシュボード用データを取得する。
 * - キャッシュが新鮮（10分以内）で force でなければキャッシュを返す
 * - 取得に失敗したら、古くてもキャッシュがあれば stale=true で返す
 * - キャッシュも無ければ例外を投げる
 */
export async function loadDashboardData(force = false): Promise<LoadResult> {
  const cached = readCache();
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { data: cached.data, fetchedAt: cached.fetchedAt, stale: false };
  }
  try {
    const data = await fetchDashboardData();
    const entry: CacheEntry = { fetchedAt: Date.now(), data };
    writeCache(entry);
    return { data, fetchedAt: entry.fetchedAt, stale: false };
  } catch (error) {
    if (cached) {
      return { data: cached.data, fetchedAt: cached.fetchedAt, stale: true };
    }
    throw error;
  }
}
