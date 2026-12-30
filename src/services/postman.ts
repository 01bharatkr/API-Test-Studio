import { folderFor } from '../data/seed';
import { METHODS, type APIRequest, type Collection, type HttpMethod, type KeyValue, type SavedRequest } from '../types';
import { buildUrl, stripSecrets, uid } from '../utils';

const SCHEMA = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (typeof x === 'object' && x !== null ? (x as Obj) : {});
const str = (x: unknown) => (typeof x === 'string' ? x : '');

const kv = (list: unknown): KeyValue[] =>
  Array.isArray(list)
    ? list.map(obj).filter((p) => str(p.key)).map((p) => ({ key: str(p.key), value: str(p.value), enabled: !p.disabled }))
    : [];

export function exportCollection(c: Collection): string {
  const folders = [...new Set(c.requests.map((r) => r.folder))];
  return JSON.stringify({
    info: { name: c.name, schema: SCHEMA },
    variable: [{ key: 'baseUrl', value: 'https://jsonplaceholder.typicode.com' }],
    item: folders.map((folder) => ({
      name: folder,
      item: c.requests.filter((r) => r.folder === folder).map((s) => {
        const r = stripSecrets(s.request);
        const [path, query = ''] = r.url.split('?');
        const all: KeyValue[] = [...[...new URLSearchParams(query)].map(([key, value]) => ({ key, value, enabled: true })), ...r.params];
        const qs = new URLSearchParams(all.filter((p) => p.enabled).map((p) => [p.key, p.value])).toString();
        const full = (path.startsWith('/') ? `{{baseUrl}}${path}` : path) + (qs ? `?${qs}` : '');
        return {
          name: s.name,
          request: {
            method: r.method,
            header: r.headers.map((h) => ({ key: h.key, value: h.value, disabled: !h.enabled })),
            url: { raw: full, query: all.map((p) => ({ key: p.key, value: p.value, disabled: !p.enabled })) },
            ...(r.body ? { body: { mode: 'raw', raw: r.body, options: { raw: { language: 'json' } } } } : {}),
          },
        };
      }),
    })),
  }, null, 2);
}

export function importCollection(text: string): { collection: Collection; skipped: string[] } {
  let root: Obj;
  try { root = obj(JSON.parse(text)); } catch { throw new Error('File is not valid JSON'); }
  const info = obj(root.info);
  if (!str(info.schema).includes('v2.1') || !Array.isArray(root.item)) {
    throw new Error('Only Postman Collection v2.1 files are supported');
  }
  const requests: SavedRequest[] = [];
  const skipped: string[] = [];
  const walk = (items: unknown[], folder: string, depth: number) => {
    for (const raw of items) {
      const item = obj(raw);
      const name = str(item.name) || 'Untitled request';
      if (Array.isArray(item.item)) {
        if (depth < 10) walk(item.item, name, depth + 1); else skipped.push(`${name}: folders nested too deeply`);
        continue;
      }
      const req = obj(item.request);
      const method = str(req.method).toUpperCase() as HttpMethod;
      const urlObj = obj(req.url);
      let url = typeof req.url === 'string' ? req.url : str(urlObj.raw);
      url = url.replace(/^\{\{baseUrl\}\}/i, '');
      if (!METHODS.includes(method)) { skipped.push(`${name}: unsupported method`); continue; }
      try {
        if (url.includes('{{')) throw new Error('unresolved variable');
        buildUrl(url, [], 'https://example.com');
      } catch (e) { skipped.push(`${name}: ${(e as Error).message}`); continue; }
      const params = kv(urlObj.query);
      if (params.length) url = url.split('?')[0];
      const request: APIRequest = {
        method, url, params, headers: kv(req.header), body: str(obj(req.body).raw), auth: { type: 'none' },
      };
      requests.push({ id: uid('REQ'), name, folder: folder || folderFor(method), request: stripSecrets(request) });
    }
  };
  walk(root.item, '', 0);
  if (!requests.length) throw new Error(`No valid requests found. ${skipped.join('; ')}`);
  return { collection: { id: uid('COL'), name: str(info.name) || 'Imported collection', requests }, skipped };
}
