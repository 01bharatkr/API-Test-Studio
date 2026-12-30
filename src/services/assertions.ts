import type { APIResponse, AssertionResult, AssertionSpec, JsonType } from '../types';

export const typeOf = (v: unknown): JsonType | 'undefined' => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v as JsonType;
};

const MISSING = Symbol('missing');

/** Reads "a.b.0.c"; an empty path means the whole body. */
export function getPath(obj: unknown, path: string): unknown {
  let cur = obj;
  for (const part of path ? path.split('.') : []) {
    if (cur === null || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, part)) return MISSING;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

const show = (v: unknown) => {
  if (v === MISSING || v === undefined) return '(missing)';
  const s = JSON.stringify(v) ?? String(v);
  return s.length > 160 ? `${s.slice(0, 160)}…` : s;
};

const make = (name: string, pass: boolean, expected: string, actual: string): AssertionResult => ({
  name, expected, actual, result: pass ? 'PASS' : 'FAIL',
  ...(pass ? {} : { error: `${name}: expected ${expected}, got ${actual}` }),
});

export const assertStatusCode = (r: APIResponse, expected: number) =>
  make(`Status code is ${expected}`, r.status === expected, String(expected), String(r.status));

export const assertErrorStatus = (r: APIResponse) =>
  make('Request is rejected (4xx or 5xx)', r.status >= 400, '>= 400', String(r.status));

export const assertResponseTime = (r: APIResponse, maxMs: number) =>
  make(`Response time under ${maxMs} ms`, r.timeMs <= maxMs, `<= ${maxMs} ms`, `${r.timeMs} ms`);

export const assertJSONResponse = (r: APIResponse) =>
  make('Body is valid JSON', r.isJson, 'valid JSON', r.isJson ? 'valid JSON' : r.rawBody ? 'invalid JSON' : 'empty body');

export const assertBodyType = (r: APIResponse, expected: JsonType) => {
  const actual = r.isJson ? typeOf(r.json) : 'not JSON';
  return make(`Response body is ${expected}`, actual === expected, expected, actual);
};

export const assertPropertyExists = (r: APIResponse, path: string) => {
  const v = getPath(r.json, path);
  return make(`Property "${path}" exists`, r.isJson && v !== MISSING, 'present', v === MISSING || !r.isJson ? '(missing)' : 'present');
};

export const assertPropertyType = (r: APIResponse, path: string, expected: JsonType) => {
  const v = getPath(r.json, path);
  const actual = v === MISSING || !r.isJson ? '(missing)' : typeOf(v);
  return make(`Property "${path}" is ${expected}`, actual === expected, expected, actual);
};

export const assertPropertyEquals = (r: APIResponse, path: string, expected: unknown) => {
  const v = getPath(r.json, path);
  return make(`Property "${path}" equals expected value`,
    r.isJson && v !== MISSING && JSON.stringify(v) === JSON.stringify(expected), show(expected), show(r.isJson ? v : MISSING));
};

export const assertNotEmpty = (r: APIResponse, path: string) => {
  const v = getPath(r.json, path);
  const empty = !r.isJson || v === MISSING || v === null || v === '' ||
    (typeof v === 'object' && Object.keys(v as object).length === 0);
  return make(`${path ? `"${path}"` : 'Body'} is not empty`, !empty, 'non-empty value', show(r.isJson ? v : MISSING));
};

export const assertArrayLength = (r: APIResponse, expected: number) => {
  const actual = Array.isArray(r.json) ? String(r.json.length) : 'not an array';
  return make(`Array length is ${expected}`, actual === String(expected), String(expected), actual);
};

export const assertResponseHeader = (r: APIResponse, name: string, contains: string) => {
  const v = r.headers[name.toLowerCase()];
  return make(`Header "${name}" contains "${contains}"`,
    v !== undefined && v.toLowerCase().includes(contains.toLowerCase()), contains, v ?? '(missing)');
};

export const assertResponseStructure = (r: APIResponse, shape: Record<string, JsonType>, each = false) => {
  const name = each ? 'Every item matches the expected structure' : 'Response matches the expected structure';
  const expected = Object.entries(shape).map(([k, t]) => `${k}: ${t}`).join(', ');
  if (!r.isJson) return make(name, false, expected, 'not JSON');
  if (each && (!Array.isArray(r.json) || r.json.length === 0)) return make(name, false, expected, 'not a non-empty array');
  const items: unknown[] = each ? (r.json as unknown[]) : [r.json];
  for (let i = 0; i < items.length; i++) {
    for (const [key, type] of Object.entries(shape)) {
      const v = getPath(items[i], key);
      const actual = v === MISSING ? '(missing)' : typeOf(v);
      // IDs must also be finite positive integers, not merely "number".
      const badId = /(^id$|Id$)/.test(key) && type === 'number' && !(Number.isInteger(v) && (v as number) > 0);
      if (actual !== type || badId) {
        return make(name, false, expected, `${each ? `item ${i}: ` : ''}${key} is ${badId && actual === type ? show(v) : actual}`);
      }
    }
  }
  return make(name, true, expected, each ? `all ${items.length} items match` : 'matches');
};

export function runAssertion(r: APIResponse, s: AssertionSpec): AssertionResult {
  switch (s.type) {
    case 'status': return assertStatusCode(r, s.expected);
    case 'errorStatus': return assertErrorStatus(r);
    case 'responseTime': return assertResponseTime(r, s.maxMs);
    case 'json': return assertJSONResponse(r);
    case 'bodyType': return assertBodyType(r, s.expected);
    case 'propertyExists': return assertPropertyExists(r, s.path);
    case 'propertyType': return assertPropertyType(r, s.path, s.expected);
    case 'propertyEquals': return assertPropertyEquals(r, s.path, s.expected);
    case 'notEmpty': return assertNotEmpty(r, s.path);
    case 'arrayLength': return assertArrayLength(r, s.expected);
    case 'header': return assertResponseHeader(r, s.name, s.contains);
    case 'structure': return assertResponseStructure(r, s.shape, s.each);
    default: return make('Unknown assertion', false, 'a supported assertion', JSON.stringify(s));
  }
}

const JSON_TYPES = ['string', 'number', 'boolean', 'object', 'array', 'null'];

/** Validates assertion JSON typed by a user or read from an import. */
export function isAssertionSpec(x: unknown): x is AssertionSpec {
  if (typeOf(x) !== 'object') return false;
  const s = x as Record<string, unknown>;
  const str = (k: string) => typeof s[k] === 'string';
  const num = (k: string) => typeof s[k] === 'number';
  const jt = (v: unknown) => JSON_TYPES.includes(v as string);
  switch (s.type) {
    case 'status': case 'arrayLength': return num('expected');
    case 'responseTime': return num('maxMs');
    case 'json': case 'errorStatus': return true;
    case 'bodyType': return jt(s.expected);
    case 'propertyExists': case 'notEmpty': return str('path');
    case 'propertyType': return str('path') && jt(s.expected);
    case 'propertyEquals': return str('path') && 'expected' in s;
    case 'header': return str('name') && str('contains');
    case 'structure': return typeOf(s.shape) === 'object' && Object.values(s.shape as object).every(jt);
    default: return false;
  }
}
