import { Eye, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ExecutionDetail } from '../components/common/ExecutionDetail';
import { TestCaseForm } from '../components/common/TestCaseForm';
import { Badge, Button, Card, Confirm, EmptyState, Modal, PageHeader, Select, Table } from '../components/common/ui';
import { useStore } from '../store/useStore';
import { CATEGORIES, METHODS, type TestCase, type TestExecution } from '../types';
import { emptyRequest, nextId } from '../utils';

export default function TestCases() {
  const { testCases, executions, running, runTests, deleteTestCase } = useStore();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ method: '', category: '', priority: '', status: '' });
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ tc: TestCase; originalId?: string } | null>(null);
  const [viewing, setViewing] = useState<TestCase | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [result, setResult] = useState<TestExecution | null>(null);

  const shown = testCases.filter((t) =>
    `${t.id} ${t.scenario} ${t.module} ${t.request.url}`.toLowerCase().includes(q.toLowerCase()) &&
    (!filters.method || t.request.method === filters.method) && (!filters.category || t.category === filters.category) &&
    (!filters.priority || t.priority === filters.priority) && (!filters.status || t.status === filters.status));
  const chosen = selected.filter((id) => testCases.some((t) => t.id === id));
  const allShown = shown.length > 0 && shown.every((t) => chosen.includes(t.id));
  const filter = (k: keyof typeof filters, options: readonly string[], all: string) =>
    <Select label={all} all={all} value={filters[k]} options={options} onChange={(v) => setFilters((f) => ({ ...f, [k]: v }))} />;
  const create = () => setEditing({
    tc: {
      id: nextId('TC', testCases.map((t) => t.id)), module: 'Posts API', scenario: '', category: 'Positive', priority: 'Medium',
      preconditions: '', steps: '', testData: 'None', expectedResult: '', actualResult: '', status: 'Not Run',
      request: emptyRequest('GET', '/posts/1'), assertions: [{ type: 'status', expected: 200 }],
    },
  });

  return (
    <>
      <PageHeader title="Test Cases" subtitle={`${shown.length} of ${testCases.length} shown`} actions={<>
        <Button variant="outline" onClick={create}><Plus size={16} />New test case</Button>
        <Button variant="outline" disabled={!!running || !chosen.length} onClick={() => void runTests(chosen)}><Play size={16} />Run selected ({chosen.length})</Button>
        <Button disabled={!!running || !testCases.length} onClick={() => void runTests(testCases.map((t) => t.id))}><Play size={16} />Run all</Button>
      </>} />
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <input aria-label="Search test cases" className="field max-w-xs" placeholder="Search ID, scenario, endpoint…" value={q} onChange={(e) => setQ(e.target.value)} />
          {filter('method', METHODS, 'All methods')}
          {filter('category', CATEGORIES, 'All categories')}
          {filter('priority', ['High', 'Medium', 'Low'], 'All priorities')}
          {filter('status', ['Pass', 'Fail', 'Blocked', 'Not Run'], 'All statuses')}
        </div>
        {!shown.length ? <EmptyState title="No test cases match" hint="Change the filters or create a new test case." /> : (
          <Table head={[
            <input key="all" type="checkbox" aria-label="Select all shown" checked={allShown} onChange={() => setSelected(allShown ? chosen.filter((id) => !shown.some((t) => t.id === id)) : [...new Set([...chosen, ...shown.map((t) => t.id)])])} />,
            'ID', 'Scenario', 'Request', 'Category', 'Priority', 'Status', 'Actions']}>
            {shown.map((t) => (
              <tr key={t.id}>
                <td><input type="checkbox" aria-label={`Select ${t.id}`} checked={chosen.includes(t.id)} onChange={(e) => setSelected(e.target.checked ? [...chosen, t.id] : chosen.filter((i) => i !== t.id))} /></td>
                <td className="whitespace-nowrap font-mono">{t.id}</td>
                <td className="min-w-56">{t.scenario}</td>
                <td className="whitespace-nowrap font-mono text-xs">{t.request.method} {t.request.url}</td>
                <td>{t.category}</td>
                <td><Badge value={t.priority} /></td>
                <td><Badge value={t.status} /></td>
                <td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon" aria-label={`Run ${t.id}`} disabled={!!running} onClick={async () => { const [r] = await runTests([t.id]); if (r) setResult(r); }}><Play size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`View ${t.id}`} onClick={() => setViewing(t)}><Eye size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${t.id}`} disabled={!!running} onClick={() => setEditing({ tc: t, originalId: t.id })}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${t.id}`} disabled={!!running} onClick={() => setRemoving(t.id)}><Trash2 size={14} /></Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <TestCaseForm testCase={editing.tc} originalId={editing.originalId} onClose={() => setEditing(null)} />}
      {viewing && (
        <Modal open wide onClose={() => setViewing(null)} title={`${viewing.id}: ${viewing.scenario}`}>
          <dl className="space-y-2 text-sm">
            {([['Module', viewing.module], ['Preconditions', viewing.preconditions], ['Test steps', viewing.steps], ['Test data', viewing.testData],
              ['Expected result', viewing.expectedResult], ['Actual result', viewing.actualResult || 'Not executed'], ['Priority', viewing.priority], ['Status', viewing.status]] as const)
              .map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="whitespace-pre-wrap break-words">{v || '—'}</dd></div>)}
          </dl>
          {executions.some((e) => e.testCaseId === viewing.id) && (
            <Button className="mt-3" variant="outline" onClick={() => { setResult(executions.find((e) => e.testCaseId === viewing.id)!); setViewing(null); }}>Open latest execution</Button>
          )}
        </Modal>
      )}
      <Confirm open={!!removing} title="Delete test case" message={`Delete ${removing}? Its execution history is kept.`} action="Delete" onClose={() => setRemoving(null)} onConfirm={() => removing && deleteTestCase(removing)} />
      {result && <ExecutionDetail execution={result} onClose={() => setResult(null)} />}
    </>
  );
}
