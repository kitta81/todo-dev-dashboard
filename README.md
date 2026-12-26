# TODOアプリ開発ダッシュボード

[kitta81/todo-app](https://github.com/kitta81/todo-app) の開発状況を可視化するダッシュボードサイトです。
公開先: https://kitta81.github.io/todo-dev-dashboard/

## 表示内容

- KPI: 最新バージョン、総リリース数、累計マージ PR 数、今週のマージ数、クローズ済み Issue 数、CI 成功率、CI 平均所要時間、連続コミット日数（ストリーク）
- 週ごとのマージ PR 数の棒グラフ、CI 実行結果の推移
- リポジトリ別の直近マージ日とオープンPR数・オープンIssue数ランキング
- リリースのタイムライン、最近マージされた PR の一覧
- テスト数とカバレッジ（GitHub API から取得できないため、TODOアプリ側 CI で確認した値のスナップショットを静的表示）

## データ取得

- ブラウザから GitHub REST API を認証なしで叩きます（対象は公開リポジトリ kitta81/todo-app）
- 取得結果は localStorage に10分間キャッシュします
- レート制限や取得失敗時は、キャッシュがあればそれを表示し、その旨を控えめに注記します

## 開発

```bash
npm install
npm run dev        # 開発サーバー
npm test           # 単体テスト（Vitest）
npm run typecheck  # 型チェック
npm run lint       # ESLint
npm run build      # ビルド
```

技術構成: React + Vite + TypeScript、UI は Mantine（ダークテーマ）。
集計ロジックは `src/domain/stats.ts` の純粋関数に切り出し、単体テストを付けています。
