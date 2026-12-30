import { describe, expect, it, vi } from 'vitest';
import { seedTestCases } from '../../src/data/seed';
import { sendRequest } from '../../src/services/apiClient';
import { executeTestCase } from '../../src/services/testRunner';
import { buildUrl, emptyRequest } from '../../src/utils';

const opts = { baseUrl: 'https://api.test', timeoutMs: 1000 };
const hang = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_, reject) => {
  const fail = () => reject(new DOMException('aborted', 'AbortError'));
  if (init.signal!.aborted) fail(); else init.signal!.addEventListener('abort', fail);
}));

describe('URL and request validation', () => {
  it('resolves relative paths and appends params', () => {
    expect(buildUrl('/posts', [{ key: 'userId', value: '1', enabled: true }], 'https://api.test/')).toBe('https://api.test/posts?userId=1');
  });
  it.each(['', 'ftp://x', 'http://', 'posts', 'https://a b.com'])('rejects %j', (u) => {
    expect(() => buildUrl(u, [], 'https://api.test')).toThrow();
  });
  it('blocks an invalid JSON body before sending', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    const r = await sendRequest({ ...emptyRequest('POST'), body: '{' }, opts);
    expect(r).toMatchObject({ ok: false, kind: 'invalid-body' });
    expect(f).not.toHaveBeenCalled();
  });
});

describe('failure classification', () => {
  const tc = seedTestCases()[2];
  it('records a network failure as Blocked, not Fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const e = await executeTestCase(tc, opts);
    expect(e).toMatchObject({ status: 'Blocked', statusCode: null, assertions: [] });
  });
  it('times out', async () => {
    vi.stubGlobal('fetch', hang);
    expect(await sendRequest(emptyRequest(), { ...opts, timeoutMs: 10 })).toMatchObject({ ok: false, kind: 'timeout' });
  });
  it('returns no result for a cancelled run', async () => {
    vi.stubGlobal('fetch', hang);
    const c = new AbortController(); c.abort();
    expect(await executeTestCase(tc, { ...opts, signal: c.signal })).toBeNull();
  });
  it('fails on a wrong status and never passes with zero assertions', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response('{}', { status: 500 })));
    expect((await executeTestCase(tc, opts))!.status).toBe('Fail');
    expect((await executeTestCase({ ...tc, assertions: [] }, opts))!.status).toBe('Blocked');
  });
});
