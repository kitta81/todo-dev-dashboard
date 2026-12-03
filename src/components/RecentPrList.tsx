import { Anchor, Card, SimpleGrid, Text } from '@mantine/core';
import type { GithubPull, GithubPullDetail } from '../domain/types';
import { formatDate } from '../domain/dates';

export default function RecentPrList({
  pulls,
  details,
}: {
  pulls: GithubPull[];
  details: GithubPullDetail[];
}) {
  const detailByNumber = new Map(details.map((d) => [d.number, d]));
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
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {pulls.map((pull) => {
            const detail = detailByNumber.get(pull.number);
            return (
              <div key={pull.id}>
                <Anchor href={pull.html_url} target="_blank" rel="noreferrer" size="sm" fw={500}>
                  #{pull.number} {pull.title}
                </Anchor>
                <Text size="xs" c="dimmed">
                  {formatDate(pull.merged_at)} マージ
                  {pull.user ? ` · @${pull.user.login}` : ''}
                </Text>
                {detail && (
                  <Text size="xs" c="dimmed">
                    +{detail.additions} / -{detail.deletions} 行 · {detail.changed_files}{' '}
                    ファイル · レビューコメント {detail.review_comments} 件
                  </Text>
                )}
              </div>
            );
          })}
        </SimpleGrid>
      )}
    </Card>
  );
}
