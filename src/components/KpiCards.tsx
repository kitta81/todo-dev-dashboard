import { Card, SimpleGrid, Text } from '@mantine/core';
import type { DashboardData } from '../domain/types';
import {
  ciAverageDurationSec,
  ciSuccessStats,
  commitStreak,
  dependabotRepoCount,
  filterCiRuns,
  formatDays,
  formatDuration,
  formatLeadTime,
  formatPercent,
  averageOpenPrsPerRepo,
  issueCloseStats,
  mergedPrsLast7Days,
  mergedPrsThisWeek,
  newIssuesLast7Days,
  newPrsLast7Days,
  nonDependabotOpenPrCount,
  openIssueAgeStats,
  openPrAgeStats,
  openPrRepoCount,
  prLeadTimesHours,
  unprocessedDependabotPrs,
} from '../domain/stats';
import { COMMIT_HISTORY_LIMIT, TARGET_REPOS } from '../lib/github';
import { formatDate } from '../domain/dates';

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card withBorder padding="md" radius="md">
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text size="xl" fw={700} mt={4}>
        {value}
      </Text>
      {sub && (
        <Text size="xs" c="dimmed" mt={2}>
          {sub}
        </Text>
      )}
    </Card>
  );
}

export default function KpiCards({ data }: { data: DashboardData }) {
  const ciRuns = filterCiRuns(data.runs);
  const successStats = ciSuccessStats(ciRuns);
  const avgDuration = ciAverageDurationSec(ciRuns);
  const latest = data.releases[0];
  const leadTimes = prLeadTimesHours(data.pulls);
  const avgLeadTime =
    leadTimes.length === 0
      ? null
      : leadTimes.reduce((sum, h) => sum + h, 0) / leadTimes.length;
  const issueStats = issueCloseStats(data.closedIssues);
  const streak = commitStreak(
    data.commits.flatMap((commit) =>
      commit.commit.author ? [commit.commit.author.date] : [],
    ),
  );
  const thisWeek = mergedPrsThisWeek(data.pulls);
  const last7Days = mergedPrsLast7Days(data.pulls);
  const newIssues = data.recentIssueCreatedDates
    ? newIssuesLast7Days(data.recentIssueCreatedDates)
    : null;
  const newPrs = data.recentPrCreatedDates
    ? newPrsLast7Days(data.recentPrCreatedDates)
    : null;
  const avgOpenPrsPerRepo = averageOpenPrsPerRepo(
    data.openPrTotal,
    TARGET_REPOS.length,
  );
  const nonDependabotOpenPrs = nonDependabotOpenPrCount(
    data.openPrTotal,
    data.dependabotOpenPrs,
  );
  const openPrAge = data.openPrsByRepo ? openPrAgeStats(data.openPrsByRepo) : null;
  const openIssueAge = data.openIssuesByRepo
    ? openIssueAgeStats(data.openIssuesByRepo)
    : null;
  // v3 キャッシュには dependabotOpenPrs が無い場合がある。その場合は
  // 件数を出さず、次回更新時に表示される旨だけ出す。
  const dependabot = data.dependabotOpenPrs
    ? unprocessedDependabotPrs(data.dependabotOpenPrs)
    : null;
  // 取得した範囲の端まで連続していた場合、実際はもっと長い可能性がある
  const streakCapped =
    streak.reachedEdge && data.commits.length >= COMMIT_HISTORY_LIMIT;

  return (
    <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
      <KpiCard
        label="最新バージョン"
        value={latest ? latest.tag_name : '-'}
        sub={latest ? `公開日 ${formatDate(latest.published_at)}` : undefined}
      />
      <KpiCard label="総リリース数" value={`${data.releases.length}`} sub="GitHub Releases" />
      <KpiCard
        label="累計マージ PR 数"
        value={`${data.mergedPrTotal}`}
        sub="search API 集計"
      />
      <KpiCard
        label="今週のマージ数"
        value={`${thisWeek.count}件`}
        sub={`${thisWeek.label}週のマージ済み PR`}
      />
      <KpiCard
        label="直近7日間のマージ数"
        value={`${last7Days.count}件`}
        sub={`${last7Days.label}以降（今日を含む7日間）のマージ済み PR`}
      />
      <KpiCard
        label="直近7日間の新規Issue数"
        value={newIssues ? `${newIssues.count}件` : '-'}
        sub={
          newIssues
            ? `${newIssues.label}以降（今日を含む7日間）に作成された Issue（${TARGET_REPOS.length}リポジトリ、最大100件から集計）`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="直近7日間の新規PR数"
        value={newPrs ? `${newPrs.count}件` : '-'}
        sub={
          newPrs
            ? `${newPrs.label}以降（今日を含む7日間）に作成された PR（${TARGET_REPOS.length}リポジトリ、最大100件から集計）`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="Dependabot 未処理 PR"
        value={dependabot ? `${dependabot.total}件` : '-'}
        sub={
          dependabot
            ? dependabot.total === 0
              ? `${TARGET_REPOS.length}リポジトリに未処理なし`
              : dependabot.byRepo
                  .map((entry) => `${entry.repo} ${entry.count}件`)
                  .join('・')
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="オープン PR 総数"
        value={data.openPrTotal !== undefined ? `${data.openPrTotal}件` : '-'}
        sub={
          data.openPrTotal !== undefined
            ? `${TARGET_REPOS.length}リポジトリ合計（search API 集計）`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="リポジトリあたり平均オープンPR数"
        value={avgOpenPrsPerRepo !== null ? `${avgOpenPrsPerRepo.toFixed(1)}件` : '-'}
        sub={
          avgOpenPrsPerRepo !== null
            ? `オープンPR総数 ${data.openPrTotal}件 ÷ 集計対象 ${TARGET_REPOS.length}リポジトリ`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="Dependabot以外のオープンPR数"
        value={nonDependabotOpenPrs !== null ? `${nonDependabotOpenPrs}件` : '-'}
        sub={
          nonDependabotOpenPrs !== null
            ? `${TARGET_REPOS.length}リポジトリ合計（オープンPR総数からDependabotを除く）`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="Dependabot PRがあるリポジトリ数"
        value={
          data.dependabotOpenPrs ? `${dependabotRepoCount(data.dependabotOpenPrs, TARGET_REPOS)}件` : '-'
        }
        sub={
          data.dependabotOpenPrs
            ? `集計対象 ${TARGET_REPOS.length}リポジトリ中`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="オープンPRがあるリポジトリ数"
        value={data.openPrsByRepo ? `${openPrRepoCount(data.openPrsByRepo, TARGET_REPOS)}件` : '-'}
        sub={
          data.openPrsByRepo
            ? `集計対象 ${TARGET_REPOS.length}リポジトリ中`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="オープンPR平均経過日数"
        value={openPrAge ? formatDays(openPrAge.averageDays) : '-'}
        sub={
          openPrAge
            ? openPrAge.count > 0
              ? `オープン中 PR ${openPrAge.count} 件の作成からの平均（最大100件から集計）`
              : '対象データなし'
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="オープン Issue 総数"
        value={data.openIssueTotal !== undefined ? `${data.openIssueTotal}件` : '-'}
        sub={
          data.openIssueTotal !== undefined
            ? `${TARGET_REPOS.length}リポジトリ合計（search API 集計）`
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="オープンIssue平均経過日数"
        value={openIssueAge ? formatDays(openIssueAge.averageDays) : '-'}
        sub={
          openIssueAge
            ? openIssueAge.count > 0
              ? `オープン中 Issue ${openIssueAge.count} 件の作成からの平均（最大100件から集計）`
              : '対象データなし'
            : '次回更新時に表示されます'
        }
      />
      <KpiCard
        label="リポジトリ総数"
        value={`${TARGET_REPOS.length}件`}
        sub="集計対象リポジトリ"
      />
      <KpiCard
        label="クローズ済み Issue 数"
        value={`${data.closedIssueTotal}`}
        sub="search API 集計"
      />
      <KpiCard
        label="CI 成功率"
        value={formatPercent(successStats.rate)}
        sub={
          successStats.total > 0
            ? `直近の CI ${successStats.total} 件中 ${successStats.success} 件成功`
            : '対象データなし'
        }
      />
      <KpiCard
        label="CI 平均所要時間"
        value={formatDuration(avgDuration)}
        sub="成功した CI 実行の平均"
      />
      <KpiCard
        label="PR 平均リードタイム"
        value={formatLeadTime(avgLeadTime)}
        sub={
          leadTimes.length > 0
            ? `マージ済み PR ${leadTimes.length} 件の作成→マージ平均`
            : '対象データなし'
        }
      />
      <KpiCard
        label="Issue 平均クローズ日数"
        value={formatDays(issueStats.averageDays)}
        sub={
          issueStats.count > 0
            ? `クローズ済み Issue ${issueStats.count} 件の作成→クローズ平均`
            : '対象データなし'
        }
      />
      <KpiCard
        label="連続コミット日数"
        value={streakCapped ? `${streak.days}日以上` : `${streak.days}日`}
        sub={`main ブランチへのコミット（直近${COMMIT_HISTORY_LIMIT}件から集計）`}
      />
    </SimpleGrid>
  );
}
