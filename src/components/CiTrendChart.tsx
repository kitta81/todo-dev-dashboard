import { Anchor, Box, Card, Flex, Text, Tooltip } from '@mantine/core';
import type { CiTrendPoint } from '../domain/stats';
import { formatDate } from '../domain/dates';

function colorFor(conclusion: string | null): string {
  switch (conclusion) {
    case 'success':
      return 'var(--mantine-color-green-6)';
    case 'failure':
      return 'var(--mantine-color-red-6)';
    case 'cancelled':
      return 'var(--mantine-color-gray-6)';
    default:
      return 'var(--mantine-color-yellow-6)';
  }
}

function labelFor(conclusion: string | null): string {
  switch (conclusion) {
    case 'success':
      return '成功';
    case 'failure':
      return '失敗';
    case 'cancelled':
      return 'キャンセル';
    default:
      return conclusion ?? '不明';
  }
}

export default function CiTrendChart({ trend }: { trend: CiTrendPoint[] }) {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        CI 実行結果の推移
      </Text>
      <Text size="xs" c="dimmed" mb="md">
        直近 {trend.length} 件（左が古い順）。四角をクリックすると GitHub の実行ページを開きます。
      </Text>
      {trend.length === 0 ? (
        <Text size="sm" c="dimmed">
          データがありません
        </Text>
      ) : (
        <Flex gap={4} wrap="wrap">
          {trend.map((point) => (
            <Tooltip
              key={point.id}
              label={`${formatDate(point.createdAt)}: ${labelFor(point.conclusion)}`}
              withArrow
            >
              <Anchor href={point.htmlUrl} target="_blank" rel="noreferrer" underline="never">
                <Box
                  w={18}
                  h={18}
                  style={{ backgroundColor: colorFor(point.conclusion), borderRadius: 3 }}
                />
              </Anchor>
            </Tooltip>
          ))}
        </Flex>
      )}
      <Flex gap="md" mt="md">
        <Text size="xs" c="dimmed">
          ■ 成功
        </Text>
        <Text size="xs" c="dimmed">
          ■ 失敗
        </Text>
        <Text size="xs" c="dimmed">
          ■ キャンセル等
        </Text>
      </Flex>
    </Card>
  );
}
