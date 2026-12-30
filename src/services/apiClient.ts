import type { APIRequest, ApiResult } from '../types';
import { buildUrl, jsonError } from '../utils';

export interface SendOptions {
  baseUrl: string;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Test cases set this to send a deliberately malformed body. */
  allowInvalidBody?: boolean;
}

const encodeBase64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)));

export async function sendRequest(req: APIRequest, opts: SendOptions): Promise<ApiResult> {
  let url: string;
  const headers = new Headers();
  try {
    url = buildUrl(req.url, req.params, opts.baseUrl);
    for (const h of req.headers) if (h.enabled && h.key.trim()) headers.set(h.key.trim(), h.value);
    if (req.auth.type === 'bearer' && req.auth.token) headers.set('Authorization', `Bearer ${req.auth.token}`);
    if (req.auth.type === 'basic' && req.auth.username) {
      headers.set('Authorization', `Basic ${encodeBase64(`${req.auth.username}:${req.auth.password ?? ''}`)}`);
    }
  } catch (e) {
    return { ok: false, kind: 'invalid-url', message: `Invalid request: ${(e as Error).message}`, timeMs: 0 };
  }

  const hasBody = req.method !== 'GET' && req.body.trim() !== '';
  if (hasBody) {
    const problem = jsonError(req.body);
    if (problem && !opts.allowInvalidBody) {
      return { ok: false, kind: 'invalid-body', message: `Request body is not valid JSON: ${problem}`, timeMs: 0 };
    }
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json; charset=UTF-8');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, opts.timeoutMs);
  const cancel = () => controller.abort();
  if (opts.signal?.aborted) controller.abort();
  opts.signal?.addEventListener('abort', cancel, { once: true });

  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  try {
    const res = await fetch(url, {
      method: req.method, headers, body: hasBody ? req.body : undefined,
      signal: controller.signal, cache: 'no-store',
    });
    const rawBody = await res.text();
    const timeMs = elapsed();
    let json: unknown;
    let isJson = false;
    try { json = JSON.parse(rawBody); isJson = true; } catch { /* not JSON: reported by assertions */ }
    const responseHeaders: Record<string, string> = {};
    res.headers.forEach((v, k) => { responseHeaders[k.toLowerCase()] = v; });
    return {
      ok: true,
      response: {
        status: res.status, statusText: res.statusText, headers: responseHeaders, rawBody, json, isJson,
        timeMs, sizeBytes: new TextEncoder().encode(rawBody).length, url,
      },
    };
  } catch (e) {
    if (timedOut) return { ok: false, kind: 'timeout', message: `Request timed out after ${opts.timeoutMs} ms`, timeMs: elapsed() };
    if (controller.signal.aborted) return { ok: false, kind: 'cancelled', message: 'Request cancelled', timeMs: elapsed() };
    return {
      ok: false, kind: 'network', timeMs: elapsed(),
      message: `Network error: ${(e as Error).message}. Check your connection, the URL, or CORS restrictions.`,
    };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', cancel);
  }
}
