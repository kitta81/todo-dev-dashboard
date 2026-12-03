import { Anchor, Badge, Card, Text, Timeline } from '@mantine/core';
import type { GithubRelease } from '../domain/types';
import { formatDate } from '../domain/dates';

/** リリースノートの Markdown をざっくりプレーンテキスト化して抜粋する。 */
function excerpt(body: string | null, maxLength = 160): string {
  if (!body) return '';
  const text = body
    .replace(/[#>*`_[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

export default function ReleaseTimeline({ releases }: { releases: GithubRelease[] }) {
  return (
    <Card withBorder padding="md" radius="md" h="100%">
      <Text fw={600} mb="md">
        リリースのタイムライン
      </Text>
      {releases.length === 0 ? (
        <Text size="sm" c="dimmed">
          リリースがありません
        </Text>
      ) : (
        <Timeline active={0} bulletSize={14} lineWidth={2}>
          {releases.slice(0, 12).map((release) => (
            <Timeline.Item
              key={release.id}
              title={
                <Anchor href={release.html_url} target="_blank" rel="noreferrer" fw={600}>
                  {release.tag_name}
                  {release.name && release.name !== release.tag_name ? ` — ${release.name}` : ''}
                </Anchor>
              }
            >
              <Text size="xs" c="dimmed" mt={2}>
                {formatDate(release.published_at)}
                {release.prerelease && (
                  <Badge size="xs" ml="xs" color="yellow">
                    プレリリース
                  </Badge>
                )}
              </Text>
              {excerpt(release.body) && (
                <Text size="sm" mt={4}>
                  {excerpt(release.body)}
                </Text>
              )}
            </Timeline.Item>
          ))}
        </Timeline>
      )}
    </Card>
  );
}
