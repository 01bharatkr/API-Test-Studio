import { Plus, Trash2 } from 'lucide-react';
import type { KeyValue } from '../../types';
import { Button } from './ui';

export function KeyValueEditor({ label, rows, onChange }: { label: string; rows: KeyValue[]; onChange: (r: KeyValue[]) => void }) {
  const set = (i: number, patch: Partial<KeyValue>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="checkbox" aria-label={`Enable ${label} ${i + 1}`} checked={r.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} />
          <input className="field" aria-label={`${label} ${i + 1} key`} placeholder="Key" value={r.key} onChange={(e) => set(i, { key: e.target.value })} />
          <input className="field" aria-label={`${label} ${i + 1} value`} placeholder="Value" value={r.value} onChange={(e) => set(i, { value: e.target.value })} />
          <Button variant="ghost" size="icon" aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => onChange([...rows, { key: '', value: '', enabled: true }])}><Plus size={14} />Add {label}</Button>
    </div>
  );
}
