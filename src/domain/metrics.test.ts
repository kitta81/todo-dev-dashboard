import { describe, expect, it } from 'vitest';
import {
  latestMetrics,
  latestWithCoverage,
  metricsChartPoints,
  sortMetrics,
} from './metrics';
import type { MetricsEntry } from './types';

function entry(partial: Partial<MetricsEntry>): MetricsEntry {
  return {
    date: '2026-12-03T00:00:00Z',
    sha: 'abc',
    tests: 100,
    coverage: null,
    source: 'ci',
    ...partial,
  };
}

const coverage = { statements: 94.6, branches: 91.5, functions: 96, lines: 97.3 };

describe('sortMetrics', () => {
  it('古い順に並べ替え、不正なエントリを除外する', () => {
    const entries = [
      entry({ date: '2026-12-03T00:00:00Z', tests: 111 }),
      entry({ date: '2026-12-02T00:00:00Z', tests: 101 }),
      entry({ date: 'not-a-date', tests: 999 }),
    ];
    expect(sortMetrics(entries).map((e) => e.tests)).toEqual([101, 111]);
  });
});

describe('latestMetrics / latestWithCoverage', () => {
  it('最新エントリと、カバレッジを持つ最新エントリを返す', () => {
    const entries = [
      entry({ date: '2026-12-02T00:00:00Z', tests: 101, coverage }),
      entry({ date: '2026-12-03T00:00:00Z', tests: 111, coverage: null }),
    ];
    expect(latestMetrics(entries)?.tests).toBe(111);
    expect(latestWithCoverage(entries)?.tests).toBe(101);
  });

  it('空配列なら null', () => {
    expect(latestMetrics([])).toBeNull();
    expect(latestWithCoverage([])).toBeNull();
    expect(latestWithCoverage([entry({ coverage: null })])).toBeNull();
  });
});

describe('metricsChartPoints', () => {
  it('カバレッジが無い点は null のまま保持する', () => {
    const entries = [
      entry({ date: '2026-12-03T00:00:00Z', tests: 111, coverage, source: 'release' }),
      entry({ date: '2026-12-02T00:00:00Z', tests: 101, coverage: null, source: 'release' }),
    ];
    const points = metricsChartPoints(entries);
    expect(points.map((p) => p.tests)).toEqual([101, 111]);
    expect(points[0].statements).toBeNull();
    expect(points[0].lines).toBeNull();
    expect(points[1].statements).toBe(94.6);
    expect(points[1].branches).toBe(91.5);
    expect(points[1].label).toBe('12/3');
  });
});
