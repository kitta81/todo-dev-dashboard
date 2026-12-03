import { Card, SimpleGrid, Text } from '@mantine/core';
import type { DashboardData } from '../domain/types';
import {
  ciAverageDurationSec,
  ciSuccessStats,
  filterCiRuns,
  formatDuration,
  formatPercent,
} from '../domain/stats';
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

  return (
    <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="md">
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
    </SimpleGrid>
  );
}
