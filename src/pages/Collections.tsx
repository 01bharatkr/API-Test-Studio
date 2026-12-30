import { Download, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Confirm, EmptyState, Field, Modal, PageHeader } from '../components/common/ui';
import { exportCollection, importCollection } from '../services/postman';
import { useStore } from '../store/useStore';
import { download, uid } from '../utils';

export default function Collections() {
  const { collections, setCollections, toast } = useStore();
  const navigate = useNavigate();
  const [naming, setNaming] = useState<{ id?: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<{ col: string; req?: string; label: string } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = naming?.name.trim();
    if (!naming || !name) return;
    setCollections(naming.id
      ? collections.map((c) => (c.id === naming.id ? { ...c, name } : c))
      : [...collections, { id: uid('COL'), name, requests: [] }]);
    toast(naming.id ? 'Collection renamed' : 'Collection created');
    setNaming(null);
  };

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('File is larger than 2 MB');
      const { collection, skipped } = importCollection(await file.text());
      setCollections([...useStore.getState().collections, collection]);
      toast(`Imported ${collection.requests.length} request(s)${skipped.length ? `, skipped ${skipped.length}: ${skipped.slice(0, 2).join('; ')}` : ''}`, skipped.length ? 'info' : 'success');
    } catch (err) {
      toast(`Import failed: ${(err as Error).message}`, 'error');
    } finally { input.value = ''; }
  };

  const remove = () => {
    if (!removing) return;
    setCollections(removing.req
      ? collections.map((c) => (c.id === removing.col ? { ...c, requests: c.requests.filter((r) => r.id !== removing.req) } : c))
      : collections.filter((c) => c.id !== removing.col));
  };

  return (
    <>
      <PageHeader title="Collections" subtitle="Save requests from the Request Builder into a collection" actions={<>
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-blue-500 dark:border-slate-700">
          <Upload size={16} />Import Postman v2.1<input type="file" accept=".json,application/json" className="sr-only" onChange={importFile} />
        </label>
        <Button asChild variant="outline"><Link to="/builder">Add request</Link></Button>
        <Button onClick={() => setNaming({ name: '' })}><Plus size={16} />New collection</Button>
      </>} />
      {!collections.length && <Card><EmptyState title="No collections" hint="Create one or import a Postman file." /></Card>}
      <div className="space-y-4">
        {collections.map((c) => (
          <Card key={c.id} title={c.name} actions={<>
            <Button size="sm" variant="outline" onClick={() => download(`${c.name.replace(/[^\w -]/g, '') || 'collection'}.postman_collection.json`, exportCollection(c), 'application/json')}><Download size={14} />Export</Button>
            <Button size="icon" variant="ghost" aria-label={`Rename ${c.name}`} onClick={() => setNaming({ id: c.id, name: c.name })}><Pencil size={14} /></Button>
            <Button size="icon" variant="ghost" aria-label={`Delete ${c.name}`} onClick={() => setRemoving({ col: c.id, label: c.name })}><Trash2 size={14} /></Button>
          </>}>
            {!c.requests.length && <EmptyState title="Empty collection" />}
            {[...new Set(c.requests.map((r) => r.folder))].map((folder) => (
              <details key={folder} open className="mb-2">
                <summary className="cursor-pointer text-sm font-medium">{folder}</summary>
                <ul className="ml-4 mt-1">
                  {c.requests.filter((r) => r.folder === folder).map((r) => (
                    <li key={r.id} className="flex items-center gap-2 py-1 text-sm">
                      <span className="w-16 font-mono text-xs font-semibold text-blue-600">{r.request.method}</span>
                      <button className="flex-1 text-left hover:underline" onClick={() => navigate('/builder', { state: { request: r.request } })}>{r.name}</button>
                      <Button size="icon" variant="ghost" aria-label={`Delete request ${r.name}`} onClick={() => setRemoving({ col: c.id, req: r.id, label: r.name })}><Trash2 size={14} /></Button>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </Card>
        ))}
      </div>
      {naming && (
        <Modal open onClose={() => setNaming(null)} title={naming.id ? 'Rename collection' : 'New collection'}>
          <form onSubmit={submit} className="space-y-3">
            <Field label="Collection name"><input className="field" value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })} /></Field>
            <div className="flex justify-end"><Button type="submit" disabled={!naming.name.trim()}>Save</Button></div>
          </form>
        </Modal>
      )}
      <Confirm open={!!removing} title="Delete" message={`Delete "${removing?.label}"?`} action="Delete" onClose={() => setRemoving(null)} onConfirm={remove} />
    </>
  );
}
