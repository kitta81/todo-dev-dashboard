import type { GithubPull, GithubWorkflowRun } from './types';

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

/** マージ済み PR を新しい順に並べる。 */
export function recentMergedPrs(pulls: GithubPull[], limit = 10): GithubPull[] {
  return pulls
    .filter((pull) => pull.merged_at !== null)
    .sort((a, b) => Date.parse(b.merged_at as string) - Date.parse(a.merged_at as string))
    .slice(0, limit);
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
