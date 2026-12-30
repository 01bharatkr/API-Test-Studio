import { Loader2, Save, Send, Square } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { ASSERTION_HELP, parseAssertions, stringifyAssertions } from '../components/common/assertionText';
import { KeyValueEditor } from '../components/common/KeyValueEditor';
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Select, Table, Tabs } from '../components/common/ui';
import { ResponseViewer } from '../components/response-viewer/ResponseViewer';
import { folderFor } from '../data/seed';
import { sendRequest } from '../services/apiClient';
import { runAssertion } from '../services/assertions';
import { useStore } from '../store/useStore';
import { METHODS, type APIRequest, type ApiResult, type AssertionResult, type HttpMethod } from '../types';
import { buildUrl, emptyRequest, jsonError, prettyJson, stripSecrets, uid } from '../utils';

export default function APIRequestBuilder() {
  const location = useLocation();
  const loaded = (location.state as { request?: APIRequest } | null)?.request;
  const [req, setReq] = useState<APIRequest>(() => loaded ?? emptyRequest('GET', '/posts/1'));
  const [tests, setTests] = useState(() => stringifyAssertions([{ type: 'status', expected: 200 }, { type: 'json' }]));
  const [result, setResult] = useState<ApiResult | null>(null);
  const [checks, setChecks] = useState<AssertionResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const { settings, logRequest, collections, setCollections, toast } = useStore();

  useEffect(() => () => abort.current?.abort(), []);
  const set = (patch: Partial<APIRequest>) => setReq((r) => ({ ...r, ...patch }));
  const bodyProblem = req.method !== 'GET' ? jsonError(req.body) : null;
  const assertions = parseAssertions(tests);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try { buildUrl(req.url, req.params, settings.baseUrl); } catch (err) { setError((err as Error).message); return; }
    if (bodyProblem) { setError(`Request body is not valid JSON: ${bodyProblem}`); return; }
    if (assertions.error) { setError(`Tests tab: ${assertions.error}`); return; }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true); setResult(null); setChecks([]);
    const res = await sendRequest(req, { baseUrl: settings.baseUrl, timeoutMs: settings.timeoutMs, signal: controller.signal });
    if (abort.current !== controller) return; // superseded by a newer request
    setBusy(false);
    setResult(res);
    if (res.ok) {
      setChecks(assertions.value.map((a) => runAssertion(res.response, a)));
      logRequest({ method: req.method, url: res.response.url, statusCode: res.response.status, timeMs: res.response.timeMs });
    } else if (res.kind !== 'cancelled') {
      logRequest({ method: req.method, url: req.url, statusCode: null, timeMs: res.timeMs, error: res.message });
    }
  };

  return (
    <>
      <PageHeader title="Request Builder" subtitle={`Relative URLs are resolved against ${settings.baseUrl}`} />
      <Card className="mb-4">
        <form onSubmit={send} noValidate className="mb-3 flex flex-wrap gap-2">
          <Select label="HTTP method" value={req.method} options={METHODS} onChange={(v) => set({ method: v as HttpMethod })} className="font-mono font-semibold" />
          <input aria-label="Request URL" className="field min-w-48 flex-1 font-mono" value={req.url} onChange={(e) => set({ url: e.target.value })} placeholder="/posts/1 or https://…" />
          {busy
            ? <Button variant="danger" onClick={() => abort.current?.abort()}><Square size={14} />Cancel</Button>
            : <Button type="submit"><Send size={14} />Send</Button>}
          <Button variant="outline" onClick={() => setSaving(true)}><Save size={14} />Save</Button>
        </form>
        {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
        <Tabs tabs={[
          { id: 'params', label: 'Query Parameters', content: <KeyValueEditor label="parameter" rows={req.params} onChange={(params) => set({ params })} /> },
          { id: 'headers', label: 'Headers', content: <KeyValueEditor label="header" rows={req.headers} onChange={(headers) => set({ headers })} /> },
          {
            id: 'auth', label: 'Authorization', content: (
              <div className="max-w-md space-y-2">
                <Select label="Authorization type" value={req.auth.type} options={['none', 'bearer', 'basic']} onChange={(v) => set({ auth: { type: v as APIRequest['auth']['type'] } })} />
                {req.auth.type === 'bearer' && <Field label="Token"><input type="password" autoComplete="off" className="field" value={req.auth.token ?? ''} onChange={(e) => set({ auth: { ...req.auth, token: e.target.value } })} /></Field>}
                {req.auth.type === 'basic' && <>
                  <Field label="Username"><input autoComplete="off" className="field" value={req.auth.username ?? ''} onChange={(e) => set({ auth: { ...req.auth, username: e.target.value } })} /></Field>
                  <Field label="Password"><input type="password" autoComplete="off" className="field" value={req.auth.password ?? ''} onChange={(e) => set({ auth: { ...req.auth, password: e.target.value } })} /></Field>
                </>}
                <p className="text-xs text-slate-500">JSONPlaceholder needs no authentication. Credentials are never saved.</p>
              </div>
            ),
          },
          {
            id: 'body', label: 'Body', content: (
              <div>
                <textarea aria-label="JSON request body" className="field font-mono" rows={8} value={req.body} onChange={(e) => set({ body: e.target.value })} placeholder='{ "title": "Hello", "userId": 1 }' />
                <div className="mt-2 flex items-center gap-3">
                  <Button size="sm" variant="outline" disabled={!req.body.trim() || !!bodyProblem} onClick={() => set({ body: prettyJson(req.body) })}>Format JSON</Button>
                  {req.method === 'GET' ? <span className="text-xs text-slate-500">GET requests are sent without a body.</span>
                    : bodyProblem && <span className="text-xs text-red-600">{bodyProblem}</span>}
                </div>
              </div>
            ),
          },
          {
            id: 'tests', label: 'Tests', content: (
              <div>
                <textarea aria-label="Test assertions" className="field font-mono" rows={8} value={tests} onChange={(e) => setTests(e.target.value)} />
                {assertions.error && <p className="text-xs text-red-600">{assertions.error}</p>}
                <p className="mt-2 text-xs text-slate-500">{ASSERTION_HELP} Assertions are declarative data: no scripts are executed, which is also why there is no pre-request script tab.</p>
              </div>
            ),
          },
        ]} />
      </Card>
      <Card title="Response">
        {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" />Waiting for response…</p>}
        {!busy && !result && <EmptyState title="No response yet" hint="Send a request to see the status, timing, headers and body." />}
        {result && !result.ok && <div role="alert" className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200"><b>{result.kind === 'cancelled' ? 'Cancelled' : 'Request error'}:</b> {result.message}</div>}
        {result?.ok && <>
          <ResponseViewer response={result.response} />
          {checks.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-1 font-semibold">Test results</h3>
              <Table head={['Result', 'Assertion', 'Expected', 'Actual']}>
                {checks.map((a, i) => <tr key={i}><td><Badge value={a.result} /></td><td>{a.name}</td><td className="break-all">{a.expected}</td><td className="break-all">{a.actual}</td></tr>)}
              </Table>
            </div>
          )}
        </>}
      </Card>
      {saving && <SaveDialog req={req} onClose={() => setSaving(false)} onSave={(colId, name) => {
        setCollections(collections.map((c) => (c.id === colId
          ? { ...c, requests: [...c.requests, { id: uid('REQ'), name, folder: folderFor(req.method), request: stripSecrets(req) }] }
          : c)));
        toast('Request saved to collection');
      }} />}
    </>
  );
}

function SaveDialog({ req, onClose, onSave }: { req: APIRequest; onClose: () => void; onSave: (collectionId: string, name: string) => void }) {
  const collections = useStore((s) => s.collections);
  const [name, setName] = useState(`${req.method} ${req.url}`);
  const [target, setTarget] = useState(collections[0]?.id ?? '');
  return (
    <Modal open onClose={onClose} title="Save request">
      {collections.length === 0 ? <p className="text-sm">Create a collection on the Collections page first.</p> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onSave(target, name.trim()); onClose(); } }}>
          <Field label="Request name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label="Collection">
            <select className="field" value={target} onChange={(e) => setTarget(e.target.value)}>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <div className="flex justify-end"><Button type="submit" disabled={!name.trim()}>Save request</Button></div>
        </form>
      )}
    </Modal>
  );
}
