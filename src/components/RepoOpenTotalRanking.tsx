import { Card, Group, SimpleGrid, Text } from '@mantine/core';
import type { RepoOpenTotalRanking as RankingEntry } from '../domain/stats';

/**
 * リポジトリ別オープンPR・Issue合計ランキング（多い順）。
 * entries が null のときは取得できなかったものとしてプレースホルダを表示する。
 */
export default function RepoOpenTotalRanking({ entries }: { entries: RankingEntry[] | null }) {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        リポジトリ別オープンPR・Issue合計ランキング
      </Text>
      <Text size="xs" c="dimmed" mb="md">
        対象リポジトリのオープン中 PR と Issue（各最大100件）の合計から集計しています。
      </Text>
      {entries === null ? (
        <Text size="sm" c="dimmed">
          オープンPR・Issue数を取得できませんでした
        </Text>
      ) : (
        <SimpleGrid cols={1} spacing="sm">
          {entries.map((entry) => (
            <Group key={entry.repo} justify="space-between" wrap="nowrap">
              <Text size="sm" fw={500} truncate>
                {entry.rank}位 {entry.repo}
              </Text>
              <Text size="sm">
                {entry.total}件（PR {entry.prCount}件・Issue {entry.issueCount}件）
              </Text>
            </Group>
          ))}
        </SimpleGrid>
      )}
    </Card>
  );
}
