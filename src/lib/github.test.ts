import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHE_KEY, CACHE_TTL_MS, loadDashboardData } from './github';
import type { DashboardData } from '../domain/types';

const sampleData = {
  repo: { full_name: 'kitta81/todo-app' },
  releases: [],
  pulls: [],
  runs: [],
  mergedPrTotal: 42,
  closedIssueTotal: 17,
} as unknown as DashboardData;

function seedCache(fetchedAt: number): void {
  localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt, data: sampleData }));
}

function okJson(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  } as Response;
}

function fetchReturningDashboard(): ReturnType<typeof vi.fn> {
  return vi.fn((url: string) => {
    if (url.includes('/search/issues') && url.includes('type:pr')) {
      return Promise.resolve(okJson({ total_count: 42 }));
    }
    if (url.includes('/search/issues')) {
      return Promise.resolve(okJson({ total_count: 17 }));
    }
    if (url.includes('/actions/runs')) {
      return Promise.resolve(okJson({ workflow_runs: [] }));
    }
    if (url.includes('/releases')) return Promise.resolve(okJson([]));
    if (url.includes('/pulls')) return Promise.resolve(okJson([]));
    return Promise.resolve(okJson({ full_name: 'kitta81/todo-app' }));
  });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loadDashboardData', () => {
  it('新鮮なキャッシュがあればネットワークを使わない', async () => {
    seedCache(Date.now());
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const result = await loadDashboardData();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.stale).toBe(false);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it('キャッシュが古ければ取得し、結果をキャッシュに保存する', async () => {
    seedCache(Date.now() - CACHE_TTL_MS - 1);
    vi.stubGlobal('fetch', fetchReturningDashboard());
    const result = await loadDashboardData();
    expect(result.stale).toBe(false);
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) as string) as {
      fetchedAt: number;
    };
    expect(Date.now() - saved.fetchedAt).toBeLessThan(5000);
  });

  it('取得に失敗したら古いキャッシュを stale=true で返す', async () => {
    seedCache(Date.now() - CACHE_TTL_MS - 1);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, status: 403, json: () => Promise.resolve({}) })),
    );
    const result = await loadDashboardData();
    expect(result.stale).toBe(true);
    expect(result.data.mergedPrTotal).toBe(42);
  });

  it('キャッシュが無く取得にも失敗したら例外を投げる', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network'))));
    await expect(loadDashboardData()).rejects.toThrow();
  });

  it('force=true なら新鮮なキャッシュがあっても取得する', async () => {
    seedCache(Date.now());
    const fetchMock = fetchReturningDashboard();
    vi.stubGlobal('fetch', fetchMock);
    const result = await loadDashboardData(true);
    expect(fetchMock).toHaveBeenCalled();
    expect(result.stale).toBe(false);
  });
});
