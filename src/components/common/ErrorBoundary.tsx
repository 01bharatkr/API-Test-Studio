import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="m-6 rounded-xl border border-red-300 p-6">
        <h1 className="text-lg font-semibold">Something went wrong on this page</h1>
        <p className="my-2 text-sm">{this.state.error.message}</p>
        <button className="rounded-lg border px-3 py-1" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}
