import { Anchor, Card, Group, SimpleGrid, Text } from '@mantine/core';
import type { RepoLatestMerge } from '../domain/stats';
import { formatDate } from '../domain/dates';

/**
 * リポジトリ別の直近マージ日一覧（新しい順）。
 * entries が null のときは取得できなかったものとしてプレースホルダを表示する。
 */
export default function RepoLatestMergeList({ entries }: { entries: RepoLatestMerge[] | null }) {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        リポジトリ別の直近マージ日
      </Text>
      <Text size="xs" c="dimmed" mb="md">
        対象リポジトリのマージ済み PR 直近100件から集計しています。
      </Text>
      {entries === null ? (
        <Text size="sm" c="dimmed">
          直近マージ日を取得できませんでした
        </Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {entries.map((entry) => (
            <Group key={entry.repo} justify="space-between" wrap="nowrap">
              <Text size="sm" fw={500}>
                {entry.repo}
              </Text>
              {entry.mergedAt && entry.htmlUrl ? (
                <Anchor href={entry.htmlUrl} target="_blank" rel="noreferrer" size="sm">
                  {formatDate(entry.mergedAt)}（#{entry.prNumber}）
                </Anchor>
              ) : (
                <Text size="sm" c="dimmed">
                  —
                </Text>
              )}
            </Group>
          ))}
        </SimpleGrid>
      )}
    </Card>
  );
}
