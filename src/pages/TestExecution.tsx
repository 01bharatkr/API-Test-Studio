import { Play } from 'lucide-react';
import { useState } from 'react';
import { ExecutionDetail } from '../components/common/ExecutionDetail';
import { Badge, Button, Card, EmptyState, PageHeader, Select, Table } from '../components/common/ui';
import { useStore } from '../store/useStore';
import { METHODS, type TestExecution } from '../types';
import { formatBytes, formatDate, localDay } from '../utils';

export default function TestExecutionPage() {
  const { executions, testCases, running, runTests } = useStore();
  const [f, setF] = useState({ date: '', method: '', status: '', endpoint: '' });
  const [open, setOpen] = useState<TestExecution | null>(null);
  const shown = executions.filter((e) =>
    (!f.date || localDay(e.executedAt) === f.date) && (!f.method || e.method === f.method) &&
    (!f.status || e.status === f.status) && e.endpoint.toLowerCase().includes(f.endpoint.toLowerCase()));
  const failedIds = testCases.filter((t) => t.status === 'Fail' || t.status === 'Blocked').map((t) => t.id);

  return (
    <>
      <PageHeader title="Test Execution" subtitle="Tests run one at a time. The latest 500 executions are kept." actions={<>
        <Button variant="outline" disabled={!!running || !failedIds.length} onClick={() => void runTests(failedIds)}>Re-run failed and blocked ({failedIds.length})</Button>
        <Button disabled={!!running || !testCases.length} onClick={() => void runTests(testCases.map((t) => t.id))}><Play size={16} />Run all</Button>
      </>} />
      <Card title="Execution history">
        <div className="mb-3 flex flex-wrap gap-2">
          <input type="date" aria-label="Filter by date" className="field w-auto" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          <Select label="Filter by method" all="All methods" value={f.method} options={METHODS} onChange={(method) => setF({ ...f, method })} />
          <Select label="Filter by status" all="All statuses" value={f.status} options={['Pass', 'Fail', 'Blocked']} onChange={(status) => setF({ ...f, status })} />
          <input aria-label="Filter by endpoint" placeholder="Endpoint contains…" className="field max-w-xs" value={f.endpoint} onChange={(e) => setF({ ...f, endpoint: e.target.value })} />
          <Button variant="ghost" size="sm" onClick={() => setF({ date: '', method: '', status: '', endpoint: '' })}>Clear filters</Button>
        </div>
        {!shown.length ? <EmptyState title={executions.length ? 'No executions match' : 'No executions yet'} hint={executions.length ? undefined : 'Run a test case to start the history.'} /> : (
          <Table head={['Case', 'Request', 'HTTP', 'Time', 'Size', 'Result', 'When', '']}>
            {shown.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap">{e.testCaseId}</td>
                <td className="max-w-72 truncate font-mono text-xs" title={e.endpoint}>{e.method} {e.endpoint}</td>
                <td>{e.statusCode ?? '-'}</td><td>{e.timeMs} ms</td><td>{formatBytes(e.sizeBytes)}</td>
                <td><Badge value={e.status} /></td><td className="whitespace-nowrap">{formatDate(e.executedAt)}</td>
                <td><Button size="sm" variant="ghost" aria-label={`Open ${e.testCaseId} execution`} onClick={() => setOpen(e)}>Open</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {open && <ExecutionDetail execution={open} onClose={() => setOpen(null)} />}
    </>
  );
}
