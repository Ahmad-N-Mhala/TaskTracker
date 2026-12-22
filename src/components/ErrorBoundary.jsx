import React from 'react';
import { AlertTriangle, RotateCcw, Home, RefreshCw } from 'lucide-react';

/**
 * Catches unexpected React render/lifecycle errors and displays an actionable
 * recovery screen instead of a blank page.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('UI ErrorBoundary caught an error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message = this.state.error?.message || 'An unexpected error occurred while rendering this view.';

    return (
      <div className="min-h-[360px] w-full flex items-center justify-center p-6 bg-[#F4F5F7]">
        <div className="w-full max-w-lg bg-white border border-[#DFE1E6] rounded-[8px] shadow-lg p-6 space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-full bg-[#FFEBE6] text-[#DE350B] flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold text-[#172B4D]">
                {this.props.title || 'Something went wrong'}
              </h2>
              <p className="text-[13px] text-[#5E6C84] mt-0.5">
                An unexpected error occurred. You can retry or return to the home view.
              </p>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] border border-[#FF8F73] text-[#BF2600] text-[12.5px] font-mono break-words">
            {message}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-3.5 py-1.5 rounded-[4px] text-[13px] font-medium bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#172B4D] border border-[#DFE1E6] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={14} />
              Try again
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="px-3.5 py-1.5 rounded-[4px] text-[13px] font-medium bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#172B4D] border border-[#DFE1E6] flex items-center gap-1.5 cursor-pointer"
            >
              <Home size={14} />
              Go Home
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} />
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
