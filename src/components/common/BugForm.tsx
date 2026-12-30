import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useStore } from '../../store/useStore';
import { BUG_PRIORITIES, BUG_STATUSES, SEVERITIES, type BugReport } from '../../types';
import { Button, Field, Modal, Select } from './ui';

export function BugForm({ bug: initial, onClose, onSaved }: { bug: BugReport; onClose: () => void; onSaved?: () => void }) {
  const [bug, setBug] = useState(initial);
  const [error, setError] = useState('');
  const save = useStore((s) => s.saveBug);
  const toast = useStore((s) => s.toast);
  const set = <K extends keyof BugReport>(k: K, v: BugReport[K]) => setBug((b) => ({ ...b, [k]: v }));

  const attach = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 500_000) { setError('Screenshot must be an image under 500 KB'); return; }
    const reader = new FileReader();
    reader.onload = () => set('screenshot', String(reader.result));
    reader.onerror = () => setError('Could not read the file');
    reader.readAsDataURL(file);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!bug.title.trim() || !bug.steps.trim() || !bug.actualResult.trim()) { setError('Title, steps to reproduce and actual result are required'); return; }
    save(bug);
    toast(initial.id ? 'Bug updated' : 'Bug report created');
    (onSaved ?? onClose)();
  };

  const text = (label: string, k: 'environment' | 'preconditions' | 'steps' | 'expectedResult' | 'actualResult' | 'evidence', rows = 2) => (
    <Field label={label} className="sm:col-span-2"><textarea className="field" rows={rows} value={bug[k]} onChange={(e) => set(k, e.target.value)} /></Field>
  );

  return (
    <Modal open wide onClose={onClose} title={initial.id ? `Edit ${initial.id}` : 'New bug report'}>
      <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
        <Field label="Bug title" className="sm:col-span-2"><input className="field" value={bug.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Module"><input className="field" value={bug.module} onChange={(e) => set('module', e.target.value)} /></Field>
        <Field label="Associated test case ID"><input className="field" value={bug.testCaseId} onChange={(e) => set('testCaseId', e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Select label="Severity" value={bug.severity} options={SEVERITIES} onChange={(v) => set('severity', v as BugReport['severity'])} />
          <Select label="Priority" value={bug.priority} options={BUG_PRIORITIES} onChange={(v) => set('priority', v as BugReport['priority'])} />
          <Select label="Status" value={bug.status} options={BUG_STATUSES} onChange={(v) => set('status', v as BugReport['status'])} />
        </div>
        {text('Environment', 'environment')}
        {text('Preconditions', 'preconditions')}
        {text('Steps to reproduce', 'steps', 4)}
        {text('Expected result', 'expectedResult')}
        {text('Actual result', 'actualResult')}
        {text('Evidence', 'evidence', 4)}
        <Field label="Screenshot (image, max 500 KB)" className="sm:col-span-2"><input type="file" accept="image/*" onChange={attach} /></Field>
        {bug.screenshot && (
          <div className="sm:col-span-2">
            <img src={bug.screenshot} alt="Attached evidence" className="max-h-48 rounded-lg border" />
            <Button size="sm" variant="ghost" onClick={() => set('screenshot', undefined)}>Remove screenshot</Button>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save bug</Button>
        </div>
      </form>
    </Modal>
  );
}
