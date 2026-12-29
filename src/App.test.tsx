import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import App from "./App";
import { TARGET_REPOS } from "./lib/github";

function okJson(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  } as Response;
}

function stubFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("raw.githubusercontent.com")) {
        return Promise.resolve(
          okJson([
            {
              date: "2026-12-03T13:11:57Z",
              sha: "aaa",
              tests: 186,
              coverage: {
                statements: 94.6,
                branches: 91.5,
                functions: 96,
                lines: 97.3,
              },
              source: "release",
            },
            {
              date: "2026-12-03T23:26:30Z",
              sha: "bbb",
              tests: 196,
              coverage: {
                statements: 94.6,
                branches: 91.5,
                functions: 96,
                lines: 97.3,
              },
              source: "ci",
            },
          ]),
        );
      }
      if (url.includes("/search/issues") && url.includes("created:")) {
        const day = 86_400_000;
        const item = (number: number, agoMs: number) => ({
          number,
          title: "feat: x",
          html_url: `https://github.com/kitta81/todo-app/issues/${number}`,
          state: "open",
          created_at: new Date(Date.now() - agoMs).toISOString(),
          repository_url: "https://api.github.com/repos/kitta81/todo-app",
          user: { login: "kitta81-muse" },
        });
        return Promise.resolve(
          okJson({
            total_count: 3,
            items: [item(401, day), item(402, 2 * day), item(403, 10 * day)],
          }),
        );
      }
      if (url.includes("/search/issues") && url.includes("dependabot")) {
        return Promise.resolve(
          okJson({
            total_count: 2,
            items: [
              {
                number: 5,
                title: "build(deps): bump minor-and-patch",
                html_url: "https://github.com/kitta81/firefly-lights/pull/5",
                state: "open",
                repository_url:
                  "https://api.github.com/repos/kitta81/firefly-lights",
                user: { login: "dependabot[bot]" },
              },
              {
                number: 1,
                title: "build(deps-dev): bump vite",
                html_url: "https://github.com/kitta81/firefly-lights/pull/1",
                state: "open",
                repository_url:
                  "https://api.github.com/repos/kitta81/firefly-lights",
                user: { login: "dependabot[bot]" },
              },
            ],
          }),
        );
      }
      if (url.includes("/search/issues") && url.includes("sort=updated")) {
        return Promise.resolve(
          okJson({
            total_count: 1,
            items: [
              {
                number: 126,
                html_url: "https://github.com/kitta81/todo-app/pull/126",
                repository_url: "https://api.github.com/repos/kitta81/todo-app",
                pull_request: { merged_at: "2026-12-03T01:00:00Z" },
              },
            ],
          }),
        );
      }
      if (
        url.includes("/search/issues") &&
        url.includes("type:issue") &&
        url.includes("is:open")
      ) {
        const openIssueItem = (repo: string, number: number) => ({
          number,
          title: "feat: x",
          html_url: `https://github.com/kitta81/${repo}/issues/${number}`,
          state: "open",
          // 平均経過日数カード用に全件72時間前（3日）作成にする
          created_at: new Date(Date.now() - 72 * 3_600_000).toISOString(),
          repository_url: `https://api.github.com/repos/kitta81/${repo}`,
          user: { login: "kitta81-muse" },
        });
        return Promise.resolve(
          okJson({
            total_count: 11,
            items: [
              openIssueItem("reading-log", 301),
              openIssueItem("reading-log", 302),
              openIssueItem("todo-app", 303),
            ],
          }),
        );
      }
      if (
        url.includes("/search/issues") &&
        url.includes("type:pr") &&
        url.includes("is:open")
      ) {
        const openItem = (repo: string, number: number) => ({
          number,
          title: "feat: x",
          html_url: `https://github.com/kitta81/${repo}/pull/${number}`,
          state: "open",
          // 平均経過日数カード用に全件36時間前（1.5日）作成にする
          created_at: new Date(Date.now() - 36 * 3_600_000).toISOString(),
          repository_url: `https://api.github.com/repos/kitta81/${repo}`,
          user: { login: "kitta81-muse" },
        });
        return Promise.resolve(
          okJson({
            total_count: 7,
            items: [
              openItem("todo-app", 201),
              openItem("todo-app", 202),
              openItem("todo-app", 203),
              openItem("firefly-lights", 204),
              openItem("firefly-lights", 205),
              openItem("bug-shooter", 206),
              openItem("reading-log", 207),
            ],
          }),
        );
      }
      if (url.includes("/search/issues") && url.includes("type:pr")) {
        return Promise.resolve(okJson({ total_count: 130 }));
      }
      if (url.includes("/search/issues")) {
        return Promise.resolve(okJson({ total_count: 110 }));
      }
      if (url.includes("/actions/runs")) {
        return Promise.resolve(
          okJson({
            workflow_runs: [
              {
                id: 1,
                name: "CI",
                status: "completed",
                conclusion: "success",
                created_at: "2026-12-03T00:00:00Z",
                updated_at: "2026-12-03T00:01:15Z",
                html_url: "https://example.com/run/1",
                head_branch: "main",
              },
            ],
          }),
        );
      }
      if (url.includes("/releases")) {
        return Promise.resolve(
          okJson([
            {
              id: 1,
              tag_name: "todo-app-v0.6.0",
              name: "todo-app 0.6.0",
              html_url: "https://example.com/release/1",
              body: "## 変更内容\nバックエンド導入",
              draft: false,
              prerelease: false,
              published_at: "2026-12-03T13:00:00Z",
              created_at: "2026-12-03T13:00:00Z",
            },
          ]),
        );
      }
      if (/\/pulls\/\d+/.test(url)) {
        return Promise.resolve(
          okJson({
            number: 126,
            additions: 320,
            deletions: 45,
            changed_files: 8,
            review_comments: 3,
            comments: 1,
          }),
        );
      }
      if (url.includes("/pulls")) {
        return Promise.resolve(
          okJson([
            {
              id: 1,
              number: 126,
              title: "feat: ログイン時のクラウド同期",
              html_url: "https://example.com/pr/126",
              state: "closed",
              created_at: "2026-12-03T00:00:00Z",
              closed_at: "2026-12-03T01:00:00Z",
              merged_at: "2026-12-03T01:00:00Z",
              user: { login: "kitta81" },
            },
          ]),
        );
      }
      if (url.includes("/issues")) {
        return Promise.resolve(
          okJson([
            {
              id: 1,
              number: 63,
              title: "バックエンド導入",
              html_url: "https://example.com/issue/63",
              state: "closed",
              created_at: "2026-12-01T00:00:00Z",
              closed_at: "2026-12-03T00:00:00Z",
            },
          ]),
        );
      }
      if (url.includes("/search/commits")) {
        const todayNoon = new Date();
        todayNoon.setHours(12, 0, 0, 0);
        return Promise.resolve(
          okJson({
            total_count: 2,
            items: [
              { commit: { committer: { date: todayNoon.toISOString() } } },
              { commit: { committer: { date: todayNoon.toISOString() } } },
            ],
          }),
        );
      }
      if (url.includes("/commits")) {
        // 今日と昨日の正午のコミット（ストリーク2日分）
        const todayNoon = new Date();
        todayNoon.setHours(12, 0, 0, 0);
        const yesterdayNoon = new Date(todayNoon);
        yesterdayNoon.setDate(yesterdayNoon.getDate() - 1);
        return Promise.resolve(
          okJson([
            {
              sha: "aaa",
              commit: { author: { date: todayNoon.toISOString() } },
            },
            {
              sha: "bbb",
              commit: { author: { date: yesterdayNoon.toISOString() } },
            },
          ]),
        );
      }
      return Promise.resolve(
        okJson({
          full_name: "kitta81/todo-app",
          html_url: "https://github.com/kitta81/todo-app",
          description: null,
          stargazers_count: 0,
          forks_count: 0,
          open_issues_count: 3,
          default_branch: "main",
          pushed_at: "2026-12-03T00:00:00Z",
        }),
      );
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("取得したデータで KPI と一覧を表示する", async () => {
    render(
      <MantineProvider>
        <App />
      </MantineProvider>,
    );
    expect(await screen.findByText("todo-app-v0.6.0")).toBeInTheDocument();
    expect(screen.getByText("130")).toBeInTheDocument();
    expect(screen.getByText("110")).toBeInTheDocument();
    expect(screen.getByText("100.0%")).toBeInTheDocument();
    expect(screen.getByText(/ログイン時のクラウド同期/)).toBeInTheDocument();
    // metrics 履歴の最新エントリ（196件）が動的に表示される
    expect(screen.getByText("196 件")).toBeInTheDocument();
    // PR 詳細（変更行数・レビューコメント数）が一覧に併記される
    expect(screen.getByText(/レビューコメント 3 件/)).toBeInTheDocument();
    // リードタイム KPI（作成→マージ 1時間）と Issue 平均クローズ日数（2日）
    expect(screen.getByText("PR 平均リードタイム")).toBeInTheDocument();
    expect(screen.getByText("Issue 平均クローズ日数")).toBeInTheDocument();
    // ストリーク KPI（今日・昨日のコミットで2日）
    expect(screen.getByText("連続コミット日数")).toBeInTheDocument();
    // 今週のマージ数 KPI（モックのマージ日は先週のため 0 件）
    expect(screen.getByText("今週のマージ数").parentElement).toHaveTextContent("0件");
    // 直近7日間のマージ数 KPI（モックのマージ日は範囲外のため 0 件）
    expect(screen.getByText("直近7日間のマージ数").parentElement).toHaveTextContent("0件");
    // 直近7日間の新規Issue数 KPI（モックは1日前・2日前・10日前で2件）
    expect(screen.getByText("直近7日間の新規Issue数").parentElement).toHaveTextContent("2件");
    // 直近7日間の新規PR数 KPI（created: のモックは Issue と共通で2件）
    expect(screen.getByText("直近7日間の新規PR数").parentElement).toHaveTextContent("2件");
    // リポジトリあたり平均オープンPR数 KPI（総数7件 ÷ 7リポジトリ = 1.0件）
    expect(screen.getByText("リポジトリあたり平均オープンPR数").parentElement).toHaveTextContent("1.0件");
    // オープンIssue平均経過日数 KPI（モックは全3件が72時間前作成で平均3日）
    expect(screen.getByText("オープンIssue平均経過日数").parentElement).toHaveTextContent("3日");
    expect(screen.getByText(/オープン中 Issue 3 件の作成からの平均/)).toBeInTheDocument();
    // Dependabot 未処理 PR KPI（モックは firefly-lights の 2 件）
    expect(screen.getByText("Dependabot 未処理 PR").parentElement).toHaveTextContent("2件");
    expect(screen.getByText("firefly-lights 2件")).toBeInTheDocument();
    // オープン PR 総数 KPI（モックの search API total_count は 7）
    // 他カードと値が重なっても壊れないよう、カード要素の中で確認する
    expect(screen.getByText("オープン PR 総数").parentElement).toHaveTextContent("7件");
    // Dependabot以外のオープンPR数 KPI（総数7件 − Dependabot 2件 = 5件）
    expect(screen.getByText("Dependabot以外のオープンPR数").parentElement).toHaveTextContent("5件");
    // オープン Issue 総数 KPI（モックの search API total_count は 11）
    expect(screen.getByText("オープン Issue 総数")).toBeInTheDocument();
    expect(screen.getByText("11件")).toBeInTheDocument();
    // Dependabot PRがあるリポジトリ数 KPI（モックは firefly-lights のみで1件）
    expect(screen.getByText("Dependabot PRがあるリポジトリ数").parentElement).toHaveTextContent("1件");
    // オープンPRがあるリポジトリ数 KPI（モックは todo-app / firefly-lights / bug-shooter / reading-log の4件）
    expect(screen.getByText("オープンPRがあるリポジトリ数").parentElement).toHaveTextContent("4件");
    // オープンPR平均経過日数 KPI（モックは全7件が36時間前作成で平均1.5日）
    expect(screen.getByText("オープンPR平均経過日数").parentElement).toHaveTextContent("1.5日");
    expect(screen.getByText(/オープン中 PR 7 件の作成からの平均/)).toBeInTheDocument();
    // リポジトリ総数 KPI（集計対象リポジトリ数。値の偶然の一致に依存しない）
    expect(screen.getByText("リポジトリ総数").parentElement).toHaveTextContent(
      `${TARGET_REPOS.length}件`,
    );
    // 「2日」は Issue 平均クローズ日数カードと重なるため件数で確認する
    expect(screen.getAllByText("2日")).toHaveLength(2);
    // リポジトリ別の直近マージ日（対象7件、該当なしは「—」）
    expect(screen.getByText("リポジトリ別の直近マージ日")).toBeInTheDocument();
    expect(screen.getByText("todo-app")).toBeInTheDocument();
    expect(screen.getByText("muse-showcase")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(6);
    // リポジトリ別オープンPR数ランキング（todo-app 3件が1位、0件も表示）
    expect(screen.getByText("リポジトリ別オープンPR数ランキング")).toBeInTheDocument();
    // 合計ランキングでも todo-app が1位になるため件数で確認する
    expect(screen.getAllByText("1位 todo-app")).toHaveLength(2);
    expect(screen.getByText("3件")).toBeInTheDocument();
    expect(screen.getAllByText("5位 muse-showcase")).toHaveLength(2);
    // リポジトリ別オープンIssue数ランキング（reading-log 2件が1位、0件も表示）
    expect(screen.getByText("リポジトリ別オープンIssue数ランキング")).toBeInTheDocument();
    expect(screen.getByText("1位 reading-log").parentElement).toHaveTextContent("2件");
    // リポジトリ別オープンPR・Issue合計ランキング（todo-app は PR3+Issue1=4件で1位）
    expect(screen.getByText("リポジトリ別オープンPR・Issue合計ランキング")).toBeInTheDocument();
    expect(screen.getByText("4件（PR 3件・Issue 1件）")).toBeInTheDocument();
    expect(screen.getByText("3件（PR 1件・Issue 2件）")).toBeInTheDocument();
    // 直近7日間のコミット数グラフ
    expect(screen.getByText("直近7日間のコミット数")).toBeInTheDocument();
  });
});
