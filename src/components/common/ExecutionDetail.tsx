import { Bug } from 'lucide-react';
import { useState } from 'react';
import type { TestExecution } from '../../types';
import { formatBytes, formatDate, prettyJson } from '../../utils';
import { CodeBlock } from '../response-viewer/JsonView';
import { HeadersTable } from '../response-viewer/ResponseViewer';
import { BugForm } from './BugForm';
import { bugFromExecution } from './bugDefaults';
import { Badge, Button, Modal, Table, Tabs } from './ui';

export function ExecutionDetail({ execution: e, onClose }: { execution: TestExecution; onClose: () => void }) {
  const [filing, setFiling] = useState(false);
  if (filing) return <BugForm bug={bugFromExecution(e)} onClose={() => setFiling(false)} onSaved={onClose} />;
  return (
    <Modal open wide onClose={onClose} title={`${e.testCaseId}: ${e.scenario}`}>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <Badge value={e.status} />
        <span className="break-all font-mono">{e.method} {e.endpoint}</span>
        <span>HTTP {e.statusCode ?? '-'}</span><span>{e.timeMs} ms</span><span>{formatBytes(e.sizeBytes)}</span>
        <span className="text-slate-500">{formatDate(e.executedAt)} · {e.id}</span>
      </div>
      <dl className="mb-3 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-slate-500">Expected result</dt><dd>{e.expectedResult}</dd></div>
        <div><dt className="text-xs text-slate-500">Actual result</dt><dd className="break-words">{e.actualResult}</dd></div>
      </dl>
      <Tabs tabs={[
        {
          id: 'assertions', label: `Assertions (${e.assertions.length})`,
          content: e.assertions.length ? (
            <Table head={['Result', 'Assertion', 'Expected', 'Actual']}>
              {e.assertions.map((a, i) => (
                <tr key={i}><td><Badge value={a.result} /></td><td>{a.name}{a.error && <p className="text-xs text-red-600">{a.error}</p>}</td><td className="break-all">{a.expected}</td><td className="break-all">{a.actual}</td></tr>
              ))}
            </Table>
          ) : <p className="text-sm">No assertions were evaluated.</p>,
        },
        { id: 'body', label: 'Actual response', content: <CodeBlock text={prettyJson(e.responseBody)} /> },
        { id: 'request', label: 'Request body', content: <CodeBlock text={e.requestBody} /> },
        { id: 'headers', label: 'Headers', content: <HeadersTable headers={e.responseHeaders} /> },
      ]} />
      {e.status === 'Fail' && (
        <div className="mt-3 flex justify-end"><Button variant="danger" onClick={() => setFiling(true)}><Bug size={16} />Create bug report</Button></div>
      )}
    </Modal>
  );
}
