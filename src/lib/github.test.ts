import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CACHE_KEY, CACHE_TTL_MS, loadDashboardData } from "./github";
import type { DashboardData } from "../domain/types";

const sampleData = {
  repo: { full_name: "kitta81/todo-app" },
  releases: [],
  pulls: [],
  runs: [],
  mergedPrTotal: 42,
  closedIssueTotal: 17,
  prDetails: [],
  closedIssues: [],
  metrics: [],
  commits: [],
} as unknown as DashboardData;

function seedCache(fetchedAt: number): void {
  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ fetchedAt, data: sampleData }),
  );
}

function okJson(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  } as Response;
}

function fetchReturningDashboard() {
  return vi.fn((url: string) => {
    if (url.includes("raw.githubusercontent.com")) {
      return Promise.resolve(
        okJson([
          {
            date: "2026-12-03T00:00:00Z",
            sha: "abc",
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
      if (url.includes("type:pr")) {
        return Promise.resolve(
          okJson({
            total_count: 1,
            items: [
              { number: 41, created_at: "2026-12-28T00:00:00Z", repository_url: "https://api.github.com/repos/kitta81/todo-app" },
            ],
          }),
        );
      }
      return Promise.resolve(
        okJson({
          total_count: 2,
          items: [
            { number: 31, created_at: "2026-12-27T00:00:00Z", repository_url: "https://api.github.com/repos/kitta81/todo-app" },
            { number: 32, created_at: "2026-12-26T00:00:00Z", repository_url: "https://api.github.com/repos/kitta81/reading-log" },
          ],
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
          total_count: 2,
          items: [
            {
              number: 9,
              html_url: "https://github.com/kitta81/todo-app/pull/9",
              repository_url: "https://api.github.com/repos/kitta81/todo-app",
              pull_request: { merged_at: "2026-12-19T00:00:00Z" },
            },
            {
              number: 3,
              html_url: "https://github.com/kitta81/reading-log/pull/3",
              repository_url:
                "https://api.github.com/repos/kitta81/reading-log",
              pull_request: { merged_at: null },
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
      return Promise.resolve(
        okJson({
          total_count: 9,
          items: [
            {
              number: 21,
              created_at: "2026-12-20T00:00:00Z",
              title: "feat: x",
              html_url: "https://github.com/kitta81/todo-app/issues/21",
              state: "open",
              repository_url: "https://api.github.com/repos/kitta81/todo-app",
              user: { login: "kitta81-muse" },
            },
            {
              number: 22,
              created_at: "2026-12-21T00:00:00Z",
              title: "feat: y",
              html_url: "https://github.com/kitta81/todo-app/issues/22",
              state: "open",
              repository_url: "https://api.github.com/repos/kitta81/todo-app",
              user: { login: "kitta81-muse" },
            },
            {
              number: 23,
              created_at: "2026-12-22T00:00:00Z",
              title: "feat: z",
              html_url: "https://github.com/kitta81/reading-log/issues/23",
              state: "open",
              repository_url:
                "https://api.github.com/repos/kitta81/reading-log",
              user: { login: "kitta81-muse" },
            },
          ],
        }),
      );
    }
    if (
      url.includes("/search/issues") &&
      url.includes("type:pr") &&
      url.includes("is:open")
    ) {
      return Promise.resolve(
        okJson({
          total_count: 5,
          items: [
            {
              number: 11,
              title: "feat: x",
              html_url: "https://github.com/kitta81/todo-app/pull/11",
              state: "open",
              created_at: "2026-12-20T00:00:00Z",
              repository_url: "https://api.github.com/repos/kitta81/todo-app",
              user: { login: "kitta81-muse" },
            },
            {
              number: 12,
              title: "feat: y",
              html_url: "https://github.com/kitta81/bug-shooter/pull/12",
              state: "open",
              created_at: "2026-12-22T00:00:00Z",
              repository_url:
                "https://api.github.com/repos/kitta81/bug-shooter",
              user: { login: "kitta81-muse" },
            },
          ],
        }),
      );
    }
    if (url.includes("/search/issues") && url.includes("type:pr")) {
      return Promise.resolve(okJson({ total_count: 42 }));
    }
    if (url.includes("/search/issues")) {
      return Promise.resolve(okJson({ total_count: 17 }));
    }
    if (url.includes("/actions/runs")) {
      return Promise.resolve(okJson({ workflow_runs: [] }));
    }
    if (url.includes("/releases")) return Promise.resolve(okJson([]));
    if (/\/pulls\/\d+/.test(url)) {
      return Promise.resolve(
        okJson({
          number: 1,
          additions: 10,
          deletions: 2,
          changed_files: 3,
          review_comments: 1,
          comments: 0,
        }),
      );
    }
    if (url.includes("/pulls")) return Promise.resolve(okJson([]));
    if (url.includes("/issues")) return Promise.resolve(okJson([]));
    if (url.includes("/search/commits")) {
      return Promise.resolve(
        okJson({
          total_count: 3,
          items: [
            { commit: { committer: { date: "2026-12-13T03:00:00Z" } } },
            { commit: { committer: { date: "2026-12-13T02:00:00Z" } } },
            { commit: { committer: { date: "2026-12-12T02:00:00Z" } } },
          ],
        }),
      );
    }
    if (url.includes("/commits")) {
      return Promise.resolve(
        okJson([
          { sha: "abc", commit: { author: { date: "2026-12-07T00:00:00Z" } } },
          { sha: "def", commit: { author: { date: "2026-12-06T00:00:00Z" } } },
        ]),
      );
    }
    return Promise.resolve(okJson({ full_name: "kitta81/todo-app" }));
  });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("loadDashboardData", () => {
  it("新鮮なキャッシュがあればネットワークを使わない", async () => {
    seedCache(Date.now());
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await loadDashboardData();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.stale).toBe(false);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it("キャッシュが古ければ取得し、結果をキャッシュに保存する", async () => {
    seedCache(Date.now() - CACHE_TTL_MS - 1);
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.stale).toBe(false);
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) as string) as {
      fetchedAt: number;
    };
    expect(Date.now() - saved.fetchedAt).toBeLessThan(5000);
  });

  it("取得に失敗したら古いキャッシュを stale=true で返す", async () => {
    seedCache(Date.now() - CACHE_TTL_MS - 1);
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 403,
          json: () => Promise.resolve({}),
        }),
      ),
    );
    const result = await loadDashboardData();
    expect(result.stale).toBe(true);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it("キャッシュが無く取得にも失敗したら例外を投げる", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network"))),
    );
    await expect(loadDashboardData()).rejects.toThrow();
  });

  it("force=true なら新鮮なキャッシュがあっても取得する", async () => {
    seedCache(Date.now());
    const fetchMock = fetchReturningDashboard();
    vi.stubGlobal("fetch", fetchMock);
    const result = await loadDashboardData(true);
    expect(fetchMock).toHaveBeenCalled();
    expect(result.stale).toBe(false);
  });

  it("取得した metrics 履歴と Issue が結果に含まれる", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.metrics).toHaveLength(1);
    expect(result.data.metrics[0].tests).toBe(196);
    expect(result.data.closedIssues).toEqual([]);
    expect(result.data.prDetails).toEqual([]);
    expect(result.data.commits).toHaveLength(2);
    expect(result.data.commits[0].commit.author?.date).toBe(
      "2026-12-07T00:00:00Z",
    );
  });

  it("直近のマージ済み PR の詳細を取得する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("/pulls?")) {
          return Promise.resolve(
            okJson([
              {
                id: 1,
                number: 7,
                title: "feat: x",
                html_url: "https://example.com/pr/7",
                state: "closed",
                created_at: "2026-12-01T00:00:00Z",
                closed_at: "2026-12-01T02:00:00Z",
                merged_at: "2026-12-01T02:00:00Z",
                user: { login: "kitta81" },
              },
            ]),
          );
        }
        if (/\/pulls\/\d+/.test(url)) {
          return Promise.resolve(
            okJson({
              number: 7,
              additions: 120,
              deletions: 30,
              changed_files: 5,
              review_comments: 4,
              comments: 1,
            }),
          );
        }
        return base(url);
      }),
    );
    const result = await loadDashboardData();
    expect(result.data.prDetails).toHaveLength(1);
    expect(result.data.prDetails[0].additions).toBe(120);
    expect(result.data.prDetails[0].review_comments).toBe(4);
  });

  it("Dependabot のオープン PR を search API から取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.dependabotOpenPrs).toHaveLength(2);
    expect(result.data.dependabotOpenPrs?.[0].repo).toBe("firefly-lights");
    expect(result.data.dependabotOpenPrs?.[0].user?.login).toBe(
      "dependabot[bot]",
    );
  });

  it("Dependabot 検索の失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("dependabot")
          ? Promise.resolve({
              ok: false,
              status: 403,
              json: () => Promise.resolve({}),
            })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.dependabotOpenPrs).toBeUndefined();
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it("オープン PR 総数を search API から取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.openPrTotal).toBe(5);
    // ランキング用にリポジトリ別の内訳も同じ取得で得る
    expect(result.data.openPrsByRepo).toEqual([
      { repo: "todo-app", state: "open", created_at: "2026-12-20T00:00:00Z" },
      { repo: "bug-shooter", state: "open", created_at: "2026-12-22T00:00:00Z" },
    ]);
  });

  it("オープン PR 総数の取得失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("type:pr") &&
        url.includes("is:open") &&
        !url.includes("dependabot")
          ? Promise.resolve({
              ok: false,
              status: 403,
              json: () => Promise.resolve({}),
            })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.openPrTotal).toBeUndefined();
    expect(result.data.openPrsByRepo).toBeUndefined();
    // Dependabot 取得は巻き込まれていない
    expect(result.data.dependabotOpenPrs).toHaveLength(2);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it("オープン Issue 総数を search API から取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.openIssueTotal).toBe(9);
    // ランキング用にリポジトリ別の内訳も同じ取得で得る
    expect(result.data.openIssuesByRepo).toEqual([
      { repo: "todo-app", state: "open", created_at: "2026-12-20T00:00:00Z" },
      { repo: "todo-app", state: "open", created_at: "2026-12-21T00:00:00Z" },
      { repo: "reading-log", state: "open", created_at: "2026-12-22T00:00:00Z" },
    ]);
  });

  it("オープン Issue 総数の取得失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("type:issue") && url.includes("is:open")
          ? Promise.resolve({
              ok: false,
              status: 403,
              json: () => Promise.resolve({}),
            })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.openIssueTotal).toBeUndefined();
    expect(result.data.openIssuesByRepo).toBeUndefined();
    // オープン PR 総数の取得は巻き込まれていない
    expect(result.data.openPrTotal).toBe(5);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it("metrics 履歴の取得に失敗しても全体は成功する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("raw.githubusercontent.com")
          ? Promise.resolve({
              ok: false,
              status: 404,
              json: () => Promise.resolve({}),
            })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.metrics).toEqual([]);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it("直近コミットの日時を search API から取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.recentCommitDates).toEqual([
      "2026-12-13T03:00:00Z",
      "2026-12-13T02:00:00Z",
      "2026-12-12T02:00:00Z",
    ]);
  });

  it("直近コミットが100件を超えたら次のページも取得する", async () => {
    const base = fetchReturningDashboard();
    const pageItems = (count: number) =>
      Array.from({ length: count }, () => ({
        commit: { committer: { date: "2026-12-13T03:00:00Z" } },
      }));
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("/search/commits")) {
          const page = Number(new URL(url).searchParams.get("page"));
          return Promise.resolve(
            okJson({
              total_count: 150,
              items: pageItems(page === 1 ? 100 : 50),
            }),
          );
        }
        return base(url);
      }),
    );
    const result = await loadDashboardData();
    expect(result.data.recentCommitDates).toHaveLength(150);
  });

  it("直近コミット検索の失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("/search/commits")
          ? Promise.resolve({
              ok: false,
              status: 403,
              json: () => Promise.resolve({}),
            })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.recentCommitDates).toBeUndefined();
    expect(result.data.mergedPrTotal).toBe(42);
  });
  it("マージ済み PR を search API から取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.mergedPrsByRepo).toEqual([
      {
        number: 9,
        html_url: "https://github.com/kitta81/todo-app/pull/9",
        repo: "todo-app",
        merged_at: "2026-12-19T00:00:00Z",
      },
      {
        number: 3,
        html_url: "https://github.com/kitta81/reading-log/pull/3",
        repo: "reading-log",
        merged_at: null,
      },
    ]);
  });

  it("マージ済み PR 検索の失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("sort=updated")
          ? Promise.resolve({
              ok: false,
              status: 403,
              json: () => Promise.resolve({}),
            })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.mergedPrsByRepo).toBeUndefined();
    expect(result.data.mergedPrTotal).toBe(42);
  });
});

describe("直近の新規Issue作成日時", () => {
  it("search API から作成日時一覧を取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.recentIssueCreatedDates).toEqual([
      "2026-12-27T00:00:00Z",
      "2026-12-26T00:00:00Z",
    ]);
  });
  it("取得失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("created:")
          ? Promise.resolve({ ok: false, status: 403, json: () => Promise.resolve({}) })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.recentIssueCreatedDates).toBeUndefined();
    expect(result.data.mergedPrTotal).toBe(42);
  });
});

describe("直近の新規PR作成日時", () => {
  it("search API から作成日時一覧を取得する", async () => {
    vi.stubGlobal("fetch", fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.data.recentPrCreatedDates).toEqual(["2026-12-28T00:00:00Z"]);
    // Issue 側の取得は巻き込まれていない
    expect(result.data.recentIssueCreatedDates).toHaveLength(2);
  });
  it("取得失敗時は undefined になり、全体の表示は継続する", async () => {
    const base = fetchReturningDashboard();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url.includes("type:pr") && url.includes("created:")
          ? Promise.resolve({ ok: false, status: 403, json: () => Promise.resolve({}) })
          : base(url),
      ),
    );
    const result = await loadDashboardData();
    expect(result.data.recentPrCreatedDates).toBeUndefined();
    expect(result.data.recentIssueCreatedDates).toHaveLength(2);
    expect(result.data.mergedPrTotal).toBe(42);
  });
});
