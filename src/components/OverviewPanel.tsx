import { useState } from 'react';
import { Plus, Trash2, RefreshCw } from 'lucide-react';
import type { EngineStatusResponse, MetacogSessionDoc, ShorthandMacroDoc } from '../types.ts';

interface Props {
  status: EngineStatusResponse | null;
  metricsText: string;
  sessions: MetacogSessionDoc[];
  activeSession: MetacogSessionDoc | null;
  macros: ShorthandMacroDoc[];
  loading: boolean;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: (title: string, language: 'EN' | 'CZ') => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onHotswap: (generation: 2 | 3, layers: 2 | 4 | 8 | 16 | 20) => Promise<string>;
  onRefreshStatus: () => Promise<void>;
}

function parsePromCounters(text: string): Array<{ label: string; value: string }> {
  const wanted = [
    ['needle_total_turns', 'Turns Processed'],
    ['needle_autonomous_tool_calls', 'Autonomous Calls'],
    ['needle_confirmation_gated_calls', 'Confirmation Gated'],
    ['needle_suppressed_tool_calls', 'Suppressed Calls'],
    ['needle_live_voice_frames_processed', 'Voice Frames'],
    ['needle_metacog_pause_holds', 'Pause Holds'],
  ] as const;

  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, val] = trimmed.split(/\s+/);
    if (key && val) map.set(key, val);
  }
  return wanted.map(([key, label]) => ({
    label,
    value: map.get(key) ?? '0',
  }));
}

export function OverviewPanel({
  status,
  metricsText,
  sessions,
  activeSession,
  macros,
  loading,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onHotswap,
  onRefreshStatus,
}: Props) {
  const [newTitle, setNewTitle] = useState('');
  const [newLang, setNewLang] = useState<'EN' | 'CZ'>('EN');
  const [targetGen, setTargetGen] = useState<2 | 3>(status?.active_generation ?? 3);
  const [targetLayers, setTargetLayers] = useState<2 | 4 | 8 | 16 | 20>(
    status?.active_layers ?? 20,
  );
  const [swapMessage, setSwapMessage] = useState<string | null>(null);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const counters = parsePromCounters(metricsText);
  const verifiedMacros = macros.filter((m) => m.warrantVerified).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `Session ${sessions.length + 1}`;
    setCreating(true);
    try {
      await onCreateSession(title, newLang);
      setNewTitle('');
    } finally {
      setCreating(false);
    }
  };

  const handleHotswap = async () => {
    setSwapMessage(null);
    setSwapError(null);
    try {
      const msg = await onHotswap(targetGen, targetLayers);
      setSwapMessage(msg);
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Hot-swap failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
            Workspace Overview
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Engine {status?.active_generation_label ?? 'Needle3LadderedSAN'}
            <span className="mx-2 text-[#4B5563]">·</span>
            <span className="font-mono tabular-nums">{status?.active_layers ?? 20}L</span>
            <span className="mx-2 text-[#4B5563]">·</span>
            Discord {status?.discord.mode === 'live' ? 'Live webhook' : 'Dry-run preview'}
            <span className="mx-2 text-[#4B5563]">·</span>
            {sessions.length} sessions
            <span className="mx-2 text-[#4B5563]">·</span>
            {verifiedMacros}/{macros.length} verified macros
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefreshStatus()}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Counters
        </button>
      </div>

      {/* Flat horizontal KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-4 py-5 border-y border-[#1F2937]">
        {counters.map((c) => (
          <div key={c.label}>
            <div className="text-xs text-[#9CA3AF]">{c.label}</div>
            <div className="text-2xl font-mono tabular-nums font-semibold text-[#F3F4F6] mt-1">
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Session directory */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#F3F4F6]">Sessions</h2>
            <span className="text-xs text-[#9CA3AF]">
              Select a session to route turns and audit logs
            </span>
          </div>

          <form onSubmit={handleCreate} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New session title"
              maxLength={120}
              className="flex-1 min-w-[180px] px-3 py-2 text-sm bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6] placeholder-[#6B7280]"
            />
            <select
              value={newLang}
              onChange={(e) => setNewLang(e.target.value === 'CZ' ? 'CZ' : 'EN')}
              className="px-3 py-2 text-sm bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            >
              <option value="EN">EN</option>
              <option value="CZ">CZ</option>
            </select>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {creating ? 'Creating...' : 'New Session'}
            </button>
          </form>

          {loading ? (
            <div className="space-y-2 pt-2">
              <div className="h-10 bg-[#111827] rounded-md animate-pulse" />
              <div className="h-10 bg-[#111827] rounded-md animate-pulse" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-10 text-center bg-[#111827] border border-[#1F2937] rounded-lg">
              <p className="text-sm text-[#9CA3AF]">
                No sessions yet. Create your first session above to start running turns.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-[#1F2937]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#9CA3AF] border-b border-[#1F2937]">
                    <th className="py-2.5 pr-3 font-medium">Title</th>
                    <th className="py-2.5 px-3 font-medium">Mode</th>
                    <th className="py-2.5 px-3 font-medium">Lang</th>
                    <th className="py-2.5 px-3 font-medium text-right">Turns</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]">
                  {sessions.map((s) => {
                    const isActive = activeSession?.id === s.id;
                    return (
                      <tr
                        key={s.id}
                        className={isActive ? 'bg-[#111827]' : 'hover:bg-[#111827]/60'}
                      >
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => onSelectSession(s.id)}
                            className="text-left font-medium text-[#F3F4F6] hover:text-[#60A5FA] transition-colors truncate max-w-[200px] block"
                          >
                            {s.title}
                            {isActive && (
                              <span className="ml-2 text-xs text-[#2563EB]">Active</span>
                            )}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-[#9CA3AF]">
                          {s.activeMode}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#D1D5DB]">
                          {s.activeLanguage}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#D1D5DB] text-right">
                          {s.turnCount}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeleteSession(s.id)}
                            className="p-1 text-[#6B7280] hover:text-[#DC2626] transition-colors"
                            aria-label={`Delete ${s.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Engine slice hot-swap */}
        <section className="lg:col-span-5 bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-5 self-start">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6]">Engine Configuration</h2>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Hot-swap between Needle 3 Laddered SAN slices and Needle 2 legacy core.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#9CA3AF]">Model generation</span>
              <select
                value={targetGen}
                onChange={(e) => setTargetGen(Number(e.target.value) === 2 ? 2 : 3)}
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
              >
                <option value={3}>Needle 3 (Laddered SAN)</option>
                <option value={2}>Needle 2 (14MB Core)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#9CA3AF]">Active layer slice</span>
              <select
                value={targetLayers}
                onChange={(e) =>
                  setTargetLayers(Number(e.target.value) as 2 | 4 | 8 | 16 | 20)
                }
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
              >
                <option value={20}>20 layers</option>
                <option value={16}>16 layers</option>
                <option value={8}>8 layers</option>
                <option value={4}>4 layers</option>
                <option value={2}>2 layers</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => void handleHotswap()}
              className="w-full px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap"
            >
              Apply Engine Swap
            </button>

            {swapMessage && (
              <p className="text-xs text-[#16A34A]">{swapMessage}</p>
            )}
            {swapError && (
              <p className="text-xs text-[#DC2626]">{swapError}</p>
            )}
          </div>

          {activeSession && (
            <div className="pt-4 border-t border-[#1F2937] space-y-2 text-xs">
              <div className="text-[#9CA3AF]">Active session state</div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA3AF]">Maze stage</span>
                <span className="font-mono text-[#F3F4F6]">{activeSession.mazeStage}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA3AF]">Lock opacity</span>
                <span className="font-mono text-[#F3F4F6]">{activeSession.lockOpacityState}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9CA3AF]">Tap-In state</span>
                <span className="font-mono text-[#F3F4F6]">{activeSession.tapInState}</span>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
