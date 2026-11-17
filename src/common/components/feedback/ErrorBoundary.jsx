import { Component } from 'react';
import { ErrorState } from './ErrorState.jsx';

/**
 * Catches render errors below it and shows a recoverable failure instead of a blank page.
 * Data-fetch errors are normally handled where they occur (query `error` state); this is the last line of defence.
 */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (this.props.fallback) return this.props.fallback({ error, reset: this.reset });
    return (
      <main className="page-content">
        <ErrorState error={error} onRetry={this.reset} />
      </main>
    );
  }
}
