/** GitHub REST API のレスポンスのうち、このダッシュボードで使う最小限の型。 */

export interface GithubRepo {
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  pushed_at: string;
}

export interface GithubRelease {
  id: number;
  tag_name: string;
  name: string | null;
  html_url: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  created_at: string;
}

export interface GithubPull {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  closed_at: string | null;
  merged_at: string | null;
  user: { login: string } | null;
}

/** PR 詳細 API（GET /pulls/:number）でだけ返る集計フィールド。 */
export interface GithubPullDetail {
  number: number;
  additions: number;
  deletions: number;
  changed_files: number;
  /** レビューコメント数（レビュー本体へのインラインコメント）。 */
  review_comments: number;
  comments: number;
}

/** issues API の要素。PR も混ざって返るため pull_request の有無で判別する。 */
export interface GithubIssue {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  closed_at: string | null;
  /** PR の場合にだけ存在する。 */
  pull_request?: { url: string };
}

export interface MetricsCoverage {
  statements: number;
  branches: number;
  functions: number;
  lines: number;
}

/** TODOアプリ側 CI が metrics ブランチに蓄積するテスト／カバレッジ履歴の1件。 */
export interface MetricsEntry {
  date: string;
  sha: string;
  tests: number;
  coverage: MetricsCoverage | null;
  source: 'release' | 'ci';
}

/** commits API の要素。ストリーク集計にはコミット日時だけを使う。 */
export interface GithubCommit {
  sha: string;
  commit: {
    author: { date: string } | null;
  };
}

export interface GithubWorkflowRun {
  id: number;
  name: string | null;
  status: string;
  conclusion: string | null;
  created_at: string;
  updated_at: string;
  html_url: string;
  head_branch: string | null;
}

/** search API で取得した PR（Dependabot 判定用に作成者と state を保持する）。 */
export interface OpenPrForDependabot {
  number: number;
  title: string;
  html_url: string;
  /** リポジトリ名（owner なし）。 */
  repo: string;
  state: string;
  user: { login: string } | null;
}

/** search API で取得したマージ済み PR（リポジトリ別直近マージ日の集計に使う）。 */
export interface MergedPrSummary {
  number: number;
  html_url: string;
  /** リポジトリ名（owner なし）。 */
  repo: string;
  /** マージ日時。search API の pull_request.merged_at。 */
  merged_at: string | null;
}

/** ダッシュボードが表示に使う、取得済みデータ一式。 */
/** search API で取得したオープン中 PR（リポジトリ別件数・平均経過日数の集計に使う）。 */
export interface OpenPrSummary {
  /** リポジトリ名（owner なし）。 */
  repo: string;
  state: string;
  /** 作成日時（ISO 文字列）。旧キャッシュには無い場合があるため optional。 */
  created_at?: string;
}

/** search API で取得したオープン中 Issue（リポジトリ別件数・平均経過日数の集計に使う）。 */
export interface OpenIssueSummary {
  /** リポジトリ名（owner なし）。 */
  repo: string;
  state: string;
  /** 作成日時（ISO 文字列）。旧キャッシュには無い場合があるため optional。 */
  created_at?: string;
}

export interface DashboardData {
  repo: GithubRepo;
  releases: GithubRelease[];
  /** state=closed で取得した PR（マージ済み・未マージ混在）。 */
  pulls: GithubPull[];
  /** CI ワークフローに絞り込む前の全ワークフロー実行。 */
  runs: GithubWorkflowRun[];
  /** search API で数えたマージ済み PR の総数。 */
  mergedPrTotal: number;
  /** search API で数えたクローズ済み Issue の総数。 */
  closedIssueTotal: number;
  /** 直近のマージ済み PR の詳細（サイズ・レビューコメント数）。取得できなかった分は含まれない。 */
  prDetails: GithubPullDetail[];
  /** state=closed で取得した Issue 一覧（PR も混在するので利用側で除外する）。 */
  closedIssues: GithubIssue[];
  /** metrics ブランチの履歴。取得できなかった場合は空配列。 */
  metrics: MetricsEntry[];
  /** 直近のコミット（main ブランチ、最新 100 件）。ストリーク集計に使う。 */
  commits: GithubCommit[];
  /**
   * search API で取得した PR（Dependabot 未処理件数の集計に使う）。
   * v3 キャッシュには無い場合があるため optional。
   */
  dependabotOpenPrs?: OpenPrForDependabot[];
  /**
   * 対象7リポジトリのオープン中 PR 総数（search API の total_count）。
   * 取得失敗時と旧キャッシュには無いため optional。
   */
  openPrTotal?: number;
  /**
   * 対象7リポジトリのオープン中 Issue 総数（search API の total_count）。
   * 取得失敗時と旧キャッシュには無いため optional。
   */
  openIssueTotal?: number;
  /**
   * 対象7リポジトリの直近コミットの日時（committer date、ISO 文字列）。
   * 日別コミット数の集計に使う。取得失敗時と v3 キャッシュには無いため optional。
   */
  recentCommitDates?: string[];
  /**
   * 対象7リポジトリのマージ済み PR（直近100件）。
   * リポジトリ別直近マージ日の集計に使う。取得失敗時と旧キャッシュには無いため optional。
   */
  mergedPrsByRepo?: MergedPrSummary[];
  /**
   * 対象7リポジトリのオープン中 PR（search API の items、最大100件）。
   * リポジトリ別オープンPR数ランキングの集計に使う。
   * 取得失敗時と旧キャッシュには無いため optional。
   */
  openPrsByRepo?: OpenPrSummary[];
  /**
   * 対象7リポジトリのオープン中 Issue（search API の items、最大100件）。
   * リポジトリ別オープンIssue数ランキングの集計に使う。
   * 取得失敗時と旧キャッシュには無いため optional。
   */
  openIssuesByRepo?: OpenIssueSummary[];
  /**
   * 対象7リポジトリの直近に作成された Issue の作成日時（ISO 文字列、最大100件）。
   * 直近7日間の新規Issue数の集計に使う。取得失敗時と旧キャッシュには無いため optional。
   */
  recentIssueCreatedDates?: string[];
  /**
   * 対象7リポジトリの直近に作成された PR の作成日時（ISO 文字列、最大100件）。
   * 直近7日間の新規PR数の集計に使う。取得失敗時と旧キャッシュには無いため optional。
   */
  recentPrCreatedDates?: string[];
}
