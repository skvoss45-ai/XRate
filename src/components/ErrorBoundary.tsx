import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('X Rate ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] dark:bg-[#0B0E17] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-8 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-display font-bold text-[#101323] dark:text-white">
              X Rate ran into an issue
            </h1>
            <p className="mt-2 text-sm text-[#525B72] dark:text-slate-400">
              Please reload the page to restore your session.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Reload X Rate
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
