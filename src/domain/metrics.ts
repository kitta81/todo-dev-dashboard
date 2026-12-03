import type { MetricsEntry } from './types';

/**
 * 履歴エントリを日時の古い順に並べ替える。
 * 日時が不正なものやテスト数が数値でないものは除外する。
 */
export function sortMetrics(entries: MetricsEntry[]): MetricsEntry[] {
  return entries
    .filter(
      (entry) =>
        Number.isFinite(Date.parse(entry.date)) &&
        typeof entry.tests === 'number' &&
        Number.isFinite(entry.tests),
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

/** 最新（日時が最後）のエントリ。なければ null。 */
export function latestMetrics(entries: MetricsEntry[]): MetricsEntry | null {
  const sorted = sortMetrics(entries);
  return sorted.length === 0 ? null : sorted[sorted.length - 1];
}

/** カバレッジを持つ最新のエントリ。なければ null。 */
export function latestWithCoverage(entries: MetricsEntry[]): MetricsEntry | null {
  const sorted = sortMetrics(entries);
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].coverage !== null) return sorted[i];
  }
  return null;
}

export interface MetricsChartPoint {
  /** 記録日時（ISO文字列）。 */
  date: string;
  /** 表示用ラベル 'M/D'。 */
  label: string;
  tests: number;
  /** カバレッジ。記録が無い点は null（グラフでは線を繋がない）。 */
  statements: number | null;
  branches: number | null;
  functions: number | null;
  lines: number | null;
  source: 'release' | 'ci';
}

/** 履歴をグラフ描画用の点列に変換する（古い順）。 */
export function metricsChartPoints(entries: MetricsEntry[]): MetricsChartPoint[] {
  return sortMetrics(entries).map((entry) => {
    const d = new Date(entry.date);
    return {
      date: entry.date,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      tests: entry.tests,
      statements: entry.coverage?.statements ?? null,
      branches: entry.coverage?.branches ?? null,
      functions: entry.coverage?.functions ?? null,
      lines: entry.coverage?.lines ?? null,
      source: entry.source,
    };
  });
}
