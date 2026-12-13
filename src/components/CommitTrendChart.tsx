import { Box, Card, Flex, Text, Tooltip } from '@mantine/core';
import type { DailyCount } from '../domain/stats';
import { TARGET_REPOS } from '../lib/github';

export default function CommitTrendChart({ days }: { days: DailyCount[] | null }) {
  const max = days ? Math.max(1, ...days.map((d) => d.count)) : 1;
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        直近7日間のコミット数
      </Text>
      <Text size="xs" c="dimmed">
        {TARGET_REPOS.length}リポジトリ合計（main ブランチ）
      </Text>
      {days === null ? (
        <Text size="sm" c="dimmed" mt="md">
          次回更新時に表示されます
        </Text>
      ) : (
        <Flex align="flex-end" gap={6} h={140} mt="md">
          {days.map((day) => (
            <Tooltip key={day.date} label={`${day.date}: ${day.count} 件`} withArrow>
              <Flex
                direction="column"
                align="center"
                justify="flex-end"
                style={{ flex: 1 }}
                h="100%"
              >
                <Text size="xs" c="dimmed">
                  {day.count > 0 ? day.count : ''}
                </Text>
                <Box
                  w="100%"
                  style={{
                    height:
                      day.count > 0 ? `${Math.max(4, (day.count / max) * 100)}px` : '0px',
                    backgroundColor: 'var(--mantine-color-teal-6)',
                    borderRadius: '3px 3px 0 0',
                  }}
                />
                <Text size="xs" c="dimmed" mt={4}>
                  {day.label}
                </Text>
              </Flex>
            </Tooltip>
          ))}
        </Flex>
      )}
    </Card>
  );
}
