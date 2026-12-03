import { Anchor, Card, Stack, Text } from '@mantine/core';
import type { GithubPull } from '../domain/types';
import { formatDate } from '../domain/dates';

export default function RecentPrList({ pulls }: { pulls: GithubPull[] }) {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="md">
        最近マージされた PR
      </Text>
      {pulls.length === 0 ? (
        <Text size="sm" c="dimmed">
          マージ済み PR がありません
        </Text>
      ) : (
        <Stack gap="sm">
          {pulls.map((pull) => (
            <div key={pull.id}>
              <Anchor href={pull.html_url} target="_blank" rel="noreferrer" size="sm" fw={500}>
                #{pull.number} {pull.title}
              </Anchor>
              <Text size="xs" c="dimmed">
                {formatDate(pull.merged_at)} マージ
                {pull.user ? ` · @${pull.user.login}` : ''}
              </Text>
            </div>
          ))}
        </Stack>
      )}
    </Card>
  );
}
