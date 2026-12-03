# PROGRESS

## 2026-12-04

- プロジェクトを新規作成（kitta81/todo-dev-dashboard）。雛形は todo-app の構成を流用し、不要な依存（PWA・Supabase・Playwright 等）を外した
- データ取得層を実装: GitHub REST API（repo / releases / pulls / actions runs / search）を認証なしで取得し、localStorage に10分キャッシュ。失敗時はキャッシュ＋注記表示
- 集計ロジックを `src/domain/stats.ts` の純粋関数に切り出し（CI 成功率、CI 平均所要時間、CI 推移、週ごとマージ PR 数、最近のマージ PR）
- 画面を実装: KPI カード6種、週ごとマージ PR 棒グラフ、CI 実行結果の推移、リリースタイムライン、最近の PR 一覧、テスト／カバレッジのスナップショット（静的値: テスト186件、カバレッジ 94.6 / 91.5 / 96.0 / 97.3、2026-12-03 時点）
- 単体テストを作成（集計ロジック、キャッシュ挙動、App の表示スモーク）計19件、全て通過。typecheck / lint / build も成功
- CI（typecheck / lint / test / build）と Deploy（GitHub Actions 方式の Pages デプロイ）のワークフローを用意
- 初回 push（コミット 8b5700c）で CI が success になったことを API で確認済み
- Deploy ワークフローはビルドまで成功し、`actions/configure-pages` で失敗。これは GitHub Pages が未有効化のためで、有効化後に再実行すれば通る見込み

### 残っている作業

- GitHub Pages の有効化（Settings → Pages で Source を「GitHub Actions」に設定）※ブラウザ作業のため別途実施。有効化後に Deploy ワークフローを再実行する
