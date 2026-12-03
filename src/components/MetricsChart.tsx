import { Box, Card, Flex, SimpleGrid, Text, Tooltip } from '@mantine/core';
import type { MetricsEntry } from '../domain/types';
import {
  latestMetrics,
  latestWithCoverage,
  metricsChartPoints,
  type MetricsChartPoint,
} from '../domain/metrics';
import { formatDate } from '../domain/dates';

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

function TestsChart({ points }: { points: MetricsChartPoint[] }) {
  const max = Math.max(1, ...points.map((p) => p.tests));
  return (
    <div>
      <Text size="sm" fw={600} mb="xs">
        テスト件数の推移
      </Text>
      <Flex align="flex-end" gap={6} h={120} mt="md">
        {points.map((point) => (
          <Tooltip
            key={point.date}
            label={`${formatDate(point.date)}: ${point.tests} 件（${point.source === 'release' ? 'リリース時' : 'CI 記録'}）`}
            withArrow
          >
            <Flex direction="column" align="center" justify="flex-end" style={{ flex: 1 }} h="100%">
              <Text size="xs" c="dimmed">
                {point.tests}
              </Text>
              <Box
                w="100%"
                style={{
                  height: `${Math.max(4, (point.tests / max) * 90)}px`,
                  backgroundColor: 'var(--mantine-color-violet-6)',
                  borderRadius: '3px 3px 0 0',
                }}
              />
              <Text size="xs" c="dimmed" mt={4}>
                {point.label}
              </Text>
            </Flex>
          </Tooltip>
        ))}
      </Flex>
    </div>
  );
}

const COVERAGE_SERIES = [
  { key: 'statements', label: 'Statements', color: 'var(--mantine-color-blue-6)' },
  { key: 'branches', label: 'Branches', color: 'var(--mantine-color-teal-6)' },
  { key: 'functions', label: 'Functions', color: 'var(--mantine-color-orange-6)' },
  { key: 'lines', label: 'Lines', color: 'var(--mantine-color-pink-6)' },
] as const;

type CoverageKey = (typeof COVERAGE_SERIES)[number]['key'];

const CHART_W = 320;
const CHART_H = 130;
const PAD = { left: 30, right: 8, top: 8, bottom: 18 };

function CoverageChart({ points }: { points: MetricsChartPoint[] }) {
  const values = points.flatMap((p) =>
    COVERAGE_SERIES.map((s) => p[s.key]).filter((v): v is number => v !== null),
  );
  if (values.length === 0) {
    return (
      <div>
        <Text size="sm" fw={600} mb="xs">
          カバレッジの推移
        </Text>
        <Text size="sm" c="dimmed">
          カバレッジの記録がまだありません
        </Text>
      </div>
    );
  }
  const yMin = Math.max(0, Math.floor(Math.min(...values) - 2));
  const yMax = 100;
  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * innerH;

  // null の点では線を分割し、連続した記録がある区間だけを繋ぐ
  function segments(key: CoverageKey): { x: number; y: number; value: number; date: string }[][] {
    const result: { x: number; y: number; value: number; date: string }[][] = [];
    let current: { x: number; y: number; value: number; date: string }[] = [];
    points.forEach((point, i) => {
      const value = point[key];
      if (value === null) {
        if (current.length > 0) result.push(current);
        current = [];
      } else {
        current.push({ x: x(i), y: y(value), value, date: point.date });
      }
    });
    if (current.length > 0) result.push(current);
    return result;
  }

  return (
    <div>
      <Text size="sm" fw={600} mb="xs">
        カバレッジの推移（%）
      </Text>
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="カバレッジの推移グラフ"
      >
        {[yMin, Math.round((yMin + yMax) / 2), yMax].map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={CHART_W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--mantine-color-gray-3)"
              strokeDasharray="3 3"
            />
            <text x={PAD.left - 4} y={y(tick) + 3} textAnchor="end" fontSize={9} fill="var(--mantine-color-dimmed)">
              {tick}
            </text>
          </g>
        ))}
        {points.map((point, i) => (
          <text
            key={point.date}
            x={x(i)}
            y={CHART_H - 4}
            textAnchor="middle"
            fontSize={9}
            fill="var(--mantine-color-dimmed)"
          >
            {point.label}
          </text>
        ))}
        {COVERAGE_SERIES.map((series) => (
          <g key={series.key}>
            {segments(series.key).map((segment, si) =>
              segment.length > 1 ? (
                <polyline
                  key={si}
                  points={segment.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={series.color}
                  strokeWidth={2}
                />
              ) : null,
            )}
            {segments(series.key)
              .flat()
              .map((p) => (
                <circle key={p.date} cx={p.x} cy={p.y} r={3} fill={series.color}>
                  <title>{`${series.label}: ${p.value}%（${formatDate(p.date)}）`}</title>
                </circle>
              ))}
          </g>
        ))}
      </svg>
      <Flex gap="md" mt={4} wrap="wrap">
        {COVERAGE_SERIES.map((series) => (
          <Text key={series.key} size="xs" c="dimmed">
            <span style={{ color: series.color }}>■</span> {series.label}
          </Text>
        ))}
      </Flex>
      <Text size="xs" c="dimmed" mt={4}>
        記録が無い期間は線を繋いでいません。
      </Text>
    </div>
  );
}

export default function MetricsChart({ entries }: { entries: MetricsEntry[] }) {
  const points = metricsChartPoints(entries);
  const latest = latestMetrics(entries);
  const latestCoverage = latestWithCoverage(entries);

  return (
    <Card withBorder padding="md" radius="md">
      <Text fw={600} mb="xs">
        テストとカバレッジの推移
      </Text>
      <Text size="xs" c="dimmed" mb="md">
        TODOアプリ側の CI が metrics ブランチに記録している履歴から表示しています。
      </Text>
      {latest === null ? (
        <Text size="sm" c="dimmed">
          履歴データを取得できませんでした。
        </Text>
      ) : (
        <>
          <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md" mb="lg">
            <Metric label={`単体テスト（${formatDate(latest.date)} 時点）`} value={`${latest.tests} 件`} />
            <Metric
              label="Statements"
              value={latestCoverage ? `${latestCoverage.coverage?.statements}%` : '-'}
            />
            <Metric
              label="Branches"
              value={latestCoverage ? `${latestCoverage.coverage?.branches}%` : '-'}
            />
            <Metric
              label="Functions"
              value={latestCoverage ? `${latestCoverage.coverage?.functions}%` : '-'}
            />
            <Metric
              label="Lines"
              value={latestCoverage ? `${latestCoverage.coverage?.lines}%` : '-'}
            />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <TestsChart points={points} />
            <CoverageChart points={points} />
          </SimpleGrid>
        </>
      )}
    </Card>
  );
}
