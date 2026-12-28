import { useMemo, useState } from 'react';
import { KeyRound, RefreshCw, Send, Trash2 } from 'lucide-react';
import type {
  AuditLogDoc,
  EngineStatusResponse,
  MetacogSessionDoc,
  RefreshTokenDoc,
  UserProfileDoc,
} from '../types.ts';

interface Props {
  status: EngineStatusResponse | null;
  profile: UserProfileDoc | null;
  activeSession: MetacogSessionDoc | null;
  tokens: RefreshTokenDoc[];
  auditLogs: AuditLogDoc[];
  onIssueToken: (label: string) => Promise<{
    paseto_access_token: string;
    refresh_token: string;
    token_id: string;
  }>;
  onRotateToken: (refreshToken: string, oldTokenId?: string) => Promise<{
    paseto_access_token: string;
    refresh_token: string;
    token_id: string;
  }>;
  onRevokeToken: (tokenId: string) => Promise<void>;
  onDeleteToken: (tokenId: string) => Promise<void>;
}

function formatTime(val: unknown): string {
  if (!val) return '—';
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleTimeString();
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn().toLocaleTimeString();
  }
  return '—';
}

export function DiscordAndAuthPanel({
  status,
  profile,
  activeSession,
  tokens,
  auditLogs,
  onIssueToken,
  onRotateToken,
  onRevokeToken,
  onDeleteToken,
}: Props) {
  const [dispatchMessage, setDispatchMessage] = useState<string | null>(null);
  const [embedPreview, setEmbedPreview] = useState<Record<string, unknown> | null>(null);
  const [sending, setSending] = useState(false);

  const [tokenLabel, setTokenLabel] = useState('workspace-cli');
  const [issuedPair, setIssuedPair] = useState<{
    token_id: string;
    paseto_access_token: string;
    refresh_token: string;
  } | null>(null);
  const [validationResult, setValidationResult] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [outcomeFilter, setOutcomeFilter] = useState<string>('ALL');
  const [auditSearch, setAuditSearch] = useState('');

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (outcomeFilter !== 'ALL' && l.outcome !== outcomeFilter) return false;
      if (!q) return true;
      return (
        l.utterancePreview.toLowerCase().includes(q) ||
        l.selectedTools.join(' ').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, outcomeFilter, auditSearch]);

  const handleDispatch = async () => {
    if (!activeSession) return;
    setSending(true);
    setDispatchMessage(null);
    try {
      const res = await fetch('/api/discord/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: activeSession.id,
          channel_1_vocal:
            activeSession.lastChannel1 ||
            `Active mode ${activeSession.activeMode} at maze stage ${activeSession.mazeStage}.`,
          channel_2_scratchpad: activeSession.channel2,
          confidence: 0.9,
          language: activeSession.activeLanguage,
          explicit_confirmation: true,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        embed_preview?: Record<string, unknown>;
        error?: string;
      };
      setDispatchMessage(data.message ?? data.error ?? 'Dispatch completed.');
      if (data.embed_preview) setEmbedPreview(data.embed_preview);
    } catch (err) {
      setDispatchMessage(err instanceof Error ? err.message : 'Dispatch failed.');
    } finally {
      setSending(false);
    }
  };

  const handleIssue = async () => {
    setAuthError(null);
    setValidationResult(null);
    try {
      const pair = await onIssueToken(tokenLabel.trim() || 'workspace-cli');
      setIssuedPair(pair);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Token issue failed.');
    }
  };

  const handleValidate = async () => {
    if (!issuedPair || !profile) return;
    setAuthError(null);
    const res = await fetch('/api/auth/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paseto_access_token: issuedPair.paseto_access_token,
        expected_user_id: profile.uid,
        expected_session_id: activeSession?.id ?? 'default-session',
      }),
    });
    const data = (await res.json()) as { valid: boolean; role: string };
    setValidationResult(
      data.valid ? `Valid token · Role: ${data.role}` : 'Token is invalid or revoked.',
    );
  };

  const handleRotate = async () => {
    if (!issuedPair) return;
    setAuthError(null);
    setValidationResult(null);
    try {
      const rotated = await onRotateToken(issuedPair.refresh_token, issuedPair.token_id);
      setIssuedPair(rotated);
      setValidationResult('Rotated token pair. Previous refresh token revoked.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Token rotation failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
          Discord Bridge, Tokens & Audit Logs
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Webhook mode: {status?.discord.mode === 'live' ? 'Live HTTPS relay' : 'Dry-run preview'}
          <span className="mx-2 text-[#4B5563]">·</span>
          Role: {profile?.role ?? 'CO_EXPLORER'}
          <span className="mx-2 text-[#4B5563]">·</span>
          {auditLogs.length} audit entries
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Discord webhook relay */}
        <section className="bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#F3F4F6]">Discord Webhook Relay</h2>
            <p className="text-xs text-[#9CA3AF]">
              Sends the active session's Channel 1 summary and Channel 2 state via server-side HTTPS.
            </p>
          </div>

          <button
            type="button"
            disabled={!activeSession || sending}
            onClick={() => void handleDispatch()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sending
              ? 'Dispatching...'
              : status?.discord.mode === 'live'
                ? 'Send to Discord'
                : 'Preview Discord Payload'}
          </button>

          {dispatchMessage && (
            <p className="text-xs text-[#D1D5DB]">{dispatchMessage}</p>
          )}

          {embedPreview && (
            <pre className="p-3 bg-[#0B1120] border border-[#1F2937] rounded-md text-xs font-mono text-[#D1D5DB] overflow-auto max-h-60 whitespace-pre-wrap break-words">
              {JSON.stringify(embedPreview, null, 2)}
            </pre>
          )}
        </section>

        {/* Scoped token lifecycle */}
        <section className="bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#F3F4F6]">Scoped Token Lifecycle</h2>
            <p className="text-xs text-[#9CA3AF]">
              Only SHA-256 hashes are persisted. Issued bearer tokens stay strictly in memory.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={tokenLabel}
              onChange={(e) => setTokenLabel(e.target.value)}
              placeholder="Token label"
              maxLength={80}
              className="flex-1 min-w-[140px] px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
            <button
              type="button"
              onClick={() => void handleIssue()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4" />
              Issue Token
            </button>
          </div>

          {issuedPair && (
            <div className="p-3 bg-[#0B1120] border border-[#1F2937] rounded-md space-y-2 text-xs">
              <div className="text-[#9CA3AF]">Active token ID: <span className="font-mono text-[#F3F4F6]">{issuedPair.token_id}</span></div>
              <div className="font-mono text-[#D1D5DB] break-all">
                {issuedPair.paseto_access_token}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleValidate()}
                  className="px-3 py-1 text-xs text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded"
                >
                  Validate
                </button>
                <button
                  type="button"
                  onClick={() => void handleRotate()}
                  className="inline-flex items-center gap-1 px-3 py-1 text-xs text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded"
                >
                  <RefreshCw className="w-3 h-3" />
                  Rotate
                </button>
              </div>
            </div>
          )}

          {validationResult && <p className="text-xs text-[#16A34A]">{validationResult}</p>}
          {authError && <p className="text-xs text-[#DC2626]">{authError}</p>}

          {tokens.length > 0 && (
            <div className="divide-y divide-[#1F2937] border-t border-[#1F2937] text-xs">
              {tokens.map((t) => (
                <div key={t.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-[#F3F4F6] truncate">{t.label}</div>
                    <div className="font-mono text-[#6B7280] truncate">
                      {t.tokenHash.slice(0, 16)}… ·{' '}
                      <span className={t.revoked ? 'text-[#DC2626]' : 'text-[#16A34A]'}>
                        {t.revoked ? 'Revoked' : 'Active'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!t.revoked && (
                      <button
                        type="button"
                        onClick={() => void onRevokeToken(t.id)}
                        className="px-2 py-1 text-[#D97706] hover:text-[#F59E0B]"
                      >
                        Revoke
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteToken(t.id)}
                      className="p-1 text-[#6B7280] hover:text-[#DC2626]"
                      aria-label={`Delete token ${t.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Audit log table */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#F3F4F6]">Session Audit Trail</h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-0.5 bg-[#111827] border border-[#1F2937] rounded-md">
              {(['ALL', 'EXECUTED', 'CONFIRMED', 'REJECTED'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOutcomeFilter(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    outcomeFilter === key
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  {key === 'ALL' ? 'All' : key[0] + key.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search logs..."
              className="w-48 px-3 py-1 text-sm bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="py-10 text-center bg-[#111827] border border-[#1F2937] rounded-lg">
            <p className="text-sm text-[#9CA3AF]">
              No audit log entries match the active session and filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-[#1F2937]">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#9CA3AF] border-b border-[#1F2937]">
                  <th className="py-2.5 pr-3 font-medium">Turn</th>
                  <th className="py-2.5 px-3 font-medium">Outcome</th>
                  <th className="py-2.5 px-3 font-medium">Utterance / Tools</th>
                  <th className="py-2.5 px-3 font-medium text-right">Confidence</th>
                  <th className="py-2.5 px-3 font-medium text-right">VoE</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#111827]/60">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[#D1D5DB]">
                      #{log.turnIndex}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap ${
                        log.outcome === 'REJECTED'
                          ? 'text-[#DC2626]'
                          : log.outcome === 'CONFIRMED'
                            ? 'text-[#16A34A]'
                            : 'text-[#60A5FA]'
                      }`}
                    >
                      {log.outcome}
                    </td>
                    <td className="py-2.5 px-3 max-w-md">
                      <div className="text-xs text-[#F3F4F6] truncate">{log.utterancePreview}</div>
                      {log.selectedTools.length > 0 && (
                        <div className="font-mono text-[11px] text-[#6B7280] truncate">
                          {log.selectedTools.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#D1D5DB] text-right">
                      {log.confidence.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#D1D5DB] text-right">
                      {log.voeSurprisalNats.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 font-mono tabular-nums text-xs text-[#6B7280] text-right whitespace-nowrap">
                      {formatTime(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
