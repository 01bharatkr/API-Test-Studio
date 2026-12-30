import { create } from 'zustand';
import { DEFAULT_SETTINGS } from '../data/seed';
import { defaultData, loadData, saveData } from '../services/storageService';
import { executeTestCase } from '../services/testRunner';
import type { AppData, BugReport, Collection, RequestLog, Settings, TestCase, TestExecution } from '../types';
import { nextId, uid } from '../utils';

export interface Toast { id: string; message: string; tone: 'success' | 'error' | 'info' }
const MAX_EXECUTIONS = 500;
const MAX_LOG = 500;

interface State extends AppData {
  toasts: Toast[];
  running: { done: number; total: number } | null;
  toast: (message: string, tone?: Toast['tone']) => void;
  dismiss: (id: string) => void;
  runTests: (ids: string[]) => Promise<TestExecution[]>;
  cancelRun: () => void;
  logRequest: (entry: Omit<RequestLog, 'id' | 'at'>) => void;
  saveTestCase: (tc: TestCase, originalId?: string) => string | null;
  deleteTestCase: (id: string) => void;
  saveBug: (bug: BugReport) => void;
  deleteBug: (id: string) => void;
  setCollections: (collections: Collection[]) => void;
  updateSettings: (s: Partial<Settings>) => void;
  clearHistory: () => void;
  resetDemo: () => void;
  replaceData: (data: AppData) => void;
}

const initial = loadData();
let controller: AbortController | null = null;

export const useStore = create<State>()((set, get) => ({
  ...initial.data,
  toasts: initial.warning ? [{ id: 'load', message: initial.warning, tone: 'error' }] : [],
  running: null,

  toast: (message, tone = 'success') => {
    const id = uid('T');
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => get().dismiss(id), 5000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  runTests: async (ids) => {
    if (get().running) { get().toast('A test run is already in progress', 'info'); return []; }
    const queue = get().testCases.filter((t) => ids.includes(t.id));
    if (!queue.length) return [];
    controller = new AbortController();
    const { signal } = controller;
    const results: TestExecution[] = [];
    set({ running: { done: 0, total: queue.length } });
    try {
      for (const tc of queue) {
        if (signal.aborted) break;
        const { baseUrl, timeoutMs } = get().settings;
        const exec = await executeTestCase(tc, { baseUrl, timeoutMs, signal });
        if (!exec || signal.aborted) break;
        results.push(exec);
        get().logRequest({
          method: exec.method, url: exec.endpoint, statusCode: exec.statusCode, timeMs: exec.timeMs,
          ...(exec.statusCode === null ? { error: exec.actualResult } : {}),
        });
        set((s) => ({
          executions: [exec, ...s.executions].slice(0, MAX_EXECUTIONS),
          testCases: s.testCases.map((t) => (t.id === tc.id ? { ...t, status: exec.status, actualResult: exec.actualResult } : t)),
          running: { done: results.length, total: queue.length },
        }));
      }
    } finally {
      const cancelled = signal.aborted;
      set({ running: null });
      const n = (s: string) => results.filter((r) => r.status === s).length;
      get().toast(
        `${cancelled ? 'Run cancelled. ' : ''}${n('Pass')} passed, ${n('Fail')} failed, ${n('Blocked')} blocked`,
        n('Fail') || n('Blocked') ? 'info' : 'success',
      );
    }
    return results;
  },
  cancelRun: () => controller?.abort(),

  logRequest: (entry) =>
    set((s) => ({ requestLog: [{ ...entry, id: uid('LOG'), at: new Date().toISOString() }, ...s.requestLog].slice(0, MAX_LOG) })),

  saveTestCase: (tc, originalId) => {
    const id = tc.id.trim();
    if (!id || !tc.scenario.trim()) return 'Test Case ID and Scenario are required';
    if (get().testCases.some((t) => t.id.toLowerCase() === id.toLowerCase() && t.id !== originalId)) {
      return `Test Case ID ${id} already exists`;
    }
    // Editing invalidates the old verdict: the new definition has not been run.
    const next: TestCase = { ...tc, id, status: 'Not Run', actualResult: '' };
    set((s) => ({
      testCases: originalId ? s.testCases.map((t) => (t.id === originalId ? next : t)) : [...s.testCases, next],
    }));
    return null;
  },
  deleteTestCase: (id) => set((s) => ({ testCases: s.testCases.filter((t) => t.id !== id) })),

  saveBug: (bug) =>
    set((s) => {
      if (bug.id) return { bugs: s.bugs.map((b) => (b.id === bug.id ? bug : b)) };
      return { bugs: [{ ...bug, id: nextId('BUG', s.bugs.map((b) => b.id)) }, ...s.bugs] };
    }),
  deleteBug: (id) => set((s) => ({ bugs: s.bugs.filter((b) => b.id !== id) })),

  setCollections: (collections) => set({ collections }),
  updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  clearHistory: () =>
    set((s) => ({
      executions: [], requestLog: [],
      testCases: s.testCases.map((t) => ({ ...t, status: 'Not Run', actualResult: '' })),
    })),
  resetDemo: () =>
    set((s) => {
      const d = defaultData();
      return { testCases: d.testCases, collections: d.collections, settings: { ...DEFAULT_SETTINGS, theme: s.settings.theme } };
    }),
  replaceData: (data) => { controller?.abort(); set({ ...data }); },
}));

export const selectData = (s: State): AppData => ({
  testCases: s.testCases, executions: s.executions, bugs: s.bugs,
  collections: s.collections, requestLog: s.requestLog, settings: s.settings,
});

let storageWarned = false;
useStore.subscribe((s, prev) => {
  const changed = (['testCases', 'executions', 'bugs', 'collections', 'requestLog', 'settings'] as const).some((k) => s[k] !== prev[k]);
  if (changed && !saveData(selectData(s)) && !storageWarned) {
    storageWarned = true;
    s.toast('Could not save to browser storage (full or blocked). Export your data from Settings.', 'error');
  }
});
