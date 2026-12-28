import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { PendingConfirmationState } from '../types.ts';

interface Props {
  pending: PendingConfirmationState | null;
  onClose: () => void;
}

export function SovereignConfirmModal({ pending, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setBusy(false);
  }, [pending]);

  useEffect(() => {
    if (!pending) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pending, busy, onClose]);

  if (!pending) return null;

  const handleAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sovereign-confirm-title"
    >
      <div className="w-full max-w-xl bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#D97706] text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Sovereign Confirmation Required</span>
            </div>
            <h2
              id="sovereign-confirm-title"
              className="text-lg font-semibold text-[#F3F4F6]"
            >
              {pending.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleAction(pending.onReject)}
            disabled={busy}
            className="p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6] rounded-md transition-colors disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#D1D5DB] leading-relaxed">{pending.reason}</p>

        <div className="grid grid-cols-3 gap-4 py-3 border-y border-[#1F2937] text-xs">
          <div>
            <div className="text-[#9CA3AF]">Tool</div>
            <div className="font-mono text-[#F3F4F6] mt-0.5 truncate">{pending.toolName}</div>
          </div>
          <div>
            <div className="text-[#9CA3AF]">Target Mode</div>
            <div className="font-mono text-[#F3F4F6] mt-0.5 truncate">{pending.proposedMode}</div>
          </div>
          <div>
            <div className="text-[#9CA3AF]">Confidence</div>
            <div className="font-mono tabular-nums text-[#F3F4F6] mt-0.5">
              {pending.confidence.toFixed(3)}
            </div>
          </div>
        </div>

        {pending.staleHabitRisk && (
          <p className="text-xs text-[#D97706]">
            Review notice: phrasing contains absolute terms or a short expansion that may lock a stale habit prior.
          </p>
        )}

        <div className="space-y-1.5">
          <div className="text-xs text-[#9CA3AF]">Proposed arguments</div>
          <pre className="p-3 bg-[#0B1120] border border-[#1F2937] rounded-md text-xs font-mono text-[#E5E7EB] overflow-auto max-h-48 whitespace-pre-wrap break-words">
            {JSON.stringify(pending.details, null, 2)}
          </pre>
        </div>

        {error && <p className="text-xs text-[#DC2626]">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction(pending.onReject)}
            className="px-4 py-2 text-sm font-medium text-[#D1D5DB] hover:text-white border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            Reject
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAction(pending.onConfirm)}
            className="px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {busy ? 'Applying...' : 'Confirm & Commit'}
          </button>
        </div>
      </div>
    </div>
  );
}
