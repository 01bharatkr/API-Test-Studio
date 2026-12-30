import type { APIRequest, HttpMethod, KeyValue } from '../types';

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase();

/** Next sequential ID such as BUG-004, based on the highest existing number. */
export function nextId(prefix: string, ids: string[]): string {
  const max = ids.reduce((m, id) => {
    const n = id.startsWith(`${prefix}-`) ? Number(id.slice(prefix.length + 1)) : NaN;
    return Number.isInteger(n) ? Math.max(m, n) : m;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

export const emptyRequest = (method: HttpMethod = 'GET', url = '/posts'): APIRequest => ({
  method, url, params: [], headers: [], body: '', auth: { type: 'none' },
});

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);
export const formatDate = (iso: string) => new Date(iso).toLocaleString();
export const localDay = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const prettyJson = (raw: string) => {
  try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; }
};

export function jsonError(text: string): string | null {
  if (!text.trim()) return null;
  try { JSON.parse(text); return null; } catch (e) { return (e as Error).message; }
}

/** Resolves relative paths against the base URL and appends enabled query params. */
export function buildUrl(url: string, params: KeyValue[], baseUrl: string): string {
  let raw = url.trim().replace('{{baseUrl}}', baseUrl.replace(/\/+$/, ''));
  if (!raw) throw new Error('URL is required');
  if (/\s/.test(raw)) throw new Error('URL must not contain spaces');
  if (raw.startsWith('/')) raw = baseUrl.replace(/\/+$/, '') + raw;
  if (!/^https?:\/\/[^/]/i.test(raw)) throw new Error('URL must start with http://, https:// or /');
  const parsed = new URL(raw);
  for (const p of params) if (p.enabled && p.key) parsed.searchParams.append(p.key, p.value);
  return parsed.toString();
}

/** Credentials are used for sending only and never persisted or exported. */
export const stripSecrets = (r: APIRequest): APIRequest => ({
  ...r,
  auth: { type: r.auth.type },
  headers: r.headers.map((h) =>
    /^(authorization|cookie|x-api-key)$/i.test(h.key) ? { ...h, value: '' } : h),
});

export function download(filename: string, content: BlobPart, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
