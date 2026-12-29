import type {
  GithubIssue,
  GithubPull,
  GithubWorkflowRun,
  MergedPrSummary,
  OpenIssueSummary,
  OpenPrForDependabot,
  OpenPrSummary,
} from './types';

/** 対象ワークフローの表示名（todo-app の .github/workflows/ci.yml の name）。 */
export const CI_WORKFLOW_NAME = 'CI';

/** 全ワークフロー実行から CI ワークフローのものだけを取り出す。 */
export function filterCiRuns(runs: GithubWorkflowRun[]): GithubWorkflowRun[] {
  return runs.filter((run) => run.name === CI_WORKFLOW_NAME);
}

export interface CiSuccessStats {
  /** 成功率の母数（成功＋失敗で完了した実行数）。 */
  total: number;
  success: number;
  failure: number;
  /** 0〜1 の成功率。対象がなければ null。 */
  rate: number | null;
}

/**
 * CI の成功率を集計する。
 * 母数は「完了していて結論が success / failure」の実行のみ
 * （キャンセルやスキップは成功率の評価から外す）。
 */
export function ciSuccessStats(runs: GithubWorkflowRun[]): CiSuccessStats {
  const completed = runs.filter((run) => run.status === 'completed');
  const success = completed.filter((run) => run.conclusion === 'success').length;
  const failure = completed.filter((run) => run.conclusion === 'failure').length;
  const total = success + failure;
  return { total, success, failure, rate: total === 0 ? null : success / total };
}

/**
 * 成功した CI 実行の平均所要時間（秒）。
 * created_at から updated_at までの差分で測る。対象がなければ null。
 */
export function ciAverageDurationSec(runs: GithubWorkflowRun[]): number | null {
  const durations = runs
    .filter((run) => run.status === 'completed' && run.conclusion === 'success')
    .map((run) => (Date.parse(run.updated_at) - Date.parse(run.created_at)) / 1000)
    .filter((sec) => Number.isFinite(sec) && sec >= 0);
  if (durations.length === 0) return null;
  return durations.reduce((sum, sec) => sum + sec, 0) / durations.length;
}

export interface CiTrendPoint {
  id: number;
  conclusion: string | null;
  createdAt: string;
  htmlUrl: string;
}

/** CI 実行結果の推移（古い順）。直近 limit 件だけを返す。 */
export function ciTrend(runs: GithubWorkflowRun[], limit = 30): CiTrendPoint[] {
  return [...runs]
    .filter((run) => run.status === 'completed')
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .slice(-limit)
    .map((run) => ({
      id: run.id,
      conclusion: run.conclusion,
      createdAt: run.created_at,
      htmlUrl: run.html_url,
    }));
}

/** 日付をその週の月曜日（ローカル日付）の 00:00 に切り下げる。 */
function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=日曜
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function weekKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface WeeklyCount {
  /** 週の開始日（月曜）の 'YYYY-MM-DD'。 */
  weekStart: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
  count: number;
}

/**
 * マージ済み PR を週ごとに数える。直近 weeks 週分を、0 件の週も含めて返す。
 * now はテストしやすいよう引数で受ける。
 */
export function weeklyMergedPrCounts(
  pulls: GithubPull[],
  weeks = 12,
  now: Date = new Date(),
): WeeklyCount[] {
  const currentWeekStart = startOfWeek(now);
  const buckets: WeeklyCount[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(currentWeekStart);
    start.setDate(start.getDate() - i * 7);
    buckets.push({
      weekStart: weekKey(start),
      label: `${start.getMonth() + 1}/${start.getDate()}`,
      count: 0,
    });
  }
  const indexByKey = new Map(buckets.map((bucket, i) => [bucket.weekStart, i]));
  for (const pull of pulls) {
    if (!pull.merged_at) continue;
    const key = weekKey(startOfWeek(new Date(pull.merged_at)));
    const index = indexByKey.get(key);
    if (index !== undefined) buckets[index].count += 1;
  }
  return buckets;
}

export interface ThisWeekMergedPrs {
  /** 今週（月曜始まり）にマージされた PR 数。 */
  count: number;
  /** 週の開始日（月曜）の 'YYYY-MM-DD'。 */
  weekStart: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
}

/**
 * 今週にマージされた PR の件数を数える。
 * 未マージと無効な日付は数えない。merged_at はマージ実績のため、
 * クライアント時刻とのわずかなずれで未来に見えても数える。
 * now はテストしやすいよう引数で受ける。
 */
export function mergedPrsThisWeek(
  pulls: GithubPull[],
  now: Date = new Date(),
): ThisWeekMergedPrs {
  const start = startOfWeek(now);
  const count = pulls.filter((pull) => {
    if (!pull.merged_at) return false;
    const merged = new Date(pull.merged_at);
    if (!Number.isFinite(merged.getTime())) return false;
    return merged >= start;
  }).length;
  return {
    count,
    weekStart: weekKey(start),
    label: `${start.getMonth() + 1}/${start.getDate()}`,
  };
}

export interface Last7DaysMergedPrs {
  /** 今日を含む直近7日間にマージされた PR 数。 */
  count: number;
  /** 集計開始日（6日前）の 'YYYY-MM-DD'。 */
  startDate: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
}

/**
 * 今日を含む直近7日間（6日前の0時以降）にマージされた PR の件数を数える。
 * 未マージと無効な日付は数えない。merged_at はマージ実績のため、
 * クライアント時刻とのわずかなずれで未来に見えても数える。
 * now はテストしやすいよう引数で受ける。
 */
export function mergedPrsLast7Days(
  pulls: GithubPull[],
  now: Date = new Date(),
): Last7DaysMergedPrs {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - 6);
  const startTimestamp = start.getTime();
  const count = pulls.filter((pull) => {
    if (!pull.merged_at) return false;
    const mergedTime = Date.parse(pull.merged_at);
    if (!Number.isFinite(mergedTime)) return false;
    return mergedTime >= startTimestamp;
  }).length;
  return {
    count,
    startDate: weekKey(start),
    label: `${start.getMonth() + 1}/${start.getDate()}`,
  };
}

export interface Last7DaysNewIssues {
  /** 今日を含む直近7日間に作成された Issue 数。 */
  count: number;
  /** 集計開始日（6日前）の 'YYYY-MM-DD'。 */
  startDate: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
}

/**
 * 今日を含む直近7日間（6日前の0時以降）に作成された Issue の件数を数える。
 * 無効な日付は数えない。作成日時は実績のため、クライアント時刻との
 * わずかなずれで未来に見えても数える（直近7日間のマージ数と同じ扱い）。
 * now はテストしやすいよう引数で受ける。
 */
function createdLast7Days(
  createdDates: string[],
  now: Date,
): Last7DaysNewIssues {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - 6);
  const startTimestamp = start.getTime();
  const count = createdDates.filter((raw) => {
    const createdTime = Date.parse(raw);
    if (!Number.isFinite(createdTime)) return false;
    return createdTime >= startTimestamp;
  }).length;
  return {
    count,
    startDate: weekKey(start),
    label: `${start.getMonth() + 1}/${start.getDate()}`,
  };
}

export function newIssuesLast7Days(
  createdDates: string[],
  now: Date = new Date(),
): Last7DaysNewIssues {
  return createdLast7Days(createdDates, now);
}

export interface Last7DaysNewPrs {
  /** 今日を含む直近7日間に作成された PR 数。 */
  count: number;
  /** 集計開始日（6日前）の 'YYYY-MM-DD'。 */
  startDate: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
}

/**
 * 今日を含む直近7日間（6日前の0時以降）に作成された PR の件数を数える。
 * 無効な日付は数えない。作成日時は実績のため、クライアント時刻との
 * わずかなずれで未来に見えても数える（直近7日間の新規Issue数と同じ扱い）。
 * now はテストしやすいよう引数で受ける。
 */
export function newPrsLast7Days(
  createdDates: string[],
  now: Date = new Date(),
): Last7DaysNewPrs {
  return createdLast7Days(createdDates, now);
}

/**
 * リポジトリあたり平均オープン PR 数を、オープン PR 総数を
 * 集計対象リポジトリ数で割って求める。総数が取得できていない場合や
 * リポジトリ数が 0 以下の場合は null（カードは「-」表示）。
 */
export function averageOpenPrsPerRepo(
  openPrTotal: number | undefined,
  repoCount: number,
): number | null {
  if (openPrTotal === undefined || repoCount <= 0) return null;
  return openPrTotal / repoCount;
}

/** Dependabot が作成する PR の作成者ログイン名。 */
export const DEPENDABOT_BOT_LOGIN = 'dependabot[bot]';

export interface DependabotPrCount {
  /** リポジトリ名（owner なし）。 */
  repo: string;
  count: number;
}

export interface UnprocessedDependabotPrs {
  /** オープン中の Dependabot PR の合計件数。 */
  total: number;
  /** リポジトリ別の件数。件数降順、同件数は名前順。 */
  byRepo: DependabotPrCount[];
}

/**
 * オープン中の Dependabot PR を数える。
 * 作成者が dependabot[bot] で state が open のものだけを数え、
 * リポジトリ別に集計する。検索条件の取りこぼしがあっても
 * ここで絞り込むため、人の PR やクローズ済みは混ざらない。
 */
export function unprocessedDependabotPrs(
  prs: OpenPrForDependabot[],
): UnprocessedDependabotPrs {
  const counts = new Map<string, number>();
  for (const pr of prs) {
    if (pr.state !== 'open') continue;
    if (pr.user?.login !== DEPENDABOT_BOT_LOGIN) continue;
    counts.set(pr.repo, (counts.get(pr.repo) ?? 0) + 1);
  }
  const byRepo = [...counts.entries()]
    .map(([repo, count]) => ({ repo, count }))
    .sort((a, b) => b.count - a.count || a.repo.localeCompare(b.repo));
  return {
    total: byRepo.reduce((sum, entry) => sum + entry.count, 0),
    byRepo,
  };
}

/**
 * Dependabot 以外のオープン中 PR 数を、オープン PR 総数から
 * Dependabot 未処理 PR 数を引いて求める。どちらかのデータが
 * 取得できていない場合は null（カードは「-」表示）。
 * 取得タイミングのずれで負になる場合は 0 に丸める。
 */
export function nonDependabotOpenPrCount(
  openPrTotal: number | undefined,
  dependabotPrs: OpenPrForDependabot[] | undefined,
): number | null {
  if (openPrTotal === undefined || dependabotPrs === undefined) return null;
  return Math.max(0, openPrTotal - unprocessedDependabotPrs(dependabotPrs).total);
}

export interface RepoLatestMerge {
  /** リポジトリ名（owner なし）。 */
  repo: string;
  /** 直近のマージ日時。取得範囲にマージ済み PR が無ければ null。 */
  mergedAt: string | null;
  /** 直近マージ PR の URL。mergedAt が null のときは null。 */
  htmlUrl: string | null;
  /** 直近マージ PR の番号。mergedAt が null のときは null。 */
  prNumber: number | null;
}

/**
 * リポジトリごとに直近のマージ日時を求める。
 * repos の全リポジトリを返し、マージ日が新しい順（該当なしは最後、
 * 同日・該当なし同士は名前順）に並べる。無効なマージ日時は無視する。
 */
export function latestMergedByRepo(
  prs: MergedPrSummary[],
  repos: readonly string[],
): RepoLatestMerge[] {
  // パース済みタイムスタンプを一緒に保持し、比較・ソートで Date.parse を繰り返さない
  const latest = new Map<string, { pr: MergedPrSummary; timestamp: number }>();
  for (const pr of prs) {
    if (!pr.merged_at) continue;
    const merged = Date.parse(pr.merged_at);
    if (!Number.isFinite(merged)) continue;
    const current = latest.get(pr.repo);
    if (!current || merged > current.timestamp) {
      latest.set(pr.repo, { pr, timestamp: merged });
    }
  }
  return repos
    .map((repo) => {
      const entry = latest.get(repo);
      return {
        repo,
        mergedAt: entry?.pr.merged_at ?? null,
        htmlUrl: entry?.pr.html_url ?? null,
        prNumber: entry?.pr.number ?? null,
        timestamp: entry?.timestamp ?? null,
      };
    })
    .sort((a, b) => {
      if (a.timestamp !== null && b.timestamp !== null) {
        return b.timestamp - a.timestamp || a.repo.localeCompare(b.repo);
      }
      if (a.timestamp !== null) return -1;
      if (b.timestamp !== null) return 1;
      return a.repo.localeCompare(b.repo);
    })
    .map((entry) => ({
      repo: entry.repo,
      mergedAt: entry.mergedAt,
      htmlUrl: entry.htmlUrl,
      prNumber: entry.prNumber,
    }));
}

/** マージ済み PR を新しい順に並べる。 */
export function recentMergedPrs(pulls: GithubPull[], limit = 10): GithubPull[] {
  return pulls
    .filter((pull) => pull.merged_at !== null)
    .sort((a, b) => Date.parse(b.merged_at as string) - Date.parse(a.merged_at as string))
    .slice(0, limit);
}

export interface CommitStreak {
  /** 連続コミット日数。今日も昨日もコミットが無ければ 0。 */
  days: number;
  /** 渡された範囲の最古の日まで連続していた場合 true。 */
  reachedEdge: boolean;
}

/** 日付をローカルの 'YYYY-MM-DD' にする。 */
function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * コミット日時の一覧から、現在の連続コミット日数を数える。
 * 今日にコミットが無ければ昨日を起点にする（まだ今日の分を積んでいないだけの
 * 場合にストリークを切らさないため）。未来の日時と無効な日付は無視する。
 * now はテストしやすいよう引数で受ける。
 */
export function commitStreak(commitDates: string[], now: Date = new Date()): CommitStreak {
  const todayKey = dayKey(now);
  const committed = new Set<string>();
  for (const raw of commitDates) {
    if (!raw) continue;
    const parsed = new Date(raw);
    if (!Number.isFinite(parsed.getTime())) continue;
    const key = dayKey(parsed);
    if (key > todayKey) continue;
    committed.add(key);
  }
  if (committed.size === 0) return { days: 0, reachedEdge: false };
  // 日付の加減算は DST 境界でのずれを避けるため正午基準で行う。
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  if (!committed.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let days = 0;
  while (committed.has(dayKey(cursor))) {
    days += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  if (days === 0) return { days: 0, reachedEdge: false };
  // 遡り終えた位置の翌日が、渡された範囲の最古の日だった場合
  const streakStartKey = dayKey(
    new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1),
  );
  const earliest = [...committed].sort()[0];
  return { days, reachedEdge: earliest === streakStartKey };
}

export interface DailyCount {
  /** 日付 'YYYY-MM-DD'（ローカル日付）。 */
  date: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
  count: number;
}

/**
 * コミット日時の一覧を、直近 days 日分（今日を含む）の日別件数に集計する。
 * 0 件の日も含めて古い順に返す。無効な日付と未来のコミットは無視する。
 * now はテストしやすいよう引数で受ける。
 */
export function dailyCommitCounts(
  commitDates: string[],
  days = 7,
  now: Date = new Date(),
): DailyCount[] {
  const todayKey = dayKey(now);
  const buckets: DailyCount[] = [];
  // 日付の加減算は DST 境界でのずれを避けるため正午基準で行う。
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  cursor.setDate(cursor.getDate() - (days - 1));
  for (let i = 0; i < days; i++) {
    buckets.push({
      date: dayKey(cursor),
      label: `${cursor.getMonth() + 1}/${cursor.getDate()}`,
      count: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  const indexByKey = new Map(buckets.map((bucket, i) => [bucket.date, i]));
  for (const raw of commitDates) {
    if (!raw) continue;
    const parsed = new Date(raw);
    if (!Number.isFinite(parsed.getTime())) continue;
    const key = dayKey(parsed);
    if (key > todayKey) continue;
    const index = indexByKey.get(key);
    if (index !== undefined) buckets[index].count += 1;
  }
  return buckets;
}

/** 秒を「1分15秒」「45秒」のような表示用文字列にする。 */
export function formatDuration(totalSec: number | null): string {
  if (totalSec === null || !Number.isFinite(totalSec)) return '-';
  const rounded = Math.round(totalSec);
  const min = Math.floor(rounded / 60);
  const sec = rounded % 60;
  if (min === 0) return `${sec}秒`;
  return `${min}分${String(sec).padStart(2, '0')}秒`;
}

/** 0〜1 の割合を「98.5%」のような表示用文字列にする。 */
export function formatPercent(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return '-';
  return `${(rate * 100).toFixed(1)}%`;
}

/**
 * マージ済み PR のリードタイム（作成 → マージ、時間単位）を有効なものだけ集める。
 */
export function prLeadTimesHours(pulls: GithubPull[]): number[] {
  return pulls
    .filter((pull) => pull.merged_at !== null)
    .map((pull) => (Date.parse(pull.merged_at as string) - Date.parse(pull.created_at)) / 3_600_000)
    .filter((hours) => Number.isFinite(hours) && hours >= 0);
}

/** PR リードタイムの平均（時間）。対象がなければ null。 */
export function averagePrLeadTimeHours(pulls: GithubPull[]): number | null {
  const times = prLeadTimesHours(pulls);
  if (times.length === 0) return null;
  return times.reduce((sum, h) => sum + h, 0) / times.length;
}

export interface WeeklyLeadTime {
  /** 週の開始日（月曜）の 'YYYY-MM-DD'。 */
  weekStart: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
  /** その週にマージされた PR の平均リードタイム（時間）。なければ null。 */
  averageHours: number | null;
  /** その週にマージされた PR 数。 */
  count: number;
}

/**
 * マージ済み PR のリードタイムを週ごとに平均する。
 * 直近 weeks 週分を、PR が無い週も含めて返す（その週の平均は null）。
 */
export function weeklyAverageLeadTime(
  pulls: GithubPull[],
  weeks = 12,
  now: Date = new Date(),
): WeeklyLeadTime[] {
  const currentWeekStart = startOfWeek(now);
  const buckets: { weekStart: string; label: string; totalHours: number; count: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(currentWeekStart);
    start.setDate(start.getDate() - i * 7);
    buckets.push({
      weekStart: weekKey(start),
      label: `${start.getMonth() + 1}/${start.getDate()}`,
      totalHours: 0,
      count: 0,
    });
  }
  const indexByKey = new Map(buckets.map((bucket, i) => [bucket.weekStart, i]));
  for (const pull of pulls) {
    if (!pull.merged_at) continue;
    const hours = (Date.parse(pull.merged_at) - Date.parse(pull.created_at)) / 3_600_000;
    if (!Number.isFinite(hours) || hours < 0) continue;
    const key = weekKey(startOfWeek(new Date(pull.merged_at)));
    const index = indexByKey.get(key);
    if (index !== undefined) {
      buckets[index].totalHours += hours;
      buckets[index].count += 1;
    }
  }
  return buckets.map((bucket) => ({
    weekStart: bucket.weekStart,
    label: bucket.label,
    averageHours: bucket.count === 0 ? null : bucket.totalHours / bucket.count,
    count: bucket.count,
  }));
}

export interface IssueCloseStats {
  /** 集計対象になった Issue 数（PR を除くクローズ済み）。 */
  count: number;
  /** 作成 → クローズの平均日数。対象がなければ null。 */
  averageDays: number | null;
}

/**
 * クローズ済み Issue（PR を除く）の、作成からクローズまでの平均日数を集計する。
 * issues API は PR も混ぜて返すので、pull_request を持つ要素は除外する。
 */
export function issueCloseStats(issues: GithubIssue[]): IssueCloseStats {
  const daysList = issues
    .filter((issue) => !issue.pull_request && issue.closed_at !== null)
    .map(
      (issue) => (Date.parse(issue.closed_at as string) - Date.parse(issue.created_at)) / 86_400_000,
    )
    .filter((days) => Number.isFinite(days) && days >= 0);
  if (daysList.length === 0) return { count: 0, averageDays: null };
  return {
    count: daysList.length,
    averageDays: daysList.reduce((sum, d) => sum + d, 0) / daysList.length,
  };
}

/** リードタイム（時間）を「45分」「3.5時間」「2.1日」のような表示用文字列にする。 */
export function formatLeadTime(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours < 0) return '-';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}分`;
  if (hours < 24) return `${Number(hours.toFixed(1))}時間`;
  return `${Number((hours / 24).toFixed(1))}日`;
}

/** 日数を「3.2日」のような表示用文字列にする。 */
export function formatDays(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return '-';
  return `${Number(days.toFixed(1))}日`;
}

export interface RepoOpenPrRanking {
  /** リポジトリ名（owner なし）。 */
  repo: string;
  /** オープン中 PR の件数。 */
  count: number;
  /** 順位（同件数は同順位、次は件数分飛ばす）。 */
  rank: number;
}

/** リポジトリ別オープンIssue数ランキングの1件（形は PR ランキングと同じ）。 */
export type RepoOpenIssueRanking = RepoOpenPrRanking;

/**
 * リポジトリ別オープン件数のランキングを作る共通処理。
 * repos の全リポジトリを返し（0 件も含む）、件数降順・同件数は名前順に並べる。
 * 対象外リポジトリや open でないものは数えない。
 */
/** リポジトリ別オープン件数を数える。対象外リポジトリや open でないものは数えない。 */
function countOpenByRepo(
  items: { repo: string; state: string }[],
  repos: readonly string[],
): Map<string, number> {
  const counts = new Map<string, number>(repos.map((repo) => [repo, 0]));
  for (const item of items) {
    if (item.state !== 'open') continue;
    const current = counts.get(item.repo);
    if (current !== undefined) counts.set(item.repo, current + 1);
  }
  return counts;
}

function openCountRanking(
  items: { repo: string; state: string }[],
  repos: readonly string[],
): RepoOpenPrRanking[] {
  const counts = countOpenByRepo(items, repos);
  const sorted = [...counts.entries()]
    .map(([repo, count]) => ({ repo, count }))
    .sort((a, b) => b.count - a.count || a.repo.localeCompare(b.repo));
  let rank = 1;
  return sorted.map((entry, index) => {
    if (index > 0 && entry.count !== sorted[index - 1].count) {
      rank = index + 1;
    }
    return { ...entry, rank };
  });
}

/** リポジトリ別オープン PR 数のランキングを作る。 */
export function openPrRanking(
  prs: OpenPrSummary[],
  repos: readonly string[],
): RepoOpenPrRanking[] {
  return openCountRanking(prs, repos);
}

/** リポジトリ別オープン Issue 数のランキングを作る。 */
export function openIssueRanking(
  issues: OpenIssueSummary[],
  repos: readonly string[],
): RepoOpenIssueRanking[] {
  return openCountRanking(issues, repos);
}

export interface RepoOpenTotalRanking {
  /** リポジトリ名（owner なし）。 */
  repo: string;
  /** オープン中 PR の件数。 */
  prCount: number;
  /** オープン中 Issue の件数。 */
  issueCount: number;
  /** PR と Issue の合計件数。 */
  total: number;
  /** 順位（同合計は同順位、次は件数分飛ばす）。 */
  rank: number;
}

/**
 * リポジトリ別にオープン PR 数とオープン Issue 数の合計ランキングを作る。
 * repos の全リポジトリを返し（0 件も含む）、合計降順・同合計は名前順に並べる。
 * 対象外リポジトリや open でないものは数えない。
 */
export function openTotalRanking(
  prs: OpenPrSummary[],
  issues: OpenIssueSummary[],
  repos: readonly string[],
): RepoOpenTotalRanking[] {
  const prCounts = countOpenByRepo(prs, repos);
  const issueCounts = countOpenByRepo(issues, repos);
  const sorted = repos
    .map((repo) => {
      const prCount = prCounts.get(repo) ?? 0;
      const issueCount = issueCounts.get(repo) ?? 0;
      return { repo, prCount, issueCount, total: prCount + issueCount };
    })
    .sort((a, b) => b.total - a.total || a.repo.localeCompare(b.repo));
  let rank = 1;
  return sorted.map((entry, index) => {
    if (index > 0 && entry.total !== sorted[index - 1].total) {
      rank = index + 1;
    }
    return { ...entry, rank };
  });
}

export interface OpenPrAgeStats {
  /** 平均の母数になったオープン中 PR の件数。 */
  count: number;
  /** 作成から現在までの平均経過日数。対象がなければ null。 */
  averageDays: number | null;
}

/**
 * オープン中 PR の平均経過日数を集計する。
 * open でないもの、created_at が無い・不正・明らかな未来日時のものは母数から外す
 * （旧キャッシュのデータでも壊れないようにするため）。
 * クライアントの時計のずれでわずかに未来に見える場合は経過0日として含める。
 */
function openAgeStats(
  items: { state: string; created_at?: string }[],
  now: number,
): OpenPrAgeStats {
  const clockSkewToleranceDays = 1 / 24; // 1時間
  const daysList = items
    .filter((item) => item.state === 'open' && typeof item.created_at === 'string')
    .map((item) => (now - Date.parse(item.created_at as string)) / 86_400_000)
    .filter((days) => Number.isFinite(days) && days >= -clockSkewToleranceDays)
    .map((days) => Math.max(0, days));
  if (daysList.length === 0) return { count: 0, averageDays: null };
  return {
    count: daysList.length,
    averageDays: daysList.reduce((sum, d) => sum + d, 0) / daysList.length,
  };
}

export function openPrAgeStats(prs: OpenPrSummary[], now: number = Date.now()): OpenPrAgeStats {
  return openAgeStats(prs, now);
}

export interface OpenIssueAgeStats {
  /** 平均の母数になったオープン中 Issue の件数。 */
  count: number;
  /** 作成から現在までの平均経過日数。対象がなければ null。 */
  averageDays: number | null;
}

/**
 * オープン中 Issue の平均経過日数を集計する。
 * open でないもの、created_at が無い・不正・明らかな未来日時のものは母数から外す
 * （旧キャッシュのデータでも壊れないようにするため）。
 * クライアントの時計のずれでわずかに未来に見える場合は経過0日として含める
 * （オープン中 PR の平均経過日数と同じ扱い）。
 */
export function openIssueAgeStats(
  issues: OpenIssueSummary[],
  now: number = Date.now(),
): OpenIssueAgeStats {
  return openAgeStats(issues, now);
}

/**
 * オープン中 PR が1件以上あるリポジトリの数を数える。
 * repos の対象リポジトリだけを数え、同一リポジトリの複数 PR は1件とする。
 * open でない PR は数えない。
 */
export function openPrRepoCount(prs: OpenPrSummary[], repos: readonly string[]): number {
  const targets = new Set(repos);
  const withOpenPr = new Set<string>();
  for (const pr of prs) {
    if (pr.state !== 'open') continue;
    if (targets.has(pr.repo)) withOpenPr.add(pr.repo);
  }
  return withOpenPr.size;
}

/**
 * オープン中の Dependabot PR が1件以上あるリポジトリの数を数える。
 * 対象の判定（作成者と state）は unprocessedDependabotPrs と揃え、
 * repos の対象リポジトリだけを数える（対象外が混ざっても数えない）。
 */
export function dependabotRepoCount(
  prs: OpenPrForDependabot[],
  repos: readonly string[],
): number {
  const targets = new Set(repos);
  return unprocessedDependabotPrs(prs).byRepo.filter((entry) => targets.has(entry.repo)).length;
}
