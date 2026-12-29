import { describe, expect, it } from 'vitest';
import {
  averageOpenPrsPerRepo,
  averagePrLeadTimeHours,
  ciAverageDurationSec,
  ciSuccessStats,
  ciTrend,
  commitStreak,
  dailyCommitCounts,
  dependabotRepoCount,
  filterCiRuns,
  formatDays,
  formatDuration,
  formatLeadTime,
  formatPercent,
  issueCloseStats,
  latestMergedByRepo,
  mergedPrsLast7Days,
  mergedPrsThisWeek,
  newIssuesLast7Days,
  newPrsLast7Days,
  nonDependabotOpenPrCount,
  openIssueAgeStats,
  openIssueRanking,
  openPrAgeStats,
  openPrRanking,
  openPrRepoCount,
  openTotalRanking,
  prLeadTimesHours,
  recentMergedPrs,
  unprocessedDependabotPrs,
  weeklyAverageLeadTime,
  weeklyMergedPrCounts,
} from './stats';
import type {
  GithubIssue,
  GithubPull,
  GithubWorkflowRun,
  MergedPrSummary,
  OpenPrForDependabot,
} from './types';

function run(partial: Partial<GithubWorkflowRun>): GithubWorkflowRun {
  return {
    id: 1,
    name: 'CI',
    status: 'completed',
    conclusion: 'success',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:01:00Z',
    html_url: 'https://example.com/run/1',
    head_branch: 'main',
    ...partial,
  };
}

function pull(partial: Partial<GithubPull>): GithubPull {
  return {
    id: 1,
    number: 1,
    title: 'PR',
    html_url: 'https://example.com/pr/1',
    state: 'closed',
    created_at: '2026-12-01T00:00:00Z',
    closed_at: '2026-12-01T01:00:00Z',
    merged_at: null,
    user: { login: 'kitta81' },
    ...partial,
  };
}

describe('filterCiRuns', () => {
  it('CI ワークフローの実行だけを残す', () => {
    const runs = [
      run({ id: 1, name: 'CI' }),
      run({ id: 2, name: 'Deploy' }),
      run({ id: 3, name: null }),
      run({ id: 4, name: 'CI' }),
    ];
    expect(filterCiRuns(runs).map((r) => r.id)).toEqual([1, 4]);
  });
});

describe('ciSuccessStats', () => {
  it('成功と失敗から成功率を計算する', () => {
    const runs = [
      run({ conclusion: 'success' }),
      run({ conclusion: 'success' }),
      run({ conclusion: 'success' }),
      run({ conclusion: 'failure' }),
    ];
    const stats = ciSuccessStats(runs);
    expect(stats.total).toBe(4);
    expect(stats.success).toBe(3);
    expect(stats.failure).toBe(1);
    expect(stats.rate).toBeCloseTo(0.75);
  });

  it('キャンセルや実行中は母数に入れない', () => {
    const runs = [
      run({ conclusion: 'success' }),
      run({ conclusion: 'cancelled' }),
      run({ status: 'in_progress', conclusion: null }),
    ];
    const stats = ciSuccessStats(runs);
    expect(stats.total).toBe(1);
    expect(stats.rate).toBe(1);
  });

  it('対象がなければ rate は null', () => {
    expect(ciSuccessStats([]).rate).toBeNull();
    expect(ciSuccessStats([run({ conclusion: 'skipped' })]).rate).toBeNull();
  });
});

describe('ciAverageDurationSec', () => {
  it('成功した実行の平均所要時間を返す', () => {
    const runs = [
      run({ created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:01:00Z' }),
      run({ created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:03:00Z' }),
      run({ conclusion: 'failure', updated_at: '2026-12-01T01:00:00Z' }),
    ];
    expect(ciAverageDurationSec(runs)).toBe(120);
  });

  it('成功した実行がなければ null', () => {
    expect(ciAverageDurationSec([run({ conclusion: 'failure' })])).toBeNull();
    expect(ciAverageDurationSec([])).toBeNull();
  });
});

describe('ciTrend', () => {
  it('古い順に並べ、直近 limit 件だけを返す', () => {
    const runs = [
      run({ id: 3, created_at: '2026-12-03T00:00:00Z' }),
      run({ id: 1, created_at: '2026-12-01T00:00:00Z' }),
      run({ id: 2, created_at: '2026-12-02T00:00:00Z', conclusion: 'failure' }),
      run({ id: 4, status: 'in_progress', conclusion: null, created_at: '2026-12-04T00:00:00Z' }),
    ];
    const trend = ciTrend(runs, 2);
    expect(trend.map((p) => p.id)).toEqual([2, 3]);
    expect(trend[0].conclusion).toBe('failure');
  });
});

describe('weeklyMergedPrCounts', () => {
  // 2026-12-03 は木曜日。その週の月曜は 2026-11-30。
  const now = new Date('2026-12-03T12:00:00');

  it('直近 weeks 週分を 0 件の週も含めて返す', () => {
    const result = weeklyMergedPrCounts([], 4, now);
    expect(result).toHaveLength(4);
    expect(result.map((w) => w.weekStart)).toEqual([
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
    expect(result.every((w) => w.count === 0)).toBe(true);
  });

  it('マージ日時で週に振り分ける（未マージは数えない）', () => {
    const pulls = [
      pull({ merged_at: '2026-12-01T10:00:00' }), // 11/30 の週
      pull({ merged_at: '2026-12-03T09:00:00' }), // 11/30 の週
      pull({ merged_at: '2026-11-24T09:00:00' }), // 11/23 の週
      pull({ merged_at: null }), // 未マージ
      pull({ merged_at: '2026-10-01T09:00:00' }), // 範囲外
    ];
    const result = weeklyMergedPrCounts(pulls, 4, now);
    expect(result.map((w) => w.count)).toEqual([0, 0, 1, 2]);
    expect(result[3].label).toBe('11/30');
  });

  it('日曜日のマージは前の月曜日の週に数える', () => {
    const pulls = [pull({ merged_at: '2026-11-29T09:00:00' })]; // 日曜 → 11/23 の週
    const result = weeklyMergedPrCounts(pulls, 4, now);
    expect(result.map((w) => w.count)).toEqual([0, 0, 1, 0]);
  });
});

describe('mergedPrsThisWeek', () => {
  // 2026-12-03 は木曜日。その週の月曜は 2026-11-30。
  // 実際の GitHub API は Z 付き ISO 8601 を返すため、モックも Z 付きに統一する。
  const now = new Date('2026-12-03T12:00:00Z');

  it('今週にマージされた PR だけを数える', () => {
    const pulls = [
      pull({ merged_at: '2026-12-01T10:00:00Z' }), // 今週
      pull({ merged_at: '2026-12-03T09:00:00Z' }), // 今週
      pull({ merged_at: '2026-11-24T09:00:00Z' }), // 先週
      pull({ merged_at: null }), // 未マージ
    ];
    expect(mergedPrsThisWeek(pulls, now)).toEqual({
      count: 2,
      weekStart: '2026-11-30',
      label: '11/30',
    });
  });

  it('マージが無い週は 0 件を返す', () => {
    expect(mergedPrsThisWeek([], now)).toEqual({
      count: 0,
      weekStart: '2026-11-30',
      label: '11/30',
    });
  });

  it('日曜日のマージはその週に数える', () => {
    // 2026-11-29 は日曜日。その週の月曜は 2026-11-23。
    const sunday = new Date('2026-11-29T12:00:00Z');
    const pulls = [pull({ merged_at: '2026-11-29T09:00:00Z' })];
    expect(mergedPrsThisWeek(pulls, sunday)).toEqual({
      count: 1,
      weekStart: '2026-11-23',
      label: '11/23',
    });
  });

  it('無効なマージ日時は数えない', () => {
    const pulls = [
      pull({ merged_at: 'not-a-date' }),
      pull({ merged_at: '2026-12-01T10:00:00Z' }),
    ];
    expect(mergedPrsThisWeek(pulls, now).count).toBe(1);
  });

  it('クライアント時刻よりわずかに未来のマージ日時も数える', () => {
    // merged_at はマージ実績のため、時刻のずれで未来に見えても今週分として数える
    const pulls = [pull({ merged_at: '2026-12-03T12:30:00Z' })];
    expect(mergedPrsThisWeek(pulls, now).count).toBe(1);
  });
});

describe('mergedPrsLast7Days', () => {
  // 2026-12-10 正午を現在とし、今日を含む7日間は 12/4 0時以降。
  const now = new Date(2026, 11, 10, 12, 0, 0);

  it('今日を含む直近7日間にマージされた PR だけを数える', () => {
    const pulls = [
      pull({ merged_at: '2026-12-10T09:00:00' }), // 今日
      pull({ merged_at: '2026-12-04T00:00:00' }), // 6日前0時ちょうど（境界・含む）
      pull({ merged_at: '2026-12-03T23:59:59' }), // 境界の直前（含まない）
      pull({ merged_at: null }), // 未マージ
      pull({ merged_at: 'not-a-date' }), // 無効な日付
    ];
    expect(mergedPrsLast7Days(pulls, now)).toEqual({
      count: 2,
      startDate: '2026-12-04',
      label: '12/4',
    });
  });

  it('マージが無ければ 0 件を返す', () => {
    expect(mergedPrsLast7Days([], now).count).toBe(0);
  });

  it('クライアント時刻よりわずかに未来のマージ日時も数える', () => {
    // merged_at はマージ実績のため、時刻のずれで未来に見えても数える
    const pulls = [pull({ merged_at: '2026-12-10T12:30:00' })];
    expect(mergedPrsLast7Days(pulls, now).count).toBe(1);
  });
});

describe('recentMergedPrs', () => {
  it('マージ済みだけを新しい順に返す', () => {
    const pulls = [
      pull({ number: 1, merged_at: '2026-11-01T00:00:00Z' }),
      pull({ number: 2, merged_at: null }),
      pull({ number: 3, merged_at: '2026-12-01T00:00:00Z' }),
    ];
    expect(recentMergedPrs(pulls).map((p) => p.number)).toEqual([3, 1]);
    expect(recentMergedPrs(pulls, 1)).toHaveLength(1);
  });
});

describe('formatDuration / formatPercent', () => {
  it('秒を読みやすい表記にする', () => {
    expect(formatDuration(45)).toBe('45秒');
    expect(formatDuration(75)).toBe('1分15秒');
    expect(formatDuration(600)).toBe('10分00秒');
    expect(formatDuration(null)).toBe('-');
  });

  it('割合をパーセント表記にする', () => {
    expect(formatPercent(1)).toBe('100.0%');
    expect(formatPercent(0.985)).toBe('98.5%');
    expect(formatPercent(null)).toBe('-');
  });
});

describe('prLeadTimesHours / averagePrLeadTimeHours', () => {
  it('マージ済み PR の作成→マージ時間を集める', () => {
    const pulls = [
      pull({ created_at: '2026-12-01T00:00:00Z', merged_at: '2026-12-01T02:00:00Z' }),
      pull({ created_at: '2026-12-01T00:00:00Z', merged_at: '2026-12-01T06:00:00Z' }),
      pull({ created_at: '2026-12-01T00:00:00Z', merged_at: null }), // 未マージは除外
    ];
    expect(prLeadTimesHours(pulls)).toEqual([2, 6]);
    expect(averagePrLeadTimeHours(pulls)).toBe(4);
  });

  it('対象がなければ平均は null', () => {
    expect(averagePrLeadTimeHours([])).toBeNull();
    expect(averagePrLeadTimeHours([pull({ merged_at: null })])).toBeNull();
  });
});

describe('weeklyAverageLeadTime', () => {
  // 2026-12-03 は木曜日。その週の月曜は 2026-11-30。
  const now = new Date('2026-12-03T12:00:00');

  it('週ごとの平均リードタイムを返す（PR が無い週は null）', () => {
    const pulls = [
      // 11/30 の週: 2時間と6時間 → 平均4時間
      pull({ created_at: '2026-12-01T00:00:00', merged_at: '2026-12-01T02:00:00' }),
      pull({ created_at: '2026-12-02T00:00:00', merged_at: '2026-12-02T06:00:00' }),
      // 11/23 の週: 24時間
      pull({ created_at: '2026-11-23T00:00:00', merged_at: '2026-11-24T00:00:00' }),
      pull({ merged_at: null }),
    ];
    const result = weeklyAverageLeadTime(pulls, 4, now);
    expect(result.map((w) => w.weekStart)).toEqual([
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
    expect(result.map((w) => w.averageHours)).toEqual([null, null, 24, 4]);
    expect(result.map((w) => w.count)).toEqual([0, 0, 1, 2]);
  });
});

describe('issueCloseStats', () => {
  function issue(partial: Partial<GithubIssue>): GithubIssue {
    return {
      id: 1,
      number: 1,
      title: 'Issue',
      html_url: 'https://example.com/issue/1',
      state: 'closed',
      created_at: '2026-12-01T00:00:00Z',
      closed_at: '2026-12-03T00:00:00Z',
      ...partial,
    };
  }

  it('PR を除外して平均クローズ日数を計算する', () => {
    const issues = [
      issue({ created_at: '2026-12-01T00:00:00Z', closed_at: '2026-12-03T00:00:00Z' }), // 2日
      issue({ created_at: '2026-12-01T00:00:00Z', closed_at: '2026-12-05T00:00:00Z' }), // 4日
      issue({ pull_request: { url: 'https://example.com/pr' } }), // PR は除外
      issue({ closed_at: null }), // 未クローズは除外
    ];
    const stats = issueCloseStats(issues);
    expect(stats.count).toBe(2);
    expect(stats.averageDays).toBe(3);
  });

  it('対象がなければ averageDays は null', () => {
    expect(issueCloseStats([])).toEqual({ count: 0, averageDays: null });
  });
});

describe('formatLeadTime / formatDays', () => {
  it('時間を分・時間・日に切り替えて表示する', () => {
    expect(formatLeadTime(0.5)).toBe('30分');
    expect(formatLeadTime(3.5)).toBe('3.5時間');
    expect(formatLeadTime(4)).toBe('4時間');
    expect(formatLeadTime(48)).toBe('2日');
    expect(formatLeadTime(50)).toBe('2.1日');
    expect(formatLeadTime(null)).toBe('-');
  });

  it('日数を表示する', () => {
    expect(formatDays(3)).toBe('3日');
    expect(formatDays(3.25)).toBe('3.3日');
    expect(formatDays(null)).toBe('-');
  });
});

describe('commitStreak', () => {
  // 2026-12-08（火）12:00 を「今」とする。日付の境界を避けるため正午基準。
  const now = new Date(2026, 11, 8, 12, 0, 0);

  /** now から daysAgo 日前の正午の ISO 文字列（コミット日時を模す）。 */
  function daysAgo(days: number): string {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }

  it('今日から3日連続なら3日', () => {
    expect(commitStreak([daysAgo(0), daysAgo(1), daysAgo(2)], now)).toEqual({
      days: 3,
      reachedEdge: true,
    });
  });

  it('今日のコミットがまだ無く、昨日まで3日連続なら3日', () => {
    expect(commitStreak([daysAgo(1), daysAgo(2), daysAgo(3)], now)).toEqual({
      days: 3,
      reachedEdge: true,
    });
  });

  it('今日も昨日もコミットが無ければ0日', () => {
    expect(commitStreak([daysAgo(2), daysAgo(3)], now)).toEqual({ days: 0, reachedEdge: false });
  });

  it('コミットが無ければ0日', () => {
    expect(commitStreak([], now)).toEqual({ days: 0, reachedEdge: false });
  });

  it('途切れた日があればそこで止まる', () => {
    // 今日・昨日はあるが、3日前が無く4日前にある
    expect(commitStreak([daysAgo(0), daysAgo(1), daysAgo(3)], now)).toEqual({
      days: 2,
      reachedEdge: false,
    });
  });

  it('同じ日に複数コミットがあっても1日として数える', () => {
    expect(commitStreak([daysAgo(0), daysAgo(0), daysAgo(1)], now)).toEqual({
      days: 2,
      reachedEdge: true,
    });
  });

  it('無効な日付と未来のコミットは無視する', () => {
    expect(commitStreak(['not-a-date', daysAgo(0), daysAgo(-1)], now)).toEqual({
      days: 1,
      reachedEdge: true,
    });
  });

  it('falsy な値が混ざっても正しく数える', () => {
    // API の不具合等で null / undefined / 空文字が紛れ込んだ場合も、
    // 1970-01-01 として扱わずに無視する（reachedEdge が壊れないこと）。
    const dirty = [null, undefined, '', daysAgo(0), daysAgo(1)] as unknown as string[];
    expect(commitStreak(dirty, now)).toEqual({ days: 2, reachedEdge: true });
  });
});

describe('dailyCommitCounts', () => {
  // 2026-12-14（月）12:00 を「今」とする。日付の境界を避けるため正午基準。
  const now = new Date(2026, 11, 14, 12, 0, 0);

  /** now から daysAgo 日前の正午の ISO 文字列（コミット日時を模す）。 */
  function daysAgo(days: number): string {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }

  it('直近7日分を古い順に返し、0件の日も含める', () => {
    const result = dailyCommitCounts([daysAgo(0), daysAgo(0), daysAgo(2), daysAgo(6)], 7, now);
    expect(result.map((d) => d.date)).toEqual([
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
    ]);
    expect(result.map((d) => d.count)).toEqual([1, 0, 0, 0, 1, 0, 2]);
    expect(result[6].label).toBe('12/14');
  });

  it('7日より前のコミットは数えない', () => {
    const result = dailyCommitCounts([daysAgo(7), daysAgo(30)], 7, now);
    expect(result.every((d) => d.count === 0)).toBe(true);
  });

  it('コミットが無ければ全て0件', () => {
    const result = dailyCommitCounts([], 7, now);
    expect(result).toHaveLength(7);
    expect(result.every((d) => d.count === 0)).toBe(true);
  });

  it('無効な日付と未来のコミットは無視する', () => {
    const dirty = [null, undefined, '', 'not-a-date', daysAgo(-1), daysAgo(0)] as unknown as string[];
    const result = dailyCommitCounts(dirty, 7, now);
    expect(result.map((d) => d.count)).toEqual([0, 0, 0, 0, 0, 0, 1]);
  });

  it('days を変えると期間も変わる', () => {
    const result = dailyCommitCounts([daysAgo(2)], 3, now);
    expect(result.map((d) => d.date)).toEqual(['2026-12-12', '2026-12-13', '2026-12-14']);
    expect(result.map((d) => d.count)).toEqual([1, 0, 0]);
  });
});

function openPr(partial: Partial<OpenPrForDependabot>): OpenPrForDependabot {
  return {
    number: 1,
    title: 'build(deps): bump x',
    html_url: 'https://example.com/pr/1',
    repo: 'todo-app',
    state: 'open',
    user: { login: 'dependabot[bot]' },
    ...partial,
  };
}

describe('unprocessedDependabotPrs', () => {
  it('オープン中の Dependabot PR だけをリポジトリ別に数える', () => {
    const prs = [
      openPr({ number: 5, repo: 'firefly-lights' }),
      openPr({ number: 1, repo: 'firefly-lights' }),
      openPr({ number: 9, repo: 'todo-app' }),
      openPr({ number: 10, repo: 'todo-app', state: 'closed' }), // クローズ済みは数えない
      openPr({ number: 11, repo: 'todo-app', user: { login: 'kitta81' } }), // 人の PR は数えない
      openPr({ number: 12, repo: 'reading-log', user: null }), // 作成者不明は数えない
    ];
    expect(unprocessedDependabotPrs(prs)).toEqual({
      total: 3,
      byRepo: [
        { repo: 'firefly-lights', count: 2 },
        { repo: 'todo-app', count: 1 },
      ],
    });
  });

  it('件数が同じリポジトリは名前順に並べる', () => {
    const prs = [
      openPr({ repo: 'todo-app' }),
      openPr({ repo: 'bug-shooter' }),
    ];
    expect(unprocessedDependabotPrs(prs)).toEqual({
      total: 2,
      byRepo: [
        { repo: 'bug-shooter', count: 1 },
        { repo: 'todo-app', count: 1 },
      ],
    });
  });

  it('対象が無ければ合計 0 件を返す', () => {
    expect(unprocessedDependabotPrs([])).toEqual({ total: 0, byRepo: [] });
  });
});

describe('nonDependabotOpenPrCount', () => {
  it('オープンPR総数から Dependabot 未処理 PR 数を引く', () => {
    const prs = [
      openPr({ number: 5, repo: 'firefly-lights' }),
      openPr({ number: 1, repo: 'firefly-lights' }),
      openPr({ number: 10, repo: 'todo-app', state: 'closed' }), // クローズ済みは引かない
      openPr({ number: 11, repo: 'todo-app', user: { login: 'kitta81' } }), // 人の PR は引かない
    ];
    expect(nonDependabotOpenPrCount(7, prs)).toBe(5);
    expect(nonDependabotOpenPrCount(2, prs)).toBe(0);
  });

  it('どちらかのデータが無ければ null を返す', () => {
    expect(nonDependabotOpenPrCount(undefined, [])).toBeNull();
    expect(nonDependabotOpenPrCount(7, undefined)).toBeNull();
    expect(nonDependabotOpenPrCount(undefined, undefined)).toBeNull();
  });

  it('取得タイミングのずれで負になる場合は 0 にする', () => {
    const prs = [openPr({}), openPr({ number: 2 }), openPr({ number: 3 })];
    expect(nonDependabotOpenPrCount(2, prs)).toBe(0);
  });
});

describe('latestMergedByRepo', () => {
  function mergedPr(partial: Partial<MergedPrSummary>): MergedPrSummary {
    return {
      number: 1,
      html_url: 'https://example.com/pr/1',
      repo: 'todo-app',
      merged_at: '2026-12-01T00:00:00Z',
      ...partial,
    };
  }

  it('リポジトリごとに最新のマージ日を取り、新しい順に並べる', () => {
    const prs = [
      mergedPr({ repo: 'todo-app', number: 1, merged_at: '2026-12-01T00:00:00Z' }),
      mergedPr({
        repo: 'todo-app',
        number: 2,
        html_url: 'https://example.com/pr/2',
        merged_at: '2026-12-10T00:00:00Z',
      }),
      mergedPr({ repo: 'omikuji', number: 3, merged_at: '2026-12-15T00:00:00Z' }),
    ];
    expect(latestMergedByRepo(prs, ['todo-app', 'omikuji', 'reading-log'])).toEqual([
      {
        repo: 'omikuji',
        mergedAt: '2026-12-15T00:00:00Z',
        htmlUrl: 'https://example.com/pr/1',
        prNumber: 3,
      },
      {
        repo: 'todo-app',
        mergedAt: '2026-12-10T00:00:00Z',
        htmlUrl: 'https://example.com/pr/2',
        prNumber: 2,
      },
      { repo: 'reading-log', mergedAt: null, htmlUrl: null, prNumber: null },
    ]);
  });

  it('未マージ・無効な日付は無視し、対象外リポジトリは返さない', () => {
    const prs = [
      mergedPr({ repo: 'todo-app', merged_at: null }),
      mergedPr({ repo: 'todo-app', merged_at: 'not-a-date' }),
      mergedPr({ repo: 'other-repo', merged_at: '2026-12-20T00:00:00Z' }),
    ];
    expect(latestMergedByRepo(prs, ['todo-app'])).toEqual([
      { repo: 'todo-app', mergedAt: null, htmlUrl: null, prNumber: null },
    ]);
  });

  it('同日・該当なし同士は名前順に並べる', () => {
    const prs = [
      mergedPr({ repo: 'b-repo', merged_at: '2026-12-10T00:00:00Z' }),
      mergedPr({ repo: 'a-repo', merged_at: '2026-12-10T00:00:00Z' }),
    ];
    const result = latestMergedByRepo(prs, ['z-repo', 'b-repo', 'y-repo', 'a-repo']);
    expect(result.map((entry) => entry.repo)).toEqual(['a-repo', 'b-repo', 'y-repo', 'z-repo']);
  });
});

describe('openPrRanking', () => {
  it('全リポジトリを件数降順・同件数は名前順・同順位で返す', () => {
    const prs = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'reading-log', state: 'open' },
      { repo: 'reading-log', state: 'closed' }, // open でないものは数えない
      { repo: 'other-repo', state: 'open' }, // 対象外は数えない
    ];
    expect(openPrRanking(prs, ['todo-app', 'bug-shooter', 'reading-log', 'omikuji'])).toEqual([
      { repo: 'bug-shooter', count: 2, rank: 1 },
      { repo: 'todo-app', count: 2, rank: 1 },
      { repo: 'reading-log', count: 1, rank: 3 },
      { repo: 'omikuji', count: 0, rank: 4 },
    ]);
  });

  it('PR が無ければ全リポジトリ 0 件・同順位で返す', () => {
    expect(openPrRanking([], ['todo-app', 'bug-shooter'])).toEqual([
      { repo: 'bug-shooter', count: 0, rank: 1 },
      { repo: 'todo-app', count: 0, rank: 1 },
    ]);
  });
});

describe('openIssueRanking', () => {
  it('全リポジトリを件数降順・同件数は名前順・同順位で返す', () => {
    const issues = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'reading-log', state: 'open' },
      { repo: 'reading-log', state: 'closed' }, // open でないものは数えない
      { repo: 'other-repo', state: 'open' }, // 対象外は数えない
    ];
    expect(openIssueRanking(issues, ['todo-app', 'bug-shooter', 'reading-log', 'omikuji'])).toEqual([
      { repo: 'todo-app', count: 3, rank: 1 },
      { repo: 'bug-shooter', count: 1, rank: 2 },
      { repo: 'reading-log', count: 1, rank: 2 },
      { repo: 'omikuji', count: 0, rank: 4 },
    ]);
  });

  it('Issue が無ければ全リポジトリ 0 件・同順位で返す', () => {
    expect(openIssueRanking([], ['todo-app', 'bug-shooter'])).toEqual([
      { repo: 'bug-shooter', count: 0, rank: 1 },
      { repo: 'todo-app', count: 0, rank: 1 },
    ]);
  });
});

describe('openTotalRanking', () => {
  it('PRとIssueの合計で全リポジトリを合計降順・同合計は名前順・同順位で返す', () => {
    const prs = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'reading-log', state: 'closed' }, // open でないものは数えない
      { repo: 'other-repo', state: 'open' }, // 対象外は数えない
    ];
    const issues = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'reading-log', state: 'open' },
    ];
    expect(
      openTotalRanking(prs, issues, ['todo-app', 'bug-shooter', 'reading-log', 'omikuji']),
    ).toEqual([
      { repo: 'bug-shooter', prCount: 1, issueCount: 2, total: 3, rank: 1 },
      { repo: 'todo-app', prCount: 2, issueCount: 1, total: 3, rank: 1 },
      { repo: 'reading-log', prCount: 0, issueCount: 1, total: 1, rank: 3 },
      { repo: 'omikuji', prCount: 0, issueCount: 0, total: 0, rank: 4 },
    ]);
  });

  it('どちらも無ければ全リポジトリ 0 件・同順位で返す', () => {
    expect(openTotalRanking([], [], ['todo-app', 'bug-shooter'])).toEqual([
      { repo: 'bug-shooter', prCount: 0, issueCount: 0, total: 0, rank: 1 },
      { repo: 'todo-app', prCount: 0, issueCount: 0, total: 0, rank: 1 },
    ]);
  });
});

describe('openPrAgeStats', () => {
  const now = Date.parse('2026-12-28T00:00:00Z');

  it('オープン中PRの経過日数の平均と母数を返す', () => {
    const prs = [
      { repo: 'todo-app', state: 'open', created_at: '2026-12-26T00:00:00Z' }, // 2日
      { repo: 'todo-app', state: 'open', created_at: '2026-12-24T00:00:00Z' }, // 4日
      { repo: 'bug-shooter', state: 'closed', created_at: '2026-12-01T00:00:00Z' }, // 除外
    ];
    expect(openPrAgeStats(prs, now)).toEqual({ count: 2, averageDays: 3 });
  });

  it('created_at が無い・不正・未来日時のものは母数から外す', () => {
    const prs = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open', created_at: 'not-a-date' },
      { repo: 'todo-app', state: 'open', created_at: '2027-01-01T00:00:00Z' },
      { repo: 'todo-app', state: 'open', created_at: '2026-12-27T12:00:00Z' }, // 0.5日
    ];
    expect(openPrAgeStats(prs, now)).toEqual({ count: 1, averageDays: 0.5 });
  });

  it('時計のずれでわずかに未来に見えるPRは経過0日として含める', () => {
    const prs = [
      { repo: 'todo-app', state: 'open', created_at: '2026-12-28T00:30:00Z' }, // 30分未来
      { repo: 'todo-app', state: 'open', created_at: '2026-12-27T00:00:00Z' }, // 1日
    ];
    expect(openPrAgeStats(prs, now)).toEqual({ count: 2, averageDays: 0.5 });
  });

  it('対象が無ければ平均は null を返す', () => {
    expect(openPrAgeStats([], now)).toEqual({ count: 0, averageDays: null });
  });
});

describe('openPrRepoCount', () => {
  it('オープンPRがあるリポジトリを重複なく数える', () => {
    const prs = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open' },
      { repo: 'bug-shooter', state: 'open' },
      { repo: 'reading-log', state: 'closed' }, // open でないものは数えない
      { repo: 'other-repo', state: 'open' }, // 対象外は数えない
    ];
    expect(openPrRepoCount(prs, ['todo-app', 'bug-shooter', 'reading-log'])).toBe(2);
  });

  it('対象が無ければ 0 を返す', () => {
    expect(openPrRepoCount([], ['todo-app'])).toBe(0);
  });
});

describe('dependabotRepoCount', () => {
  it('オープン中の Dependabot PR があるリポジトリを重複なく数える', () => {
    const prs = [
      openPr({ number: 5, repo: 'firefly-lights' }),
      openPr({ number: 1, repo: 'firefly-lights' }),
      openPr({ number: 9, repo: 'todo-app' }),
      openPr({ number: 10, repo: 'reading-log', state: 'closed' }), // クローズ済みは数えない
      openPr({ number: 11, repo: 'omikuji', user: { login: 'kitta81' } }), // 人の PR は数えない
      openPr({ number: 12, repo: 'other-repo' }), // 対象外リポジトリは数えない
    ];
    expect(dependabotRepoCount(prs, ['firefly-lights', 'todo-app', 'reading-log'])).toBe(2);
  });

  it('対象が無ければ 0 を返す', () => {
    expect(dependabotRepoCount([], ['todo-app'])).toBe(0);
  });
});

describe('newIssuesLast7Days', () => {
  // 2026-12-10 正午を現在とし、今日を含む7日間は 12/4 0時以降。
  const now = new Date(2026, 11, 10, 12, 0, 0);
  it('今日を含む直近7日間に作成された Issue だけを数える', () => {
    const dates = [
      '2026-12-10T09:00:00', // 今日
      '2026-12-04T00:00:00', // 6日前0時ちょうど（境界・含む）
      '2026-12-03T23:59:59', // 境界の直前（含まない）
      'not-a-date', // 無効な日付
    ];
    expect(newIssuesLast7Days(dates, now)).toEqual({
      count: 2,
      startDate: '2026-12-04',
      label: '12/4',
    });
  });
  it('空配列では0件で開始日を返す', () => {
    expect(newIssuesLast7Days([], now)).toEqual({
      count: 0,
      startDate: '2026-12-04',
      label: '12/4',
    });
  });
});

describe('newPrsLast7Days', () => {
  const now = new Date(2026, 11, 10, 12, 0, 0);
  it('今日を含む直近7日間に作成された PR だけを数える', () => {
    const dates = [
      '2026-12-10T09:00:00',
      '2026-12-04T00:00:00',
      '2026-12-03T23:59:59',
      'not-a-date',
    ];
    expect(newPrsLast7Days(dates, now)).toEqual({
      count: 2,
      startDate: '2026-12-04',
      label: '12/4',
    });
  });
  it('空配列では0件で開始日を返す', () => {
    expect(newPrsLast7Days([], now)).toEqual({
      count: 0,
      startDate: '2026-12-04',
      label: '12/4',
    });
  });
});

describe('averageOpenPrsPerRepo', () => {
  it('オープンPR総数をリポジトリ数で割る', () => {
    expect(averageOpenPrsPerRepo(7, 7)).toBe(1);
    expect(averageOpenPrsPerRepo(10, 4)).toBe(2.5);
    expect(averageOpenPrsPerRepo(0, 7)).toBe(0);
  });
  it('総数が無い・リポジトリ数が0以下なら null を返す', () => {
    expect(averageOpenPrsPerRepo(undefined, 7)).toBeNull();
    expect(averageOpenPrsPerRepo(7, 0)).toBeNull();
  });
});

describe('openIssueAgeStats', () => {
  const now = Date.parse('2026-12-28T00:00:00Z');
  it('オープン中Issueの経過日数の平均と母数を返す', () => {
    const issues = [
      { repo: 'todo-app', state: 'open', created_at: '2026-12-25T00:00:00Z' }, // 3日
      { repo: 'reading-log', state: 'open', created_at: '2026-12-23T00:00:00Z' }, // 5日
      { repo: 'bug-shooter', state: 'closed', created_at: '2026-12-01T00:00:00Z' }, // 除外
    ];
    expect(openIssueAgeStats(issues, now)).toEqual({ count: 2, averageDays: 4 });
  });
  it('created_at が無い・不正・未来日時のものは母数から外す', () => {
    const issues = [
      { repo: 'todo-app', state: 'open' },
      { repo: 'todo-app', state: 'open', created_at: 'not-a-date' },
      { repo: 'todo-app', state: 'open', created_at: '2027-01-01T00:00:00Z' },
    ];
    expect(openIssueAgeStats(issues, now)).toEqual({ count: 0, averageDays: null });
  });
});
