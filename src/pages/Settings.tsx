import { Download, Upload } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Button, Card, Confirm, Field, PageHeader, Select } from '../components/common/ui';
import { parseData } from '../services/storageService';
import { selectData, useStore } from '../store/useStore';
import type { AppData } from '../types';
import { download, localDay } from '../utils';

export default function SettingsPage() {
  const { settings, updateSettings, clearHistory, resetDemo, replaceData, toast, running } = useStore();
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl);
  const [timeout, setTimeoutValue] = useState(String(settings.timeoutMs));
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<'clear' | 'reset' | null>(null);
  const [incoming, setIncoming] = useState<{ data: AppData; dropped: number } | null>(null);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const t = Number(timeout);
    let ok = false;
    try { ok = /^https?:$/.test(new URL(baseUrl).protocol) && !/\s/.test(baseUrl); } catch { ok = false; }
    if (!ok) return setError('Base URL must be a valid http(s) URL');
    if (!Number.isInteger(t) || t < 100 || t > 120000) return setError('Timeout must be a whole number from 100 to 120000 ms');
    setError('');
    updateSettings({ baseUrl: baseUrl.replace(/\/+$/, ''), timeoutMs: t });
    toast('Settings saved');
  };

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 10_000_000) throw new Error('File is larger than 10 MB');
      setIncoming(parseData(JSON.parse(await file.text())));
    } catch (err) {
      toast(`Import failed: ${(err as Error).message}`, 'error');
    } finally { input.value = ''; }
  };

  const reload = () => { const s = useStore.getState().settings; setBaseUrl(s.baseUrl); setTimeoutValue(String(s.timeoutMs)); };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="API configuration">
          <form onSubmit={save} noValidate className="space-y-3">
            <Field label="API base URL"><input className="field" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} /></Field>
            <Field label="Request timeout (ms)"><input type="number" className="field" value={timeout} onChange={(e) => setTimeoutValue(e.target.value)} /></Field>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <Button type="submit">Save settings</Button>
          </form>
        </Card>
        <Card title="Appearance">
          <Field label="Theme"><Select label="Theme" value={settings.theme} options={['light', 'dark']} onChange={(v) => updateSettings({ theme: v as 'light' | 'dark' })} /></Field>
        </Card>
        <Card title="Application data">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => download(`api-test-studio-data-${localDay(new Date().toISOString())}.json`, JSON.stringify(selectData(useStore.getState()), null, 2), 'application/json')}><Download size={16} />Export data</Button>
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-blue-500 dark:border-slate-700">
              <Upload size={16} />Import data<input type="file" accept=".json,application/json" className="sr-only" onChange={importFile} />
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-500">Data lives only in this browser. Passwords and tokens are never stored.</p>
        </Card>
        <Card title="Danger zone">
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={!!running} onClick={() => setConfirm('clear')}>Clear execution history</Button>
            <Button variant="outline" disabled={!!running} onClick={() => setConfirm('reset')}>Reset demo configuration</Button>
          </div>
        </Card>
      </div>
      <Confirm open={confirm === 'clear'} title="Clear execution history" message="Deletes all executions and the request log, and sets every test case to Not Run. Bugs are kept." action="Clear history" onClose={() => setConfirm(null)} onConfirm={() => { clearHistory(); toast('History cleared'); }} />
      <Confirm open={confirm === 'reset'} title="Reset demo configuration" message="Replaces test cases, collections and API settings with the defaults. Your custom ones will be lost. History and bugs are kept." action="Reset" onClose={() => setConfirm(null)} onConfirm={() => { resetDemo(); reload(); toast('Demo configuration restored'); }} />
      <Confirm open={!!incoming} title="Replace application data?" message={`This replaces all current data with ${incoming?.data.testCases.length ?? 0} test cases, ${incoming?.data.executions.length ?? 0} executions and ${incoming?.data.bugs.length ?? 0} bugs from the file.${incoming?.dropped ? ` ${incoming.dropped} invalid record(s) will be skipped.` : ''}`} action="Replace data" onClose={() => setIncoming(null)} onConfirm={() => { if (incoming) { replaceData(incoming.data); reload(); toast('Data imported'); } }} />
    </>
  );
}
