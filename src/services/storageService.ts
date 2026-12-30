import { DEFAULT_SETTINGS, seedCollections, seedTestCases } from '../data/seed';
import { BUG_PRIORITIES, BUG_STATUSES, CATEGORIES, METHODS, SEVERITIES, type AppData, type Settings } from '../types';
import { isAssertionSpec } from './assertions';

export const STORAGE_KEY = 'api-test-studio:v1';

export const defaultData = (): AppData => ({
  testCases: seedTestCases(), executions: [], bugs: [], collections: seedCollections(),
  requestLog: [], settings: { ...DEFAULT_SETTINGS },
});

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const strings = (o: Obj, keys: string[]) => keys.every((k) => typeof o[k] === 'string');
const numbers = (o: Obj, keys: string[]) => keys.every((k) => typeof o[k] === 'number');
const oneOf = (list: readonly string[], v: unknown) => list.includes(v as string);
const isKvList = (x: unknown) => Array.isArray(x) && x.every((p) => isObj(p) && strings(p, ['key', 'value']) && typeof p.enabled === 'boolean');

export const isRequest = (r: unknown) =>
  isObj(r) && oneOf(METHODS, r.method) && strings(r, ['url', 'body']) && isKvList(r.params) && isKvList(r.headers) &&
  isObj(r.auth) && oneOf(['none', 'bearer', 'basic'], r.auth.type);

const isTestCase = (t: unknown) =>
  isObj(t) && strings(t, ['id', 'module', 'scenario', 'preconditions', 'steps', 'testData', 'expectedResult', 'actualResult']) &&
  oneOf(CATEGORIES, t.category) && oneOf(['High', 'Medium', 'Low'], t.priority) && oneOf(['Pass', 'Fail', 'Blocked', 'Not Run'], t.status) &&
  isRequest(t.request) && Array.isArray(t.assertions) && t.assertions.every(isAssertionSpec);

const isExecution = (e: unknown) =>
  isObj(e) && strings(e, ['id', 'testCaseId', 'scenario', 'endpoint', 'executedAt', 'expectedResult', 'actualResult', 'requestBody', 'responseBody']) &&
  oneOf(METHODS, e.method) && oneOf(['Pass', 'Fail', 'Blocked'], e.status) && numbers(e, ['timeMs', 'sizeBytes']) &&
  (e.statusCode === null || typeof e.statusCode === 'number') && isObj(e.responseHeaders) &&
  Array.isArray(e.assertions) && e.assertions.every((a) => isObj(a) && strings(a, ['name', 'expected', 'actual']) && oneOf(['PASS', 'FAIL'], a.result));

const isBug = (b: unknown) =>
  isObj(b) && strings(b, ['id', 'title', 'module', 'environment', 'preconditions', 'steps', 'expectedResult', 'actualResult', 'reportedAt', 'evidence', 'testCaseId']) &&
  oneOf(SEVERITIES, b.severity) && oneOf(BUG_PRIORITIES, b.priority) && oneOf(BUG_STATUSES, b.status) &&
  (b.screenshot === undefined || (typeof b.screenshot === 'string' && b.screenshot.startsWith('data:image/')));

const isCollection = (c: unknown) =>
  isObj(c) && strings(c, ['id', 'name']) && Array.isArray(c.requests) &&
  c.requests.every((r) => isObj(r) && strings(r, ['id', 'name', 'folder']) && isRequest(r.request));

const isLog = (l: unknown) =>
  isObj(l) && strings(l, ['id', 'url', 'at']) && oneOf(METHODS, l.method) && numbers(l, ['timeMs']) &&
  (l.statusCode === null || typeof l.statusCode === 'number');

export function sanitizeSettings(x: unknown): Settings {
  const s = isObj(x) ? x : {};
  return {
    baseUrl: typeof s.baseUrl === 'string' && /^https?:\/\/\S+$/.test(s.baseUrl) ? s.baseUrl : DEFAULT_SETTINGS.baseUrl,
    timeoutMs: typeof s.timeoutMs === 'number' && s.timeoutMs >= 100 && s.timeoutMs <= 120000 ? s.timeoutMs : DEFAULT_SETTINGS.timeoutMs,
    theme: s.theme === 'dark' ? 'dark' : 'light',
  };
}

/** Keeps every valid record and counts the rest, so one bad entry never wipes the app. */
export function parseData(raw: unknown): { data: AppData; dropped: number } {
  if (!isObj(raw)) throw new Error('Not an API Test Studio data file');
  const keys = ['testCases', 'executions', 'bugs', 'collections', 'requestLog'];
  if (!keys.some((k) => Array.isArray(raw[k]))) throw new Error('Not an API Test Studio data file');
  const base = defaultData();
  let dropped = 0;
  const pick = <T,>(key: string, guard: (x: unknown) => boolean, fallback: T[]): T[] => {
    const value = raw[key];
    if (!Array.isArray(value)) return fallback;
    const seen = new Set<string>();
    return value.filter((item) => {
      const ok = guard(item) && !seen.has((item as { id: string }).id);
      if (ok) seen.add((item as { id: string }).id); else dropped++;
      return ok;
    }) as T[];
  };
  return {
    data: {
      testCases: pick('testCases', isTestCase, base.testCases),
      executions: pick('executions', isExecution, []),
      bugs: pick('bugs', isBug, []),
      collections: pick('collections', isCollection, base.collections),
      requestLog: pick('requestLog', isLog, []),
      settings: sanitizeSettings(raw.settings),
    },
    dropped,
  };
}

export function loadData(): { data: AppData; warning: string | null } {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return { data: defaultData(), warning: null };
    try {
      const { data, dropped } = parseData(JSON.parse(text));
      if (dropped) localStorage.setItem(`${STORAGE_KEY}:backup`, text);
      return { data, warning: dropped ? `${dropped} damaged record(s) were skipped. The original data was backed up.` : null };
    } catch {
      localStorage.setItem(`${STORAGE_KEY}:backup`, text);
      return { data: defaultData(), warning: 'Saved data was unreadable and has been backed up. Defaults were loaded.' };
    }
  } catch {
    return { data: defaultData(), warning: 'Browser storage is unavailable. Changes will not survive a refresh.' };
  }
}

export function saveData(data: AppData): boolean {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
