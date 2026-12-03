/**
 * GitHub API からは取得できない指標のスナップショット。
 * TODOアプリ側の CI で確認した現行値（2026-12-03 時点）を静的に表示する。
 */
export const SNAPSHOT = {
  asOf: '2026-12-03',
  unitTests: 186,
  coverage: {
    statements: 94.6,
    branches: 91.5,
    functions: 96.0,
    lines: 97.3,
  },
} as const;
