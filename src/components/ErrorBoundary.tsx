import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { clearDraft } from '../utils/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error is handled cleanly via recovery UI; avoid noisy console errors
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  handleResetAndReload = () => {
    clearDraft();
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-50 px-4 py-16 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div
          role="alert"
          className="mx-auto max-w-lg rounded-2xl border border-rose-300 bg-white p-6 shadow-sm dark:border-rose-800 dark:bg-slate-900"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Something went wrong in BriefReady
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Your session encountered an unexpected error. You can try recovering or reset the
                saved browser draft.
              </p>
              {this.state.message && (
                <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {this.state.message}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={this.handleRecover}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  Try again
                </button>
                <button
                  type="button"
                  onClick={this.handleResetAndReload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-rose-600"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset draft &amp; reload</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
