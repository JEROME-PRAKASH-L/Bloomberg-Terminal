'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches render errors anywhere below it and presents a recoverable state
 * rather than a blank screen — important on a terminal where one bad widget
 * should never take down the workspace.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // In production this is where an observability client would be notified.
    console.error('[FinSphere] Render error', error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--down)]/40 bg-[var(--down-soft)]">
          <AlertTriangle className="h-5 w-5 text-[var(--down)]" aria-hidden />
        </div>
        <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Something went wrong</h2>
        <p className="max-w-md text-[12px] leading-relaxed text-[var(--text-tertiary)]">
          A component failed to render. The rest of the terminal is unaffected — you can retry this
          view or navigate elsewhere.
        </p>
        <code className="max-w-lg overflow-x-auto rounded bg-[var(--bg-panel-2)] px-2 py-1 text-[11px] text-[var(--text-tertiary)]">
          {this.state.error.message}
        </code>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="primary" onClick={this.reset} leftIcon={<RefreshCw className="h-3 w-3" />}>
            Retry
          </Button>
          <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>
            Reload terminal
          </Button>
        </div>
      </div>
    );
  }
}

/** Lighter-weight boundary for individual dashboard widgets. */
export class WidgetBoundary extends Component<{ children: ReactNode; name: string }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1.5 p-4 text-center">
        <AlertTriangle className="h-4 w-4 text-[var(--down)]" aria-hidden />
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          {this.props.name} failed to load
        </p>
        <Button size="xs" variant="ghost" onClick={() => this.setState({ error: null })}>
          Retry
        </Button>
      </div>
    );
  }
}
