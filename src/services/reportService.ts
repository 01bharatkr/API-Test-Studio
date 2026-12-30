import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { AppData } from '../types';
import { summarize } from './summary';
import { formatDate } from '../utils';

export const PROJECT_NAME = 'API Test Studio - JSONPlaceholder Posts API';

export { summarize };

export type Row = Record<string, string | number>;
export const summaryRows = (d: AppData): Row[] => {
  const s = summarize(d);
  return [
    ['Total test cases', s.total], ['Passed', s.passed], ['Failed', s.failed], ['Blocked', s.blocked], ['Not run', s.notRun],
    ['Pass rate (executed)', s.passRate === null ? 'N/A' : `${s.passRate}%`], ['API requests (retained log)', s.requests],
    ['Average response time (ms)', s.avgTime ?? 'N/A'], ['Total bugs', s.bugs], ['Open bugs', s.openBugs],
  ].map(([Metric, Value]) => ({ Metric, Value }));
};
export const testCaseRows = (d: AppData): Row[] => d.testCases.map((t) => ({
  'Test Case ID': t.id, Module: t.module, Scenario: t.scenario, Category: t.category, Preconditions: t.preconditions,
  Steps: t.steps, 'Test Data': t.testData, Expected: t.expectedResult, Actual: t.actualResult, Priority: t.priority, Status: t.status,
}));
export const executionRows = (d: AppData): Row[] => d.executions.map((e) => ({
  'Execution ID': e.id, 'Test Case ID': e.testCaseId, Method: e.method, Endpoint: e.endpoint, 'Executed At': formatDate(e.executedAt),
  'Status Code': e.statusCode ?? '', 'Time (ms)': e.timeMs, 'Size (bytes)': e.sizeBytes, Expected: e.expectedResult,
  Actual: e.actualResult, Result: e.status,
  Assertions: e.assertions.map((a) => `${a.result}: ${a.name} (expected ${a.expected}, actual ${a.actual})`).join('\n'),
}));
export const bugRows = (d: AppData): Row[] => d.bugs.map((b) => ({
  'Bug ID': b.id, Title: b.title, Module: b.module, Environment: b.environment, Preconditions: b.preconditions, Steps: b.steps,
  Expected: b.expectedResult, Actual: b.actualResult, Severity: b.severity, Priority: b.priority, Status: b.status,
  Reported: formatDate(b.reportedAt), Evidence: b.evidence, 'Test Case ID': b.testCaseId,
}));

export function toCsv(rows: Row[], headers?: string[]): string {
  const cols = rows.length ? Object.keys(rows[0]) : (headers ?? ['No data']);
  const cell = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // prevent spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((line) => line.map(cell).join(',')).join('\r\n');
}

export function buildWorkbook(d: AppData): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const add = (name: string, rows: Row[]) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ Info: 'No data yet' }]), name);
  add('Summary', [{ Metric: 'Project', Value: PROJECT_NAME }, { Metric: 'Generated', Value: new Date().toLocaleString() }, ...summaryRows(d)]);
  add('Test Cases', testCaseRows(d));
  add('Execution Results', executionRows(d));
  add('Bug Reports', bugRows(d));
  return wb;
}
export const workbookBytes = (d: AppData): ArrayBuffer => XLSX.write(buildWorkbook(d), { type: 'array', bookType: 'xlsx' });

// Built-in PDF fonts cover Latin-1 only.
const latin = (v: unknown) => String(v).replace(/…/g, '...').replace(/[^\t\n\x20-\x7e\xa0-\xff]/g, '?');

export function buildPdf(d: AppData): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(20).text('API TEST STUDIO', 14, 18);
  doc.setFontSize(12).text('REST API TEST EXECUTION REPORT', 14, 26);
  doc.setFontSize(9).text(`Project: ${PROJECT_NAME}`, 14, 33).text(`Generated: ${new Date().toLocaleString()}`, 14, 38);
  doc.text(`API under test: ${d.settings.baseUrl}. JSONPlaceholder is a mock API: writes are simulated and not persisted.`, 14, 43);
  let y = 50;
  const section = (title: string, head: string[], body: (string | number)[][]) => {
    if (y > 175) { doc.addPage(); y = 16; }
    doc.setFontSize(12).text(title, 14, y);
    autoTable(doc, {
      startY: y + 3, head: [head], body: (body.length ? body : [['No data', ...head.slice(1).map(() => '')]]).map((r) => r.map(latin)),
      styles: { fontSize: 8, overflow: 'linebreak' }, headStyles: { fillColor: [37, 99, 235] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  };
  section('Summary and pass/fail statistics', ['Metric', 'Value'], summaryRows(d).map((r) => [r.Metric, r.Value]));
  section('Test case results', ['ID', 'Scenario', 'Priority', 'Status', 'Actual result'],
    d.testCases.map((t) => [t.id, t.scenario, t.priority, t.status, t.actualResult || '-']));
  section('Execution results (latest 100)', ['Case', 'Method', 'Endpoint', 'HTTP', 'ms', 'Result'],
    d.executions.slice(0, 100).map((e) => [e.testCaseId, e.method, e.endpoint, e.statusCode ?? '-', e.timeMs, e.status]));
  const latest = d.testCases.flatMap((t) => d.executions.find((e) => e.testCaseId === t.id) ?? []);
  section('Failed assertions (latest run of each case)', ['Case', 'Assertion', 'Expected', 'Actual'],
    latest.flatMap((e) => e.assertions.filter((a) => a.result === 'FAIL').map((a) => [e.testCaseId, a.name, a.expected, a.actual])));
  section('Bug summary', ['Bug ID', 'Title', 'Severity', 'Priority', 'Status', 'Case'],
    d.bugs.map((b) => [b.id, b.title, b.severity, b.priority, b.status, b.testCaseId]));
  return doc;
}
