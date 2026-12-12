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

## 2026-12-04（リードタイム系とテスト／カバレッジ推移の追加）

- リードタイム系を追加
  - KPI に「PR 平均リードタイム」（マージ済み PR の作成→マージ平均）と「Issue 平均クローズ日数」（クローズ済み Issue の作成→クローズ平均、PR を除外）を追加し、KPI は8枚構成に
  - 「週ごとの PR リードタイム（平均）」棒グラフを追加
  - 最近マージされた PR 一覧を20件に増やし、直近20件の PR 詳細（変更行数 +additions / -deletions、変更ファイル数、レビューコメント数）を併記。詳細取得は Promise.allSettled で1件の失敗が全体に影響しないようにし、既存の10分キャッシュに相乗り
  - 集計は `src/domain/stats.ts` の純粋関数（prLeadTimesHours / weeklyAverageLeadTime / issueCloseStats / formatLeadTime / formatDays）に切り出し
- テスト数とカバレッジの推移を追加
  - TODOアプリ側 CI が metrics ブランチに蓄積する `metrics/history.json`（raw.githubusercontent.com）を取得（失敗しても他の表示は継続し、履歴だけ空になる）
  - 静的スナップショットカード（SnapshotCard / domain/snapshot.ts）を廃止し、`MetricsChart` に置き換え: 最新値（テスト件数とカバレッジ4指標）は履歴の最新エントリから動的に表示し、テスト件数の棒グラフとカバレッジの折れ線グラフ（SVG、coverage が null の点は線を繋がない）を表示
  - 履歴の整形は `src/domain/metrics.ts` の純粋関数（sortMetrics / latestMetrics / latestWithCoverage / metricsChartPoints）に切り出し
- データ取得の追加に伴いキャッシュキーを v2 に更新（データ形状の変更のため）
- API 呼び出しは1回の読み込みで約27回（PR 詳細20件を含む）。未認証の上限（60回/時/IP）に対し10分キャッシュで吸収する想定
- テストは計33件（従来19件＋新規14件: リードタイム・Issue 集計・整形、metrics 履歴、取得層、App 表示）に増え、全て通過。typecheck / lint / build も成功

## 2026-12-08（連続コミット日数カードの追加）

- KPI に「連続コミット日数（ストリーク）」カードを追加し、KPI は9枚構成に
  - GitHub API（commits）から main ブランチの直近100件を取得（既存の取得処理・10分キャッシュに相乗り。API 呼び出しは1回の読み込みで約28回）
  - 集計は `src/domain/stats.ts` の純粋関数 `commitStreak` に切り出し。今日にコミットが無ければ昨日を起点にする。取得範囲の端まで連続していた場合は「N日以上」と表示する
  - データ形状の変更に伴いキャッシュキーを v3 に更新
- テストは計40件（新規7件: ストリーク集計）に増え、全て通過。typecheck / lint / build も成功

## 2026-12-12（今週のマージ数カードの追加）

- KPI に「今週のマージ数」カードを追加し、KPI は10枚構成に
  - 既存の `data.pulls`（クローズ済み PR 一覧）を流用し、新しい API 呼び出しは追加しない（キャッシュキーは v3 のまま）
  - 集計は `src/domain/stats.ts` の純粋関数 `mergedPrsThisWeek` に切り出し。月曜始まりの週にマージされた PR を数え、未マージ・無効な日時・未来のマージ日時は数えない。サブ表示に週の開始日（例：12/7週）を含める
- テストは計45件（新規4件: 今週のマージ数集計）に増え、全て通過。typecheck / lint / build も成功
