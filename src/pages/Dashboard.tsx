import { useShallow } from 'zustand/react/shallow';
import { Play, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExecutionDetail } from '../components/common/ExecutionDetail';
import { Badge, Button, Card, EmptyState, PageHeader, Table } from '../components/common/ui';
import { summarize } from '../services/summary';
import { selectData, useStore } from '../store/useStore';
import type { TestExecution } from '../types';
import { formatDate } from '../utils';

function Bars({ items }: { items: [string, number, string][] }) {
  const max = Math.max(1, ...items.map((i) => i[1]));
  return (
    <ul className="space-y-2" aria-label="Test execution summary">
      {items.map(([label, value, color]) => (
        <li key={label} className="flex items-center gap-2 text-sm">
          <span className="w-16">{label}</span>
          <div className="h-4 flex-1 rounded bg-slate-100 dark:bg-slate-800"><div className={`h-4 rounded ${color}`} style={{ width: `${(value / max) * 100}%` }} /></div>
          <span className="w-8 text-right font-medium">{value}</span>
        </li>
      ))}
    </ul>
  );
}

function Donut({ passed, failed }: { passed: number; failed: number }) {
  if (!passed && !failed) return <EmptyState title="No verdicts yet" hint="Run tests to compare passes and failures." />;
  const pct = (passed / (passed + failed)) * 100;
  return (
    <div className="flex items-center justify-center gap-6">
      <svg viewBox="0 0 36 36" className="h-32 w-32 -rotate-90" role="img" aria-label={`${passed} passed, ${failed} failed`}>
        <circle cx="18" cy="18" r="15.915" fill="none" strokeWidth="4" className="stroke-red-500" />
        <circle cx="18" cy="18" r="15.915" fill="none" strokeWidth="4" className="stroke-green-500" strokeDasharray={`${pct} ${100 - pct}`} />
      </svg>
      <div className="text-sm"><p><Badge value="Pass" /> {passed}</p><p className="mt-2"><Badge value="Fail" /> {failed}</p></div>
    </div>
  );
}

export default function Dashboard() {
  const data = useStore(useShallow(selectData));
  const runTests = useStore((s) => s.runTests);
  const running = useStore((s) => !!s.running);
  const [open, setOpen] = useState<TestExecution | null>(null);
  const s = summarize(data);
  const failed = data.testCases.filter((t) => t.status === 'Fail').slice(0, 5);
  const latest = (id: string) => data.executions.find((e) => e.testCaseId === id);
  const stats: [string, string | number][] = [
    ['API requests executed', s.requests], ['Total test cases', s.total], ['Passed', s.passed], ['Failed', s.failed],
    ['Not executed', s.notRun], ['Pass percentage', s.passRate === null ? '—' : `${s.passRate}%`],
    ['Avg response time', s.avgTime === null ? '—' : `${s.avgTime} ms`], ['Total bugs', s.bugs],
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live figures from your saved test data" actions={<>
        <Button asChild variant="outline"><Link to="/builder"><Plus size={16} />New request</Link></Button>
        <Button disabled={running || !data.testCases.length} onClick={() => void runTests(data.testCases.map((t) => t.id))}><Play size={16} />Run all tests</Button>
      </>} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <Card key={label}><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-bold" data-testid={`stat-${label}`}>{value}</p></Card>
        ))}
      </div>
      {!data.executions.length && (
        <Card className="mb-4"><EmptyState title="No tests have been executed yet" hint="Run all tests to populate this dashboard with real results." /></Card>
      )}
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Test execution summary"><Bars items={[['Passed', s.passed, 'bg-green-500'], ['Failed', s.failed, 'bg-red-500'], ['Blocked', s.blocked, 'bg-yellow-500'], ['Not run', s.notRun, 'bg-slate-400']]} /></Card>
        <Card title="Pass versus fail"><Donut passed={s.passed} failed={s.failed} /></Card>
        <Card title="Recent API requests">
          {data.requestLog.length ? (
            <Table head={['Method', 'URL', 'Status', 'Time']}>
              {data.requestLog.slice(0, 6).map((l) => (
                <tr key={l.id}><td className="font-mono">{l.method}</td><td className="max-w-60 truncate" title={l.url}>{l.url}</td><td>{l.statusCode ?? <Badge value="Error" tone="yellow" />}</td><td>{l.timeMs} ms</td></tr>
              ))}
            </Table>
          ) : <EmptyState title="No requests sent yet" />}
        </Card>
        <Card title="Recent failed test cases">
          {failed.length ? (
            <ul className="space-y-2 text-sm">
              {failed.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <Badge value="Fail" /><span className="flex-1">{t.id}: {t.scenario}</span>
                  {latest(t.id) && <Button size="sm" variant="outline" onClick={() => setOpen(latest(t.id)!)}>Inspect</Button>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No failed test cases" />}
        </Card>
      </div>
      <Card title="Latest execution history" actions={<Button asChild size="sm" variant="outline"><Link to="/execution">View all</Link></Button>}>
        {data.executions.length ? (
          <Table head={['Case', 'Scenario', 'Result', 'When', '']}>
            {data.executions.slice(0, 6).map((e) => (
              <tr key={e.id}><td>{e.testCaseId}</td><td>{e.scenario}</td><td><Badge value={e.status} /></td><td>{formatDate(e.executedAt)}</td><td><Button size="sm" variant="ghost" onClick={() => setOpen(e)}>Open</Button></td></tr>
            ))}
          </Table>
        ) : <EmptyState title="No execution history" />}
      </Card>
      {open && <ExecutionDetail execution={open} onClose={() => setOpen(null)} />}
    </>
  );
}
