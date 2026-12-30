import type { AppData } from '../types';

export function summarize(d: AppData) {
  const count = (s: string) => d.testCases.filter((t) => t.status === s).length;
  const passed = count('Pass'), failed = count('Fail'), blocked = count('Blocked'), notRun = count('Not Run');
  const times = [...d.requestLog.filter((l) => l.statusCode !== null).map((l) => l.timeMs)];
  return {
    total: d.testCases.length, passed, failed, blocked, notRun,
    // Blocked and Not Run cases have no verdict, so they are excluded.
    passRate: passed + failed ? Math.round((passed / (passed + failed)) * 1000) / 10 : null,
    requests: d.requestLog.length,
    avgTime: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    bugs: d.bugs.length,
    openBugs: d.bugs.filter((b) => !['Closed', 'Rejected'].includes(b.status)).length,
  };
}
