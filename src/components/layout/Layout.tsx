import { Bug, ClipboardList, FileBarChart, FlaskConical, FolderTree, LayoutDashboard, Menu, Moon, PlayCircle, Send, Settings, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useStore } from '../../store/useStore';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { RunProgress } from '../common/RunControls';
import { Button, cn } from '../common/ui';

const NAV = [
  ['/', 'Dashboard', LayoutDashboard], ['/builder', 'Request Builder', Send], ['/test-cases', 'Test Cases', ClipboardList],
  ['/execution', 'Test Execution', PlayCircle], ['/bugs', 'Bug Reports', Bug], ['/collections', 'Collections', FolderTree],
  ['/reports', 'Reports', FileBarChart], ['/settings', 'Settings', Settings],
] as const;

export function Layout() {
  const [open, setOpen] = useState(false);
  const theme = useStore((s) => s.settings.theme);
  const update = useStore((s) => s.updateSettings);
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismiss);
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2 p-4">
          <FlaskConical className="text-blue-600" />
          <span className="font-bold">API Test Studio</span>
          <Button variant="ghost" size="icon" className="ml-auto" aria-label="Toggle theme" onClick={() => update({ theme: theme === 'dark' ? 'light' : 'dark' })}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </Button>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </Button>
        </div>
        <nav aria-label="Main" className={cn('px-2 pb-3 lg:block', !open && 'hidden')}>
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}
              className={({ isActive }) => cn('mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm', isActive ? 'bg-blue-50 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'hover:bg-slate-100 dark:hover:bg-slate-800')}>
              <Icon size={16} />{label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 lg:p-6">
        <RunProgress />
        <ErrorBoundary key={pathname}><Outlet /></ErrorBoundary>
        <footer className="mt-8 text-xs text-slate-500">
          JSONPlaceholder is a mock REST API. POST, PUT, PATCH and DELETE return realistic responses but never change server data.
        </footer>
      </main>
      <div className="fixed bottom-4 right-4 z-[60] w-72 space-y-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn('flex items-start gap-2 rounded-lg px-3 py-2 text-sm text-white shadow-lg', t.tone === 'success' ? 'bg-green-700' : t.tone === 'error' ? 'bg-red-700' : 'bg-blue-700')}>
            <span className="flex-1">{t.message}</span>
            <button aria-label="Dismiss notification" onClick={() => dismiss(t.id)}><X size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
