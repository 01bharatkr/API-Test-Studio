import { Copy } from 'lucide-react';
import { useStore } from '../../store/useStore';
import type { APIResponse } from '../../types';
import { formatBytes, prettyJson } from '../../utils';
import { Badge, Button, Table, Tabs } from '../common/ui';
import { CodeBlock } from './JsonView';

export function HeadersTable({ headers }: { headers: Record<string, string> }) {
  const entries = Object.entries(headers);
  return (
    <>
      <Table head={['Header', 'Value']}>
        {entries.map(([k, v]) => <tr key={k}><td className="font-mono">{k}</td><td className="break-all">{v}</td></tr>)}
      </Table>
      <p className="mt-2 text-xs text-slate-500">
        {entries.length === 0 && 'No headers were readable. '}Browsers expose only CORS-permitted headers for cross-origin requests.
      </p>
    </>
  );
}

export function ResponseViewer({ response: r }: { response: APIResponse }) {
  const toast = useStore((s) => s.toast);
  const copy = async () => {
    try { await navigator.clipboard.writeText(r.rawBody); toast('Response copied'); }
    catch { toast('Clipboard is not available in this browser context', 'error'); }
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <Badge value={`${r.status} ${r.statusText}`.trim()} tone={r.status < 300 ? 'green' : r.status < 400 ? 'blue' : 'red'} />
        <span>Time: <b>{r.timeMs} ms</b></span>
        <span>Size: <b>{formatBytes(r.sizeBytes)}</b></span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={copy}><Copy size={14} />Copy response</Button>
      </div>
      {!r.rawBody && <p className="mb-2 text-sm text-yellow-700">The server returned an empty body.</p>}
      {r.rawBody && !r.isJson && <p className="mb-2 text-sm text-yellow-700">The body is not valid JSON.</p>}
      <Tabs tabs={[
        { id: 'pretty', label: 'Pretty', content: <CodeBlock text={prettyJson(r.rawBody)} /> },
        { id: 'raw', label: 'Raw', content: <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-950">{r.rawBody || '(empty)'}</pre> },
        { id: 'headers', label: 'Response headers', content: <HeadersTable headers={r.headers} /> },
      ]} />
    </div>
  );
}

