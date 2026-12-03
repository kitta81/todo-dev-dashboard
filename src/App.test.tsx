import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import App from './App';

function okJson(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  } as Response;
}

function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url.includes('/search/issues') && url.includes('type:pr')) {
        return Promise.resolve(okJson({ total_count: 130 }));
      }
      if (url.includes('/search/issues')) {
        return Promise.resolve(okJson({ total_count: 110 }));
      }
      if (url.includes('/actions/runs')) {
        return Promise.resolve(
          okJson({
            workflow_runs: [
              {
                id: 1,
                name: 'CI',
                status: 'completed',
                conclusion: 'success',
                created_at: '2026-12-03T00:00:00Z',
                updated_at: '2026-12-03T00:01:15Z',
                html_url: 'https://example.com/run/1',
                head_branch: 'main',
              },
            ],
          }),
        );
      }
      if (url.includes('/releases')) {
        return Promise.resolve(
          okJson([
            {
              id: 1,
              tag_name: 'todo-app-v0.6.0',
              name: 'todo-app 0.6.0',
              html_url: 'https://example.com/release/1',
              body: '## 変更内容\nバックエンド導入',
              draft: false,
              prerelease: false,
              published_at: '2026-12-03T13:00:00Z',
              created_at: '2026-12-03T13:00:00Z',
            },
          ]),
        );
      }
      if (url.includes('/pulls')) {
        return Promise.resolve(
          okJson([
            {
              id: 1,
              number: 126,
              title: 'feat: ログイン時のクラウド同期',
              html_url: 'https://example.com/pr/126',
              state: 'closed',
              created_at: '2026-12-03T00:00:00Z',
              closed_at: '2026-12-03T01:00:00Z',
              merged_at: '2026-12-03T01:00:00Z',
              user: { login: 'kitta81' },
            },
          ]),
        );
      }
      return Promise.resolve(
        okJson({
          full_name: 'kitta81/todo-app',
          html_url: 'https://github.com/kitta81/todo-app',
          description: null,
          stargazers_count: 0,
          forks_count: 0,
          open_issues_count: 3,
          default_branch: 'main',
          pushed_at: '2026-12-03T00:00:00Z',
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

describe('App', () => {
  it('取得したデータで KPI と一覧を表示する', async () => {
    render(
      <MantineProvider>
        <App />
      </MantineProvider>,
    );
    expect(await screen.findByText('todo-app-v0.6.0')).toBeInTheDocument();
    expect(screen.getByText('130')).toBeInTheDocument();
    expect(screen.getByText('110')).toBeInTheDocument();
    expect(screen.getByText('100.0%')).toBeInTheDocument();
    expect(screen.getByText(/ログイン時のクラウド同期/)).toBeInTheDocument();
    expect(screen.getByText('186 件')).toBeInTheDocument();
  });
});
