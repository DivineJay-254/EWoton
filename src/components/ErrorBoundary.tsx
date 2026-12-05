import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let readableMessage = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed.error) {
          readableMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
        }
      } catch {
        // Keep original message
      }

      return (
        <div className="min-h-screen bg-[#090909] text-[#F1EEE8] flex items-center justify-center px-6">
          <div className="max-w-lg w-full border border-[#57504A]/40 bg-[#171717] p-8 space-y-5">
            <p className="text-xs tracking-[0.22em] uppercase text-[#A88B62]">EWOTON Platform</p>
            <h1 className="font-serif text-3xl text-[#F1EEE8]">Application Notice</h1>
            <p className="text-sm text-[#F1EEE8]/75 leading-relaxed">{readableMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#F1EEE8] transition-colors"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
