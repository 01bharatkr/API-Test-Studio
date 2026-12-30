import { useState, type FormEvent } from 'react';
import { useStore } from '../../store/useStore';
import { CATEGORIES, METHODS, type HttpMethod, type TestCase } from '../../types';
import { ASSERTION_HELP, parseAssertions, stringifyAssertions } from './assertionText';
import { Button, Field, Modal, Select } from './ui';

export function TestCaseForm({ testCase, originalId, onClose }: { testCase: TestCase; originalId?: string; onClose: () => void }) {
  const [tc, setTc] = useState(testCase);
  const [assertions, setAssertions] = useState(stringifyAssertions(testCase.assertions));
  const [error, setError] = useState('');
  const save = useStore((s) => s.saveTestCase);
  const toast = useStore((s) => s.toast);
  const set = <K extends keyof TestCase>(k: K, v: TestCase[K]) => setTc((t) => ({ ...t, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseAssertions(assertions);
    if (parsed.error) return setError(parsed.error);
    if (!parsed.value.length) return setError('Add at least one assertion, otherwise the case cannot pass or fail');
    if (!tc.request.url.trim()) return setError('Request URL is required');
    const body = tc.testData === 'None' ? '' : tc.request.body;
    const problem = save({ ...tc, assertions: parsed.value, request: { ...tc.request, body } }, originalId);
    if (problem) return setError(problem);
    toast(originalId ? 'Test case updated' : 'Test case created');
    onClose();
  };

  const area = (label: string, k: 'preconditions' | 'steps' | 'expectedResult') => (
    <Field label={label} className="sm:col-span-2"><textarea className="field" rows={k === 'steps' ? 3 : 2} value={tc[k]} onChange={(e) => set(k, e.target.value)} /></Field>
  );

  return (
    <Modal open wide onClose={onClose} title={originalId ? `Edit ${originalId}` : 'New test case'} description={originalId ? 'Saving resets the status to Not Run.' : undefined}>
      <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
        <Field label="Test Case ID"><input className="field" value={tc.id} onChange={(e) => set('id', e.target.value)} /></Field>
        <Field label="Module"><input className="field" value={tc.module} onChange={(e) => set('module', e.target.value)} /></Field>
        <Field label="Test scenario" className="sm:col-span-2"><input className="field" value={tc.scenario} onChange={(e) => set('scenario', e.target.value)} /></Field>
        <div className="flex gap-2 sm:col-span-2">
          <Select label="Category" value={tc.category} options={CATEGORIES} onChange={(v) => set('category', v as TestCase['category'])} />
          <Select label="Priority" value={tc.priority} options={['High', 'Medium', 'Low']} onChange={(v) => set('priority', v as TestCase['priority'])} />
        </div>
        <div className="flex gap-2 sm:col-span-2">
          <Select label="HTTP method" value={tc.request.method} options={METHODS} onChange={(v) => set('request', { ...tc.request, method: v as HttpMethod })} />
          <input aria-label="Request URL" className="field font-mono" value={tc.request.url} onChange={(e) => set('request', { ...tc.request, url: e.target.value })} />
        </div>
        <Field label="Test data (JSON request body, leave blank for none)" className="sm:col-span-2">
          <textarea className="field font-mono" rows={4} value={tc.request.body} onChange={(e) => setTc((t) => ({ ...t, testData: e.target.value || 'None', request: { ...t.request, body: e.target.value } }))} />
        </Field>
        {area('Preconditions', 'preconditions')}
        {area('Test steps', 'steps')}
        {area('Expected result', 'expectedResult')}
        <Field label="Assertions (JSON)" className="sm:col-span-2"><textarea className="field font-mono" rows={6} value={assertions} onChange={(e) => setAssertions(e.target.value)} /></Field>
        <p className="text-xs text-slate-500 sm:col-span-2">{ASSERTION_HELP}</p>
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit">Save test case</Button></div>
      </form>
    </Modal>
  );
}
