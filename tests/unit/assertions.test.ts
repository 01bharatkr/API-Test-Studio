import { describe, expect, it } from 'vitest';
import * as a from '../../src/services/assertions';
import type { APIResponse } from '../../src/types';

const res = (json: unknown, over: Partial<APIResponse> = {}): APIResponse => ({
  status: 200, statusText: 'OK', headers: { 'content-type': 'application/json' }, rawBody: JSON.stringify(json),
  json, isJson: true, timeMs: 100, sizeBytes: 10, url: 'https://x.test', ...over,
});

describe('assertions', () => {
  const r = res({ id: 1, title: 't', nested: {} });
  it('passes and fails on real values', () => {
    expect(a.assertStatusCode(r, 200).result).toBe('PASS');
    expect(a.assertStatusCode(r, 201)).toMatchObject({ result: 'FAIL', expected: '201', actual: '200' });
    expect(a.assertResponseTime(r, 50).result).toBe('FAIL');
    expect(a.assertPropertyExists(r, 'id').result).toBe('PASS');
    expect(a.assertPropertyExists(r, 'nope').result).toBe('FAIL');
    expect(a.assertPropertyType(r, 'title', 'number').result).toBe('FAIL');
    expect(a.assertPropertyEquals(r, 'id', 1).result).toBe('PASS');
    expect(a.assertPropertyEquals(r, 'id', '1').result).toBe('FAIL');
    expect(a.assertNotEmpty(r, 'nested').result).toBe('FAIL');
    expect(a.assertResponseHeader(r, 'Content-Type', 'json').result).toBe('PASS');
    expect(a.assertArrayLength(r, 1).result).toBe('FAIL');
  });
  it('does not treat inherited keys as properties', () => {
    expect(a.assertPropertyExists(r, 'toString').result).toBe('FAIL');
  });
  it('validates structure of every item and rejects empty arrays and bad IDs', () => {
    const shape = { id: 'number' } as const;
    expect(a.assertResponseStructure(res([{ id: 1 }, { id: 2 }]), shape, true).result).toBe('PASS');
    expect(a.assertResponseStructure(res([]), shape, true).result).toBe('FAIL');
    expect(a.assertResponseStructure(res([{ id: 1 }, { id: -1 }]), shape, true).result).toBe('FAIL');
  });
  it('fails JSON checks for invalid bodies', () => {
    const bad = res(undefined, { isJson: false, rawBody: '<html>' });
    expect(a.assertJSONResponse(bad).result).toBe('FAIL');
    expect(a.assertBodyType(bad, 'object').result).toBe('FAIL');
    expect(a.assertPropertyEquals(bad, '', {}).result).toBe('FAIL');
  });
  it('rejects unsupported assertion data', () => {
    expect(a.isAssertionSpec({ type: 'eval', code: 'x' })).toBe(false);
    expect(a.isAssertionSpec({ type: 'status', expected: '200' })).toBe(false);
  });
});
