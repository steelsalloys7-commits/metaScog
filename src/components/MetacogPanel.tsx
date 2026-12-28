import { useState } from 'react';
import { Send } from 'lucide-react';
import type { MetacogSessionDoc, TurnResponse } from '../types.ts';

interface Props {
  activeSession: MetacogSessionDoc | null;
  lastTurn: TurnResponse | null;
  onRunTurn: (params: {
    utterance: string;
    language: 'EN' | 'CZ';
    prosodicPauseMs: number;
    userIsExpert: boolean;
  }) => Promise<void>;
  onEnsureSession: () => Promise<void>;
}

const SAMPLE_PROMPTS = [
  'Inspect amnesic blockade at the locked door',
  'Mám tam blokádu a všechno zmizelo',
  'Audit my level 7 autopilot metaprogram rule',
  "Let's call that the Glass-Pane Lock shorthand macro",
  'Disambiguate NLP metaprogram versus psychoanalysis',
  'That tangent feels off topic for the parking buffer',
];

export function MetacogPanel({
  activeSession,
  lastTurn,
  onRunTurn,
  onEnsureSession,
}: Props) {
  const [utterance, setUtterance] = useState(
    'Inspect amnesic blockade at the locked door',
  );
  const [language, setLanguage] = useState<'EN' | 'CZ'>(
    activeSession?.activeLanguage ?? 'EN',
  );
  const [prosodicPauseMs, setProsodicPauseMs] = useState(0);
  const [userIsExpert, setUserIsExpert] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!activeSession) {
    return (
      <div className="py-16 text-center bg-[#111827] border border-[#1F2937] rounded-lg space-y-4">
        <h2 className="text-lg font-semibold text-[#F3F4F6]">No active session</h2>
        <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
          Create a session to run dual-channel turns and persist Channel 2 scratchpad state.
        </p>
        <button
          type="button"
          onClick={() => void onEnsureSession()}
          className="px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap"
        >
          Create First Session
        </button>
      </div>
    );
  }

  const c2 = lastTurn?.channel_2_scratchpad ?? activeSession.channel2;
  const meta = c2.metareasoning_controller;
  const maze = c2.maze_topology_tracker;
  const vocalText = lastTurn?.channel_1_vocal || activeSession.lastChannel1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!utterance.trim()) return;
    setRunning(true);
    setError(null);
    try {
      await onRunTurn({
        utterance: utterance.trim(),
        language,
        prosodicPauseMs,
        userIsExpert,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to execute turn.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
          Metacognition Turn Workspace
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1">
          {activeSession.title}
          <span className="mx-2 text-[#4B5563]">·</span>
          {c2.active_mode}
          <span className="mx-2 text-[#4B5563]">·</span>
          Turn <span className="font-mono tabular-nums">{activeSession.turnCount}</span>
        </p>
      </div>

      {/* Turn composer */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-4"
      >
        <div className="space-y-2">
          <label htmlFor="utterance-input" className="text-xs font-medium text-[#9CA3AF]">
            Utterance input
          </label>
          <textarea
            id="utterance-input"
            rows={3}
            value={utterance}
            onChange={(e) => setUtterance(e.target.value)}
            maxLength={4000}
            placeholder="Describe a belief, blockade, terminology overlap, or shorthand macro..."
            className="w-full px-3 py-2.5 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6] placeholder-[#6B7280] resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#6B7280]">Presets:</span>
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setUtterance(sample);
                setLanguage(sample.includes('blokádu') ? 'CZ' : 'EN');
              }}
              className="text-[#9CA3AF] hover:text-[#F3F4F6] underline-offset-4 hover:underline transition-colors whitespace-nowrap"
            >
              {sample.slice(0, 26)}…
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#1F2937]">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="inline-flex items-center p-0.5 bg-[#0B1120] border border-[#1F2937] rounded-md">
              <button
                type="button"
                onClick={() => setLanguage('EN')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  language === 'EN'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('CZ')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  language === 'CZ'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                CZ
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#9CA3AF]">
              <span>Pause (ms)</span>
              <input
                type="number"
                min={0}
                max={30000}
                step={100}
                value={prosodicPauseMs}
                onChange={(e) => setProsodicPauseMs(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 px-2 py-1 bg-[#0B1120] border border-[#1F2937] rounded text-xs font-mono tabular-nums text-[#F3F4F6]"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
              <input
                type="checkbox"
                checked={userIsExpert}
                onChange={(e) => setUserIsExpert(e.target.checked)}
                className="accent-[#2563EB]"
              />
              <span>Expert mode</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={running || !utterance.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {running ? 'Processing...' : 'Send Turn'}
          </button>
        </div>

        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      </form>

      {/* Channel 1 Vocal Output */}
      <section className="space-y-2 pb-6 border-b border-[#1F2937]">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#F3F4F6]">Channel 1 Vocal Output</h2>
          {lastTurn && (
            <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
              Confidence {lastTurn.confidence.toFixed(3)} · VoE {lastTurn.voe_surprisal_nats.toFixed(2)} nats
            </span>
          )}
        </div>
        <p className="text-base text-[#E5E7EB] leading-relaxed max-w-3xl">
          {vocalText || 'Send an utterance to generate a concise dual-channel response.'}
        </p>
        {lastTurn?.reasoning && (
          <p className="text-xs text-[#9CA3AF] font-mono">{lastTurn.reasoning}</p>
        )}
      </section>

      {/* Channel 2 Structured State */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[#F3F4F6]">Metareasoning Controller</h2>
          <dl className="divide-y divide-[#1F2937] text-sm border-t border-[#1F2937]">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">meta-d' / d' efficiency</dt>
              <dd className="font-mono tabular-nums text-[#F3F4F6]">
                {meta.meta_efficiency_metric.toFixed(3)}
                {meta.rescue_anchor_active ? ' (Rescue Anchor)' : ''}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Precision shadow price (gamma)</dt>
              <dd className="font-mono tabular-nums text-[#F3F4F6]">
                {meta.precision_shadow_price_gamma.toFixed(2)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">VoE surprisal</dt>
              <dd className="font-mono tabular-nums text-[#F3F4F6]">
                {meta.voe_surprisal_nats.toFixed(2)} nats
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Overthinking gate</dt>
              <dd className="font-mono text-[#F3F4F6]">
                {meta.overthinking_suppressed ? 'Suppressed' : 'Open'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Recursion depth</dt>
              <dd className="font-mono tabular-nums text-[#F3F4F6]">{meta.recursion_depth}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Active biocomputer levels</dt>
              <dd className="font-mono text-xs text-[#D1D5DB] text-right">
                {c2.active_biocomputer_levels.join(' · ')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[#F3F4F6]">Maze Topology & ACT-R Buffer</h2>
          <dl className="divide-y divide-[#1F2937] text-sm border-t border-[#1F2937]">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Stage</dt>
              <dd className="font-mono text-[#F3F4F6]">{maze.active_stage}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Detected blockade</dt>
              <dd className="font-mono text-[#F3F4F6]">{maze.detected_blockade_device}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Lock opacity</dt>
              <dd className="font-mono text-[#F3F4F6]">{maze.lock_opacity_state}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Sandbox bracket</dt>
              <dd className="font-mono text-[#F3F4F6]">{maze.epistemological_crutch_bracket}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Tap-In state</dt>
              <dd className="font-mono text-xs text-[#D1D5DB] text-right">
                {c2.tap_in_protocol_state}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#9CA3AF]">Parking buffer entries</dt>
              <dd className="font-mono tabular-nums text-[#F3F4F6]">
                {c2.act_r_buffer.parking_buffer.length}
              </dd>
            </div>
          </dl>

          {c2.act_r_buffer.parking_buffer.length > 0 && (
            <ul className="space-y-1 text-xs text-[#9CA3AF] pt-1">
              {c2.act_r_buffer.parking_buffer.map((entry, idx) => (
                <li key={`${entry}-${idx}`} className="font-mono truncate">
                  {idx + 1}. {entry}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Tool calls & suppressed calls */}
      {lastTurn && (
        <section className="space-y-3 pt-4 border-t border-[#1F2937]">
          <h2 className="text-base font-semibold text-[#F3F4F6]">Evaluated Tool Calls</h2>
          {lastTurn.function_calls.length === 0 ? (
            <p className="text-sm text-[#9CA3AF]">No tool calls exceeded the activation floor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#9CA3AF] border-b border-[#1F2937]">
                    <th className="py-2 pr-3 font-medium">Tool</th>
                    <th className="py-2 px-3 font-medium">Trigger</th>
                    <th className="py-2 px-3 font-medium text-right">Confidence</th>
                    <th className="py-2 pl-3 font-medium">Arguments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]">
                  {lastTurn.function_calls.map((call) => (
                    <tr key={call.name}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#F3F4F6]">{call.name}</td>
                      <td className="py-2.5 px-3 text-xs text-[#9CA3AF]">
                        {call.triggered_by_regex ? 'Grammar regex' : 'Embedding'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#F3F4F6] text-right">
                        {call.confidence.toFixed(3)}
                      </td>
                      <td className="py-2.5 pl-3 font-mono text-xs text-[#9CA3AF] truncate max-w-md">
                        {JSON.stringify(call.arguments)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {lastTurn.suppressed_calls.length > 0 && (
            <p className="text-xs text-[#9CA3AF]">
              Suppressed below threshold: <span className="font-mono">{lastTurn.suppressed_calls.join(', ')}</span>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
