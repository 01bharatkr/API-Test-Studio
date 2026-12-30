import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { seedCollections } from '../../src/data/seed';
import { exportCollection, importCollection } from '../../src/services/postman';
import { buildPdf, summaryRows, toCsv, workbookBytes } from '../../src/services/reportService';
import { defaultData, loadData, parseData, STORAGE_KEY } from '../../src/services/storageService';
import { summarize } from '../../src/services/summary';
import { nextId, stripSecrets, emptyRequest } from '../../src/utils';

describe('storage', () => {
  it('recovers from corrupt JSON and keeps a backup', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    const { data, warning } = loadData();
    expect(data.testCases.length).toBeGreaterThan(0);
    expect(warning).toMatch(/backed up/);
    expect(localStorage.getItem(`${STORAGE_KEY}:backup`)).toBe('{oops');
  });
  it('skips invalid and duplicate records only', () => {
    const d = defaultData();
    const { data, dropped } = parseData({ ...d, testCases: [d.testCases[0], d.testCases[0], { id: 5 }] });
    expect(data.testCases).toHaveLength(1);
    expect(dropped).toBe(2);
  });
  it('rejects unrelated files', () => expect(() => parseData({ hello: 1 })).toThrow());
});

describe('postman', () => {
  it('round-trips the default collection', () => {
    const original = seedCollections()[0];
    const { collection, skipped } = importCollection(exportCollection(original));
    expect(skipped).toEqual([]);
    expect(collection.requests.map((r) => [r.request.method, r.folder])).toEqual(original.requests.map((r) => [r.request.method, r.folder]));
  });
  it('skips unsupported requests and rejects bad files', () => {
    const file = { info: { name: 'x', schema: 'v2.1.0' }, item: [
      { name: 'ok', request: { method: 'GET', url: 'https://a.test/p' } },
      { name: 'bad', request: { method: 'TRACE', url: 'https://a.test' } },
    ] };
    expect(importCollection(JSON.stringify(file)).skipped).toHaveLength(1);
    expect(() => importCollection('nope')).toThrow();
    expect(() => importCollection('{}')).toThrow();
  });
  it('does not keep credentials', () => {
    const r = { ...emptyRequest(), auth: { type: 'bearer' as const, token: 's3cret' }, headers: [{ key: 'Authorization', value: 's3cret', enabled: true }] };
    expect(JSON.stringify(stripSecrets(r))).not.toContain('s3cret');
  });
});

describe('reports', () => {
  const d = defaultData();
  d.testCases[0].status = 'Pass'; d.testCases[1].status = 'Fail'; d.testCases[2].status = 'Blocked';
  it('computes pass rate from verdicts only', () => {
    expect(summarize(d).passRate).toBe(50);
    expect(summarize(defaultData()).passRate).toBeNull();
    expect(summaryRows(d)[0]).toEqual({ Metric: 'Total test cases', Value: d.testCases.length });
  });
  it('escapes CSV and neutralises formulas', () => {
    expect(toCsv([{ a: '=1+1', b: 'say "hi"' }])).toBe('"a","b"\r\n"\'=1+1","say ""hi"""');
  });
  it('writes a readable workbook and a PDF', () => {
    const wb = XLSX.read(workbookBytes(d), { type: 'array' });
    expect(wb.SheetNames).toEqual(['Summary', 'Test Cases', 'Execution Results', 'Bug Reports']);
    expect(XLSX.utils.sheet_to_json(wb.Sheets['Test Cases'])).toHaveLength(d.testCases.length);
    expect(buildPdf(d).output()).toContain('API TEST STUDIO');
  });
  it('generates sequential IDs', () => expect(nextId('BUG', ['BUG-009', 'BUG-002'])).toBe('BUG-010'));
});
