import { Card, Group, SimpleGrid, Text } from '@mantine/core';
import type { RepoOpenIssueRanking as RankingEntry } from '../domain/stats';

/**
 * リポジトリ別オープンIssue数ランキング（多い順）。
 * entries が null のときは取得できなかったものとしてプレースホルダを表示する。
 */
export default function RepoOpenIssueRanking({ entries }: { entries: RankingEntry[] | null }) {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        リポジトリ別オープンIssue数ランキング
      </Text>
      <Text size="xs" c="dimmed" mb="md">
        対象リポジトリのオープン中 Issue（最大100件）から集計しています。
      </Text>
      {entries === null ? (
        <Text size="sm" c="dimmed">
          オープンIssue数を取得できませんでした
        </Text>
      ) : (
        <SimpleGrid cols={1} spacing="sm">
          {entries.map((entry) => (
            <Group key={entry.repo} justify="space-between" wrap="nowrap">
              <Text size="sm" fw={500} truncate>
                {entry.rank}位 {entry.repo}
              </Text>
              <Text size="sm">{entry.count}件</Text>
            </Group>
          ))}
        </SimpleGrid>
      )}
    </Card>
  );
}
