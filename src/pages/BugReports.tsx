import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BugForm } from '../components/common/BugForm';
import { blankBug } from '../components/common/bugDefaults';
import { Badge, Button, Card, Confirm, EmptyState, PageHeader, Select, Table } from '../components/common/ui';
import { useStore } from '../store/useStore';
import { BUG_PRIORITIES, BUG_STATUSES, SEVERITIES, type BugReport } from '../types';
import { formatDate } from '../utils';

export default function BugReports() {
  const { bugs, deleteBug } = useStore();
  const [f, setF] = useState({ q: '', severity: '', priority: '', status: '' });
  const [editing, setEditing] = useState<BugReport | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const shown = bugs.filter((b) =>
    `${b.id} ${b.title} ${b.testCaseId} ${b.module}`.toLowerCase().includes(f.q.toLowerCase()) &&
    (!f.severity || b.severity === f.severity) && (!f.priority || b.priority === f.priority) && (!f.status || b.status === f.status));

  return (
    <>
      <PageHeader title="Bug Reports" subtitle="Bugs are only created by you, never automatically" actions={<Button onClick={() => setEditing(blankBug())}><Plus size={16} />New bug</Button>} />
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <input aria-label="Search bugs" className="field max-w-xs" placeholder="Search bugs…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <Select label="Filter by severity" all="All severities" value={f.severity} options={SEVERITIES} onChange={(severity) => setF({ ...f, severity })} />
          <Select label="Filter by priority" all="All priorities" value={f.priority} options={BUG_PRIORITIES} onChange={(priority) => setF({ ...f, priority })} />
          <Select label="Filter by status" all="All statuses" value={f.status} options={BUG_STATUSES} onChange={(status) => setF({ ...f, status })} />
        </div>
        {!shown.length ? <EmptyState title={bugs.length ? 'No bugs match' : 'No bugs reported'} hint={bugs.length ? undefined : 'Open a failed execution and choose "Create bug report".'} /> : (
          <Table head={['ID', 'Title', 'Case', 'Severity', 'Priority', 'Status', 'Reported', 'Actions']}>
            {shown.map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap font-mono">{b.id}</td><td className="min-w-56">{b.title}</td><td>{b.testCaseId || '—'}</td>
                <td><Badge value={b.severity} /></td><td><Badge value={b.priority} /></td><td><Badge value={b.status} /></td>
                <td className="whitespace-nowrap">{formatDate(b.reportedAt)}</td>
                <td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon" aria-label={`Edit ${b.id}`} onClick={() => setEditing(b)}><Pencil size={14} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${b.id}`} onClick={() => setRemoving(b.id)}><Trash2 size={14} /></Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <BugForm bug={editing} onClose={() => setEditing(null)} />}
      <Confirm open={!!removing} title="Delete bug" message={`Permanently delete ${removing}?`} action="Delete" onClose={() => setRemoving(null)} onConfirm={() => removing && deleteBug(removing)} />
    </>
  );
}
