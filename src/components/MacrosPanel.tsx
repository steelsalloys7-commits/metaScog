import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, CheckCircle2 } from 'lucide-react';
import type { ShorthandMacroDoc } from '../types.ts';

interface Props {
  macros: ShorthandMacroDoc[];
  loading: boolean;
  onRequestCreateMacro: (input: {
    macroTrigger: string;
    biocomputerLevels: string;
    formalExpansion: string;
    defaultOperator: string;
  }) => Promise<void>;
  onRequestVerifyMacro: (macro: ShorthandMacroDoc) => Promise<void>;
  onDeleteMacro: (macroId: string) => Promise<void>;
}

type FilterMode = 'all' | 'verified' | 'pending';

export function MacrosPanel({
  macros,
  loading,
  onRequestCreateMacro,
  onRequestVerifyMacro,
  onDeleteMacro,
}: Props) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [macroTrigger, setMacroTrigger] = useState('');
  const [biocomputerLevels, setBiocomputerLevels] = useState('L6-L8');
  const [defaultOperator, setDefaultOperator] = useState('opacify_parameter');
  const [formalExpansion, setFormalExpansion] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return macros.filter((m) => {
      if (filter === 'verified' && !m.warrantVerified) return false;
      if (filter === 'pending' && m.warrantVerified) return false;
      if (!q) return true;
      return (
        m.macroTrigger.toLowerCase().includes(q) ||
        m.formalExpansion.toLowerCase().includes(q) ||
        m.defaultOperator.toLowerCase().includes(q)
      );
    });
  }, [macros, filter, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!macroTrigger.trim() || !formalExpansion.trim()) return;
    setSubmitting(true);
    try {
      await onRequestCreateMacro({
        macroTrigger: macroTrigger.trim(),
        biocomputerLevels: biocomputerLevels.trim() || 'L6-L8',
        formalExpansion: formalExpansion.trim(),
        defaultOperator: defaultOperator.trim() || 'opacify_parameter',
      });
      setMacroTrigger('');
      setFormalExpansion('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
          Shorthand Macro Vault
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Capture and verify conceptual shortcuts. Creation and warrant locking pass through Sovereign confirmation.
        </p>
      </div>

      {/* Create form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#F3F4F6]">Register New Macro</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[#9CA3AF]">Trigger phrase</span>
            <input
              type="text"
              required
              maxLength={120}
              value={macroTrigger}
              onChange={(e) => setMacroTrigger(e.target.value)}
              placeholder="e.g. Glass-Pane Lock"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs text-[#9CA3AF]">Biocomputer levels</span>
            <input
              type="text"
              maxLength={80}
              value={biocomputerLevels}
              onChange={(e) => setBiocomputerLevels(e.target.value)}
              placeholder="L6-L8"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs text-[#9CA3AF]">Default operator</span>
            <input
              type="text"
              maxLength={80}
              value={defaultOperator}
              onChange={(e) => setDefaultOperator(e.target.value)}
              placeholder="opacify_parameter"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs text-[#9CA3AF]">Formal expansion</span>
          <textarea
            rows={2}
            required
            maxLength={1000}
            value={formalExpansion}
            onChange={(e) => setFormalExpansion(e.target.value)}
            placeholder="Describe the underlying habit prior, precision parameter, or structural rule..."
            className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !macroTrigger.trim() || !formalExpansion.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Evaluate & Save Macro
          </button>
        </div>
      </form>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-0.5 bg-[#111827] border border-[#1F2937] rounded-md">
          {(
            [
              ['all', 'All'],
              ['verified', 'Verified'],
              ['pending', 'Pending'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                filter === key
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter macros..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6] placeholder-[#6B7280]"
          />
        </div>
      </div>

      {/* Macro table */}
      {loading ? (
        <div className="space-y-2">
          <div className="h-12 bg-[#111827] rounded-md animate-pulse" />
          <div className="h-12 bg-[#111827] rounded-md animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center bg-[#111827] border border-[#1F2937] rounded-lg">
          <p className="text-sm text-[#9CA3AF]">
            {macros.length === 0
              ? 'No shorthand macros saved yet. Register your first macro above.'
              : 'No macros match the current search or filter.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-[#1F2937]">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#9CA3AF] border-b border-[#1F2937]">
                <th className="py-2.5 pr-4 font-medium">Trigger</th>
                <th className="py-2.5 px-3 font-medium">Levels</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Warrant</th>
                <th className="py-2.5 pl-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {filtered.map((m) => (
                <tr key={m.id} className="align-top hover:bg-[#111827]/60">
                  <td className="py-3 pr-4 space-y-1 max-w-md">
                    <div className="font-medium text-[#F3F4F6]">{m.macroTrigger}</div>
                    <div className="text-xs text-[#9CA3AF] leading-relaxed">
                      {m.formalExpansion}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-[#D1D5DB] whitespace-nowrap">
                    {m.biocomputerLevels}
                  </td>
                  <td className="py-3 px-3 text-xs whitespace-nowrap">
                    <span
                      className={
                        m.warrantVerified ? 'text-[#16A34A]' : 'text-[#D97706]'
                      }
                    >
                      {m.warrantVerified ? 'Verified' : 'Pending'}
                    </span>
                    {m.staleHabitRiskFlag && (
                      <span className="ml-2 text-[#DC2626]">· Stale risk</span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-xs text-[#F3F4F6] text-right">
                    {m.deepjudgeWarrantScore.toFixed(3)}
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {!m.warrantVerified && (
                        <button
                          type="button"
                          onClick={() => void onRequestVerifyMacro(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#16A34A] border border-[#1F2937] hover:border-[#16A34A] rounded transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                      )}
                      {confirmDeleteId === m.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteMacro(m.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-xs font-medium text-white bg-[#DC2626] rounded"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(m.id)}
                          className="p-1 text-[#6B7280] hover:text-[#DC2626] transition-colors"
                          aria-label={`Delete ${m.macroTrigger}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
