import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected interface error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      let readable = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error && parsed.operationType) {
          readable = `Operation "${parsed.operationType}" on "${parsed.path ?? 'unknown'}" failed: ${parsed.error}`;
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#0B1120] text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <h1 className="text-lg font-semibold text-[#F3F4F6]">Something went wrong</h1>
            <p className="text-sm text-[#9CA3AF] break-words">{readable}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors whitespace-nowrap"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
