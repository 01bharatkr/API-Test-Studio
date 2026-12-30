import { useShallow } from 'zustand/react/shallow';
import { FileSpreadsheet, FileText, Table2 } from 'lucide-react';
import { Button, Card, PageHeader, Table } from '../components/common/ui';
import { selectData, useStore } from '../store/useStore';
import { download, localDay } from '../utils';

export default function Reports() {
  const data = useStore(useShallow(selectData));
  const toast = useStore((s) => s.toast);
  const stamp = localDay(new Date().toISOString());
  // Report libraries are large, so they are loaded only when an export is requested.
  const run = async (label: string, job: (m: typeof import('../services/reportService')) => void) => {
    try { job(await import('../services/reportService')); toast(`${label} downloaded`); }
    catch (e) { toast(`${label} export failed: ${(e as Error).message}`, 'error'); }
  };
  const csv = (label: string, kind: 'executionRows' | 'testCaseRows' | 'bugRows', file: string) =>
    <Button variant="outline" onClick={() => void run(label, (m) => download(`${file}-${stamp}.csv`, `\ufeff${m.toCsv(m[kind](data))}`, 'text/csv;charset=utf-8'))}><Table2 size={16} />{label}</Button>;

  return (
    <>
      <PageHeader title="Reports" subtitle="Generated in your browser from your saved data" />
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Excel workbook">
          <p className="mb-3 text-sm text-slate-500">Summary, test cases, execution results and bug reports on separate sheets.</p>
          <Button onClick={() => void run('Excel report', (m) => download(`api-test-report-${stamp}.xlsx`, m.workbookBytes(data), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))}><FileSpreadsheet size={16} />Download Excel</Button>
        </Card>
        <Card title="PDF report">
          <p className="mb-3 text-sm text-slate-500">Overview, pass/fail statistics, detailed results, failed assertions and bugs.</p>
          <Button onClick={() => void run('PDF report', (m) => download(`api-test-report-${stamp}.pdf`, m.buildPdf(data).output('arraybuffer'), 'application/pdf'))}><FileText size={16} />Download PDF</Button>
        </Card>
        <Card title="CSV files">
          <div className="flex flex-col gap-2">
            {csv('Execution history CSV', 'executionRows', 'execution-history')}
            {csv('Test cases CSV', 'testCaseRows', 'test-cases')}
            {csv('Bug reports CSV', 'bugRows', 'bug-reports')}
          </div>
        </Card>
      </div>
      <Card title="What will be included" className="mt-4">
        <Table head={['Data', 'Records']}>
          {([['Test cases', data.testCases.length], ['Executions', data.executions.length], ['Bug reports', data.bugs.length]] as const).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
        </Table>
      </Card>
    </>
  );
}
