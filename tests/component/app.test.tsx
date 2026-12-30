import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import APIRequestBuilder from '../../src/pages/APIRequestBuilder';
import Dashboard from '../../src/pages/Dashboard';
import TestCases from '../../src/pages/TestCases';
import { defaultData } from '../../src/services/storageService';
import { useStore } from '../../src/store/useStore';

beforeEach(() => useStore.getState().replaceData(defaultData()));
const show = (el: React.ReactElement) => render(<MemoryRouter>{el}</MemoryRouter>);

describe('UI', () => {
  it('shows an empty state before any run', () => {
    show(<Dashboard />);
    expect(screen.getByText('No tests have been executed yet')).toBeInTheDocument();
    expect(screen.getByTestId('stat-Pass percentage')).toHaveTextContent('—');
  });
  it('sends a request and shows real status and assertion results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"id":1}', { status: 404, statusText: 'Not Found' })));
    show(<APIRequestBuilder />);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('404 Not Found')).toBeInTheDocument();
    expect(screen.getByText('FAIL')).toBeInTheDocument();
    expect(useStore.getState().requestLog).toHaveLength(1);
  });
  it('validates the URL', async () => {
    show(<APIRequestBuilder />);
    const url = screen.getByLabelText('Request URL');
    await userEvent.clear(url);
    await userEvent.type(url, 'not-a-url');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('alert')).toHaveTextContent('URL must start with');
  });
  it('rejects a duplicate test case ID', async () => {
    show(<TestCases />);
    await userEvent.click(screen.getByRole('button', { name: 'New test case' }));
    const id = screen.getByLabelText('Test Case ID');
    await userEvent.clear(id);
    await userEvent.type(id, 'TC-001');
    await userEvent.type(screen.getByLabelText('Test scenario'), 'dup');
    await userEvent.click(screen.getByRole('button', { name: 'Save test case' }));
    expect(screen.getByRole('alert')).toHaveTextContent('already exists');
  });
});
