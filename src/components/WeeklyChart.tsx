import { Box, Card, Flex, Text, Tooltip } from '@mantine/core';
import type { WeeklyCount } from '../domain/stats';

export default function WeeklyChart({ weeks }: { weeks: WeeklyCount[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.count));
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        週ごとのマージ PR 数
      </Text>
      <Flex align="flex-end" gap={6} h={140} mt="md">
        {weeks.map((week) => (
          <Tooltip
            key={week.weekStart}
            label={`${week.weekStart} の週: ${week.count} 件`}
            withArrow
          >
            <Flex direction="column" align="center" justify="flex-end" style={{ flex: 1 }} h="100%">
              <Text size="xs" c="dimmed">
                {week.count > 0 ? week.count : ''}
              </Text>
              <Box
                w="100%"
                style={{
                  height:
                    week.count > 0 ? `${Math.max(4, (week.count / max) * 100)}px` : '0px',
                  backgroundColor: 'var(--mantine-color-blue-6)',
                  borderRadius: '3px 3px 0 0',
                }}
              />
              <Text size="xs" c="dimmed" mt={4}>
                {week.label}
              </Text>
            </Flex>
          </Tooltip>
        ))}
      </Flex>
    </Card>
  );
}
