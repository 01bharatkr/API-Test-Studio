import type { ReactNode } from 'react';

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

/** Syntax highlighting with React text nodes only, so response content is never injected as HTML. */
export function highlightJson(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const [whole, str, colon, keyword] = m;
    const color = str ? (colon ? 'text-blue-700 dark:text-blue-300' : 'text-green-700 dark:text-green-300')
      : keyword ? 'text-purple-700 dark:text-purple-300' : 'text-orange-700 dark:text-orange-300';
    out.push(text.slice(last, m.index), <span key={m.index} className={color}>{str ?? whole}</span>, colon ?? '');
    last = m.index + whole.length;
  }
  out.push(text.slice(last));
  return out;
}

export function CodeBlock({ text }: { text: string }) {
  return (
    <pre className="max-h-96 overflow-auto rounded-lg bg-slate-100 p-3 text-xs leading-5 dark:bg-slate-950" tabIndex={0}>
      {!text ? '(empty)' : text.length > 100000 ? text : highlightJson(text)}
    </pre>
  );
}
