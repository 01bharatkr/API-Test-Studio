import { Loader2, Square } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { Button } from './ui';

export function RunProgress() {
  const running = useStore((s) => s.running);
  const cancel = useStore((s) => s.cancelRun);
  if (!running) return null;
  return (
    <div role="status" className="mb-3 flex items-center gap-3 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">
      <Loader2 size={16} className="animate-spin" />
      Running tests: {running.done} of {running.total} complete
      <progress className="h-2 flex-1" value={running.done} max={running.total} />
      <Button size="sm" variant="outline" onClick={cancel}><Square size={12} />Stop</Button>
    </div>
  );
}
