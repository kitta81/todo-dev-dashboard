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

/** ダッシュボードが表示に使う、取得済みデータ一式。 */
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
}
