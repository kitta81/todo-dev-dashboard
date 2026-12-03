import { Card, SimpleGrid, Text } from '@mantine/core';
import { SNAPSHOT } from '../domain/snapshot';

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text size="lg" fw={700} mt={2}>
        {value}
      </Text>
    </div>
  );
}

export default function SnapshotCard() {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="xs">
        テストとカバレッジ（現在のスナップショット）
      </Text>
      <Text size="xs" c="dimmed" mb="md">
        GitHub API からは取得できないため、TODOアプリ側の CI で確認した値（{SNAPSHOT.asOf}{' '}
        時点）を静的に表示しています。
      </Text>
      <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="md">
        <Metric label="単体テスト" value={`${SNAPSHOT.unitTests} 件`} />
        <Metric label="Statements" value={`${SNAPSHOT.coverage.statements}%`} />
        <Metric label="Branches" value={`${SNAPSHOT.coverage.branches}%`} />
        <Metric label="Functions" value={`${SNAPSHOT.coverage.functions}%`} />
        <Metric label="Lines" value={`${SNAPSHOT.coverage.lines}%`} />
      </SimpleGrid>
    </Card>
  );
}
