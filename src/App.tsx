import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import APIRequestBuilder from './pages/APIRequestBuilder';
import BugReports from './pages/BugReports';
import Collections from './pages/Collections';
import Dashboard from './pages/Dashboard';
import SettingsPage from './pages/Settings';
import TestCases from './pages/TestCases';
import TestExecutionPage from './pages/TestExecution';

const Reports = lazy(() => import('./pages/Reports'));

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="builder" element={<APIRequestBuilder />} />
          <Route path="test-cases" element={<TestCases />} />
          <Route path="execution" element={<TestExecutionPage />} />
          <Route path="bugs" element={<BugReports />} />
          <Route path="collections" element={<Collections />} />
          <Route path="reports" element={<Suspense fallback={<p role="status">Loading…</p>}><Reports /></Suspense>} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
