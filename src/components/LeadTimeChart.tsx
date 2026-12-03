import { Box, Card, Flex, Text, Tooltip } from '@mantine/core';
import { formatLeadTime, type WeeklyLeadTime } from '../domain/stats';

export default function LeadTimeChart({ weeks }: { weeks: WeeklyLeadTime[] }) {
  const max = Math.max(
    1,
    ...weeks.map((w) => (w.averageHours === null ? 0 : w.averageHours)),
  );
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        週ごとの PR リードタイム（平均）
      </Text>
      <Text size="xs" c="dimmed">
        その週にマージされた PR の、作成からマージまでの平均所要時間です。
      </Text>
      <Flex align="flex-end" gap={6} h={140} mt="md">
        {weeks.map((week) => (
          <Tooltip
            key={week.weekStart}
            label={
              week.count === 0
                ? `${week.weekStart} の週: マージされた PR なし`
                : `${week.weekStart} の週: 平均 ${formatLeadTime(week.averageHours)}（${week.count} 件）`
            }
            withArrow
          >
            <Flex direction="column" align="center" justify="flex-end" style={{ flex: 1 }} h="100%">
              <Text size="xs" c="dimmed">
                {week.averageHours !== null ? formatLeadTime(week.averageHours) : ''}
              </Text>
              <Box
                w="100%"
                style={{
                  height: `${Math.max(4, ((week.averageHours ?? 0) / max) * 100)}px`,
                  backgroundColor: 'var(--mantine-color-teal-6)',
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
