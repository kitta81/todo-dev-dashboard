import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Anchor,
  Button,
  Container,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { TARGET_REPOS, loadDashboardData, type LoadResult } from './lib/github';
import {
  ciTrend,
  dailyCommitCounts,
  filterCiRuns,
  latestMergedByRepo,
  openIssueRanking,
  openPrRanking,
  openTotalRanking,
  recentMergedPrs,
  weeklyAverageLeadTime,
  weeklyMergedPrCounts,
} from './domain/stats';
import { formatDateTime } from './domain/dates';
import KpiCards from './components/KpiCards';
import WeeklyChart from './components/WeeklyChart';
import CommitTrendChart from './components/CommitTrendChart';
import LeadTimeChart from './components/LeadTimeChart';
import CiTrendChart from './components/CiTrendChart';
import ReleaseTimeline from './components/ReleaseTimeline';
import RecentPrList from './components/RecentPrList';
import MetricsChart from './components/MetricsChart';
import RepoLatestMergeList from './components/RepoLatestMergeList';
import RepoOpenPrRanking from './components/RepoOpenPrRanking';
import RepoOpenIssueRanking from './components/RepoOpenIssueRanking';
import RepoOpenTotalRanking from './components/RepoOpenTotalRanking';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; result: LoadResult }
  | { kind: 'error'; message: string };

export default function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force: boolean) => {
    if (force) setRefreshing(true);
    try {
      const result = await loadDashboardData(force);
      setState({ kind: 'ready', result });
    } catch {
      setState({
        kind: 'error',
        message: 'GitHub API からデータを取得できず、キャッシュもありませんでした。',
      });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadDashboardData(false)
      .then((result) => {
        if (!cancelled) setState({ kind: 'ready', result });
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            kind: 'error',
            message: 'GitHub API からデータを取得できず、キャッシュもありませんでした。',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Container size="lg" py="xl">
      <Stack gap="lg">
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <div>
            <Title order={1} size="h2">
              TODOアプリ開発ダッシュボード
            </Title>
            <Text c="dimmed" size="sm" mt={4}>
              <Anchor href="https://github.com/kitta81/todo-app" target="_blank" rel="noreferrer">
                kitta81/todo-app
              </Anchor>
              の開発状況（リリース・PR・CI）を GitHub API から取得して表示します。
            </Text>
          </div>
          <Button variant="light" onClick={() => void load(true)} loading={refreshing}>
            最新の情報に更新
          </Button>
        </Group>

        {state.kind === 'loading' && (
          <Group justify="center" py="xl">
            <Loader />
            <Text c="dimmed">データを取得しています…</Text>
          </Group>
        )}

        {state.kind === 'error' && (
          <Alert color="red" title="データを取得できませんでした">
            {state.message} 時間をおいて再度お試しください。
          </Alert>
        )}

        {state.kind === 'ready' && (
          <>
            {state.result.stale ? (
              <Alert color="yellow" title="最新のデータを取得できませんでした">
                レート制限などのため、前回取得したキャッシュ（{formatDateTime(state.result.fetchedAt)}
                ）を表示しています。
              </Alert>
            ) : (
              <Text size="xs" c="dimmed">
                データ取得: {formatDateTime(state.result.fetchedAt)}（10分間はキャッシュを表示します）
              </Text>
            )}
            <KpiCards data={state.result.data} />
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
              <WeeklyChart weeks={weeklyMergedPrCounts(state.result.data.pulls, 12)} />
              <LeadTimeChart weeks={weeklyAverageLeadTime(state.result.data.pulls, 12)} />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
              <CommitTrendChart
                days={
                  state.result.data.recentCommitDates
                    ? dailyCommitCounts(state.result.data.recentCommitDates, 7)
                    : null
                }
              />
              <CiTrendChart trend={ciTrend(filterCiRuns(state.result.data.runs), 40)} />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
              <RepoLatestMergeList
                entries={
                  state.result.data.mergedPrsByRepo
                    ? latestMergedByRepo(state.result.data.mergedPrsByRepo, TARGET_REPOS)
                    : null
                }
              />
              <RepoOpenPrRanking
                entries={
                  state.result.data.openPrsByRepo
                    ? openPrRanking(state.result.data.openPrsByRepo, TARGET_REPOS)
                    : null
                }
              />
              <RepoOpenIssueRanking
                entries={
                  state.result.data.openIssuesByRepo
                    ? openIssueRanking(state.result.data.openIssuesByRepo, TARGET_REPOS)
                    : null
                }
              />
              <RepoOpenTotalRanking
                entries={
                  state.result.data.openPrsByRepo && state.result.data.openIssuesByRepo
                    ? openTotalRanking(
                        state.result.data.openPrsByRepo,
                        state.result.data.openIssuesByRepo,
                        TARGET_REPOS,
                      )
                    : null
                }
              />
            </SimpleGrid>
            <MetricsChart entries={state.result.data.metrics} />
            <ReleaseTimeline releases={state.result.data.releases} />
            <RecentPrList
              pulls={recentMergedPrs(state.result.data.pulls, 20)}
              details={state.result.data.prDetails}
            />
          </>
        )}
      </Stack>
    </Container>
  );
}
