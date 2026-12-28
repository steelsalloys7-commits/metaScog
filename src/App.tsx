import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Activity,
  BookOpen,
  BookText,
  Cpu,
  Layers,
  LogOut,
  Menu,
  Mic,
  MessageSquare,
  Shield,
  X,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import {
  appendAuditLog,
  createMetacogSession,
  createShorthandMacro,
  deleteMetacogSession,
  deleteShorthandMacro,
  deleteTokenRecord,
  ensureUserProfile,
  listSessionAuditLogs,
  listUserMacros,
  listUserSessions,
  listUserTokens,
  markTokenRevoked,
  saveTokenRecord,
  updateMetacogSession,
  updateShorthandMacro,
} from './lib/firestoreService.ts';
import {
  LOCAL_USER_UID,
  appendLocalAuditLog,
  createLocalMacro,
  createLocalSession,
  deleteLocalMacro,
  deleteLocalSession,
  deleteLocalTokenRecord,
  getLocalProfile,
  listLocalAuditLogs,
  listLocalMacros,
  listLocalSessions,
  listLocalTokens,
  markLocalTokenRevoked,
  saveLocalTokenRecord,
  updateLocalMacro,
  updateLocalSession,
} from './lib/localStore.ts';
import type {
  AuditLogDoc,
  EngineStatusResponse,
  MetacogSessionDoc,
  ModuleId,
  PendingConfirmationState,
  RefreshTokenDoc,
  ShorthandMacroDoc,
  TurnResponse,
  UserProfileDoc,
} from './types.ts';
import { OverviewPanel } from './components/OverviewPanel.tsx';
import { MetacogPanel } from './components/MetacogPanel.tsx';
import { LiveVoicePanel } from './components/LiveVoicePanel.tsx';
import { MacrosPanel } from './components/MacrosPanel.tsx';
import { EmbedderPanel } from './components/EmbedderPanel.tsx';
import { DiscordAndAuthPanel } from './components/DiscordAndAuthPanel.tsx';
import { IntegrationPanel } from './components/IntegrationPanel.tsx';
import { GuidesPanel } from './components/GuidesPanel.tsx';
import { SovereignConfirmModal } from './components/SovereignConfirmModal.tsx';

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  breadcrumb: string;
  icon: typeof Activity;
}> = [
  { id: 'overview', label: 'Overview', breadcrumb: 'Overview', icon: Activity },
  { id: 'metacog', label: 'Metacog', breadcrumb: 'Metacognition Turn', icon: MessageSquare },
  { id: 'livevoice', label: 'LiveVoice', breadcrumb: 'LiveVoice Interlock', icon: Mic },
  { id: 'macros', label: 'Macros', breadcrumb: 'Shorthand Macro Vault', icon: BookOpen },
  { id: 'embedder', label: 'Embedder', breadcrumb: 'Embedder & Tool Registry', icon: Cpu },
  { id: 'discord', label: 'Discord & Auth', breadcrumb: 'Discord, Tokens & Audit', icon: Shield },
  { id: 'integration', label: 'Integration', breadcrumb: 'Repo Entry & Lex Forensica', icon: Layers },
  { id: 'guides', label: 'Guides', breadcrumb: 'Hints & PDF Guides', icon: BookText },
];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isLocalMode, setIsLocalMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [sessions, setSessions] = useState<MetacogSessionDoc[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [macros, setMacros] = useState<ShorthandMacroDoc[]>([]);
  const [tokens, setTokens] = useState<RefreshTokenDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDoc[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [status, setStatus] = useState<EngineStatusResponse | null>(null);
  const [metricsText, setMetricsText] = useState('');
  const [lastTurn, setLastTurn] = useState<TurnResponse | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmationState | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const refreshEngineStatus = useCallback(async () => {
    try {
      const [statusRes, metricsRes] = await Promise.all([
        fetch('/healthz'),
        fetch('/metrics'),
      ]);
      if (statusRes.ok) setStatus((await statusRes.json()) as EngineStatusResponse);
      if (metricsRes.ok) setMetricsText(await metricsRes.text());
    } catch {
      // Transient backend read failure
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;

    if (isLocalMode && !user) {
      setProfile(getLocalProfile());
      const sessList = listLocalSessions();
      setSessions(sessList);
      setActiveSessionId((prev) =>
        prev && sessList.some((s) => s.id === prev) ? prev : (sessList[0]?.id ?? null),
      );
      setMacros(listLocalMacros());
      setTokens(listLocalTokens());
      setDataLoading(false);
      setBannerError(null);
      void refreshEngineStatus();
      return;
    }

    if (!user) {
      setProfile(null);
      setSessions([]);
      setActiveSessionId(null);
      setMacros([]);
      setTokens([]);
      setAuditLogs([]);
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    setBannerError(null);

    void (async () => {
      try {
        const [prof, sessList, macroList, tokenList] = await Promise.all([
          ensureUserProfile(user),
          listUserSessions(user.uid),
          listUserMacros(user.uid),
          listUserTokens(user.uid),
        ]);
        if (cancelled) return;
        setProfile(prof);
        setSessions(sessList);
        setActiveSessionId((prev) =>
          prev && sessList.some((s) => s.id === prev) ? prev : (sessList[0]?.id ?? null),
        );
        setMacros(macroList);
        setTokens(tokenList);
        await refreshEngineStatus();
      } catch (err) {
        if (!cancelled) {
          setBannerError(
            err instanceof Error ? err.message : 'Failed to load workspace data.',
          );
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, isLocalMode, refreshEngineStatus]);

  useEffect(() => {
    if (!authReady || !activeSessionId) {
      setAuditLogs([]);
      return;
    }
    if (isLocalMode && !user) {
      setAuditLogs(listLocalAuditLogs(activeSessionId));
      return;
    }
    if (!user) {
      setAuditLogs([]);
      return;
    }
    let cancelled = false;
    void listSessionAuditLogs(user.uid, activeSessionId)
      .then((logs) => {
        if (!cancelled) setAuditLogs(logs);
      })
      .catch(() => {
        if (!cancelled) setAuditLogs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isLocalMode, activeSessionId]);

  const activeUid = user?.uid ?? (isLocalMode ? LOCAL_USER_UID : null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      setIsLocalMode(false);
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleCreateSession = async (title: string, language: 'EN' | 'CZ') => {
    if (!activeUid) return;
    setBannerError(null);
    const gen = status?.active_generation ?? 3;
    const layers = status?.active_layers ?? 20;
    const created = isLocalMode && !user
      ? createLocalSession(title, language, gen, layers)
      : await createMetacogSession(activeUid, title, language, gen, layers);
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
    setLastTurn(null);
  };

  const handleDeleteSession = async (sessionId: string) => {
    setBannerError(null);
    if (isLocalMode && !user) {
      deleteLocalSession(sessionId);
    } else {
      await deleteMetacogSession(sessionId);
    }
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      if (activeSessionId === sessionId) {
        setActiveSessionId(next[0]?.id ?? null);
        setLastTurn(null);
      }
      return next;
    });
  };

  const handleHotswap = async (
    generation: 2 | 3,
    layers: 2 | 4 | 8 | 16 | 20,
  ): Promise<string> => {
    const res = await fetch('/api/model/hotswap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ generation, layers }),
    });
    const data = (await res.json()) as {
      success?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok || !data.success) {
      throw new Error(data.error ?? 'Engine hot-swap failed.');
    }
    if (activeSession) {
      if (isLocalMode && !user) {
        updateLocalSession(activeSession.id, {
          activeModelGen: generation,
          activeLayers: layers,
        });
      } else {
        await updateMetacogSession(activeSession.id, {
          activeModelGen: generation,
          activeLayers: layers,
        });
      }
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? { ...s, activeModelGen: generation, activeLayers: layers }
            : s,
        ),
      );
    }
    await refreshEngineStatus();
    return data.message ?? 'Engine updated.';
  };

  const persistCommittedTurn = async (
    session: MetacogSessionDoc,
    utterance: string,
    language: 'EN' | 'CZ',
    turn: TurnResponse,
    outcome: 'EXECUTED' | 'CONFIRMED',
  ) => {
    if (!activeUid) return;
    const nextTurnCount = session.turnCount + 1;
    const c2 = turn.channel_2_scratchpad;
    const patch = {
      activeLanguage: language,
      activeMode: c2.active_mode,
      mazeStage: c2.maze_topology_tracker.active_stage,
      lockOpacityState: c2.maze_topology_tracker.lock_opacity_state,
      tapInState: c2.tap_in_protocol_state,
      precisionGamma: c2.metareasoning_controller.precision_shadow_price_gamma,
      metaDPrime: c2.metareasoning_controller.meta_d_prime_sensitivity,
      primaryDPrime: c2.metareasoning_controller.primary_d_prime,
      lastChannel1: turn.channel_1_vocal.slice(0, 600),
      channel2: c2,
      turnCount: nextTurnCount,
    };
    const logInput = {
      turnIndex: nextTurnCount,
      utterancePreview: utterance.slice(0, 240),
      outcome,
      selectedTools: turn.function_calls.map((c) => c.name),
      suppressedTools: turn.suppressed_calls,
      confidence: turn.confidence,
      voeSurprisalNats: turn.voe_surprisal_nats,
      metaEfficiencyScore: c2.metareasoning_controller.meta_efficiency_metric,
    };

    let log: AuditLogDoc;
    if (isLocalMode && !user) {
      updateLocalSession(session.id, patch);
      log = appendLocalAuditLog(session.id, logInput);
    } else {
      await updateMetacogSession(session.id, patch);
      log = await appendAuditLog(activeUid, session.id, logInput);
    }

    setSessions((prev) =>
      prev.map((s) => (s.id === session.id ? { ...s, ...patch } : s)),
    );
    setAuditLogs((prev) => [log, ...prev]);
    setLastTurn(turn);
    await refreshEngineStatus();
  };

  const handleRunTurn = async (params: {
    utterance: string;
    language: 'EN' | 'CZ';
    prosodicPauseMs: number;
    userIsExpert: boolean;
  }) => {
    if (!activeUid || !activeSession) return;
    setBannerError(null);

    const res = await fetch('/api/metacog/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: activeSession.id,
        utterance: params.utterance,
        language: params.language,
        prosodic_pause_ms: params.prosodicPauseMs,
        user_is_expert: params.userIsExpert,
        explicit_confirmation: false,
        scratchpad_state: activeSession.channel2,
      }),
    });
    if (!res.ok) {
      throw new Error(`Turn request failed (HTTP ${res.status}).`);
    }
    const data = (await res.json()) as TurnResponse;

    if (data.requires_human_confirmation && data.pending_confirmation) {
      const pending = data.pending_confirmation;
      setPendingConfirm({
        kind: 'turn',
        title: `Approve ${pending.tool_name}`,
        reason: pending.reason,
        toolName: pending.tool_name,
        confidence: pending.confidence,
        proposedMode: pending.proposed_mode,
        details: pending.arguments,
        onConfirm: async () => {
          const confirmRes = await fetch('/api/metacog/turn', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              session_id: activeSession.id,
              utterance: params.utterance,
              language: params.language,
              prosodic_pause_ms: params.prosodicPauseMs,
              user_is_expert: params.userIsExpert,
              explicit_confirmation: true,
              scratchpad_state: activeSession.channel2,
            }),
          });
          if (!confirmRes.ok) {
            throw new Error('Confirmed turn execution failed.');
          }
          const confirmed = (await confirmRes.json()) as TurnResponse;
          await persistCommittedTurn(
            activeSession,
            params.utterance,
            params.language,
            confirmed,
            'CONFIRMED',
          );
        },
        onReject: async () => {
          const rejectEntry = {
            turnIndex: activeSession.turnCount + 1,
            utterancePreview: params.utterance.slice(0, 240),
            outcome: 'REJECTED' as const,
            selectedTools: [pending.tool_name],
            suppressedTools: data.suppressed_calls,
            confidence: pending.confidence,
            voeSurprisalNats: data.voe_surprisal_nats,
            metaEfficiencyScore:
              activeSession.channel2.metareasoning_controller.meta_efficiency_metric,
          };
          const log = isLocalMode && !user
            ? appendLocalAuditLog(activeSession.id, rejectEntry)
            : await appendAuditLog(activeUid, activeSession.id, rejectEntry);
          setAuditLogs((prev) => [log, ...prev]);
          if (isLocalMode && !user) {
            updateLocalSession(activeSession.id, { turnCount: activeSession.turnCount + 1 });
          } else {
            await updateMetacogSession(activeSession.id, {
              turnCount: activeSession.turnCount + 1,
            });
          }
          setSessions((prev) =>
            prev.map((s) =>
              s.id === activeSession.id ? { ...s, turnCount: s.turnCount + 1 } : s,
            ),
          );
        },
      });
      return;
    }

    await persistCommittedTurn(
      activeSession,
      params.utterance,
      params.language,
      data,
      'EXECUTED',
    );
  };

  const handleRequestCreateMacro = async (input: {
    macroTrigger: string;
    biocomputerLevels: string;
    formalExpansion: string;
    defaultOperator: string;
  }) => {
    if (!activeUid) return;
    const res = await fetch('/api/macros/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        macro_trigger: input.macroTrigger,
        formal_expansion: input.formalExpansion,
        approved_by_sovereign_i: false,
      }),
    });
    const evalData = (await res.json()) as {
      deepjudge_warrant_score: number;
      stale_habit_risk_flag: boolean;
      rationale: string;
    };

    setPendingConfirm({
      kind: 'macro_create',
      title: `Commit macro "${input.macroTrigger}"`,
      reason: evalData.rationale,
      toolName: 'manage_shorthand_macro',
      confidence: evalData.deepjudge_warrant_score,
      proposedMode: 'SHORTHAND_CAPTURE',
      staleHabitRisk: evalData.stale_habit_risk_flag,
      details: {
        macro_trigger: input.macroTrigger,
        biocomputer_levels: input.biocomputerLevels,
        default_operator: input.defaultOperator,
        formal_expansion: input.formalExpansion,
        deepjudge_warrant_score: evalData.deepjudge_warrant_score,
      },
      onConfirm: async () => {
        const payload = {
          ...input,
          deepjudgeWarrantScore: evalData.deepjudge_warrant_score,
          warrantVerified: true,
          staleHabitRiskFlag: evalData.stale_habit_risk_flag,
        };
        const created = isLocalMode && !user
          ? createLocalMacro(payload)
          : await createShorthandMacro(activeUid, payload);
        setMacros((prev) => [created, ...prev]);
      },
      onReject: async () => {
        const payload = {
          ...input,
          deepjudgeWarrantScore: evalData.deepjudge_warrant_score,
          warrantVerified: false,
          staleHabitRiskFlag: evalData.stale_habit_risk_flag,
        };
        const draft = isLocalMode && !user
          ? createLocalMacro(payload)
          : await createShorthandMacro(activeUid, payload);
        setMacros((prev) => [draft, ...prev]);
      },
    });
  };

  const handleRequestVerifyMacro = async (macro: ShorthandMacroDoc) => {
    const res = await fetch('/api/macros/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        macro_trigger: macro.macroTrigger,
        formal_expansion: macro.formalExpansion,
        approved_by_sovereign_i: false,
      }),
    });
    const evalData = (await res.json()) as {
      deepjudge_warrant_score: number;
      stale_habit_risk_flag: boolean;
      rationale: string;
    };

    setPendingConfirm({
      kind: 'macro_verify',
      title: `Verify "${macro.macroTrigger}"`,
      reason: evalData.rationale,
      toolName: 'manage_shorthand_macro',
      confidence: evalData.deepjudge_warrant_score,
      proposedMode: 'SHORTHAND_VERIFY',
      staleHabitRisk: evalData.stale_habit_risk_flag,
      details: {
        macro_id: macro.id,
        formal_expansion: macro.formalExpansion,
        deepjudge_warrant_score: evalData.deepjudge_warrant_score,
      },
      onConfirm: async () => {
        const patch = {
          warrantVerified: true,
          deepjudgeWarrantScore: evalData.deepjudge_warrant_score,
          staleHabitRiskFlag: evalData.stale_habit_risk_flag,
        };
        if (isLocalMode && !user) {
          updateLocalMacro(macro.id, patch);
        } else {
          await updateShorthandMacro(macro.id, patch);
        }
        setMacros((prev) =>
          prev.map((m) => (m.id === macro.id ? { ...m, ...patch } : m)),
        );
      },
      onReject: async () => {
        // Leave pending state unchanged
      },
    });
  };

  const handleDeleteMacro = async (macroId: string) => {
    if (isLocalMode && !user) {
      deleteLocalMacro(macroId);
    } else {
      await deleteShorthandMacro(macroId);
    }
    setMacros((prev) => prev.filter((m) => m.id !== macroId));
  };

  const handleIssueToken = async (label: string) => {
    if (!activeUid) throw new Error('Sign in required.');
    const res = await fetch('/api/auth/authenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: activeUid,
        session_id: activeSession?.id ?? 'default-session',
        role: profile?.role ?? 'CO_EXPLORER',
        label,
      }),
    });
    const data = (await res.json()) as {
      authorized: boolean;
      token_id: string;
      paseto_access_token: string;
      refresh_token: string;
      token_hash: string;
      expires_at_ms: number;
      label: string;
    };
    if (!res.ok || !data.authorized) {
      throw new Error('Could not issue scoped token.');
    }
    const tokenInput = {
      tokenHash: data.token_hash,
      label: data.label,
      expiresAtMs: data.expires_at_ms,
    };
    const saved = isLocalMode && !user
      ? saveLocalTokenRecord(data.token_id, tokenInput)
      : await saveTokenRecord(activeUid, data.token_id, tokenInput);
    setTokens((prev) => [saved, ...prev]);
    return {
      token_id: data.token_id,
      paseto_access_token: data.paseto_access_token,
      refresh_token: data.refresh_token,
    };
  };

  const handleRotateToken = async (refreshToken: string, oldTokenId?: string) => {
    if (!activeUid) throw new Error('Sign in required.');
    const res = await fetch('/api/auth/rotate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const data = (await res.json()) as {
      authorized: boolean;
      token_id: string;
      paseto_access_token: string;
      refresh_token: string;
      token_hash: string;
      expires_at_ms: number;
      label: string;
      error_code?: string;
    };
    if (!res.ok || !data.authorized) {
      throw new Error(data.error_code ?? 'Token rotation failed.');
    }
    if (oldTokenId) {
      if (isLocalMode && !user) {
        markLocalTokenRevoked(oldTokenId);
      } else {
        await markTokenRevoked(oldTokenId);
      }
    }
    const tokenInput = {
      tokenHash: data.token_hash,
      label: data.label,
      expiresAtMs: data.expires_at_ms,
    };
    const saved = isLocalMode && !user
      ? saveLocalTokenRecord(data.token_id, tokenInput)
      : await saveTokenRecord(activeUid, data.token_id, tokenInput);
    setTokens((prev) => [
      saved,
      ...prev.map((t) => (t.id === oldTokenId ? { ...t, revoked: true } : t)),
    ]);
    return {
      token_id: data.token_id,
      paseto_access_token: data.paseto_access_token,
      refresh_token: data.refresh_token,
    };
  };

  const handleRevokeToken = async (tokenId: string) => {
    await fetch('/api/auth/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token_id: tokenId }),
    });
    if (isLocalMode && !user) {
      markLocalTokenRevoked(tokenId);
    } else {
      await markTokenRevoked(tokenId);
    }
    setTokens((prev) => prev.map((t) => (t.id === tokenId ? { ...t, revoked: true } : t)));
  };

  const handleDeleteToken = async (tokenId: string) => {
    await fetch('/api/auth/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token_id: tokenId }),
    });
    if (isLocalMode && !user) {
      deleteLocalTokenRecord(tokenId);
    } else {
      await deleteTokenRecord(tokenId);
    }
    setTokens((prev) => prev.filter((t) => t.id !== tokenId));
  };

  const handleVoiceTurnComplete = async (payload: {
    repairedTranscript: string;
    channel1Vocal: string;
    confidence: number;
  }) => {
    if (!activeUid || !activeSession) return;
    const nextTurn = activeSession.turnCount + 1;
    const patch = {
      lastChannel1: payload.channel1Vocal.slice(0, 600),
      turnCount: nextTurn,
    };
    const logInput = {
      turnIndex: nextTurn,
      utterancePreview: payload.repairedTranscript.slice(0, 240),
      outcome: 'EXECUTED' as const,
      selectedTools: ['live_voice_stt_repair'],
      suppressedTools: [],
      confidence: payload.confidence,
      voeSurprisalNats:
        activeSession.channel2.metareasoning_controller.voe_surprisal_nats,
      metaEfficiencyScore:
        activeSession.channel2.metareasoning_controller.meta_efficiency_metric,
    };

    let log: AuditLogDoc;
    if (isLocalMode && !user) {
      updateLocalSession(activeSession.id, patch);
      log = appendLocalAuditLog(activeSession.id, logInput);
    } else {
      await updateMetacogSession(activeSession.id, patch);
      log = await appendAuditLog(activeUid, activeSession.id, logInput);
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, ...patch } : s)),
    );
    setAuditLogs((prev) => [log, ...prev]);
    await refreshEngineStatus();
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-sm text-[#9CA3AF]">
        Loading workspace...
      </div>
    );
  }

  if (!user && !isLocalMode) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-[#F3F4F6] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#111827] border border-[#1F2937] rounded-lg p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#F3F4F6]">
              MetaEye-Void
            </h1>
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              Sign in with Google for cloud sync across devices, or continue offline in local mode with browser storage (ideal for Termux).
            </p>
          </div>
          {authError && <p className="text-xs text-[#DC2626]">{authError}</p>}
          <div className="space-y-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="w-full px-4 py-2.5 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => {
                setAuthError(null);
                setIsLocalMode(true);
              }}
              className="w-full px-4 py-2.5 text-sm font-medium text-[#D1D5DB] hover:text-white border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
            >
              Continue offline (local mode)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F3F4F6] flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-[#1F2937] bg-[#0B1120] p-4 justify-between">
        <div className="space-y-6">
          <div className="px-3 pt-1">
            <span className="font-display text-lg font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap">
              MetaEye-Void
            </span>
          </div>

          <nav className="space-y-1" aria-label="Primary modules">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#111827] text-[#F3F4F6]'
                      : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#111827]/50'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#2563EB]' : 'text-[#6B7280]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="px-3 pt-4 border-t border-[#1F2937] space-y-1 text-xs text-[#6B7280]">
          <div className="text-[#D1D5DB] truncate">
            {profile?.displayName ?? user?.email ?? 'Local Workspace'}
          </div>
          <div>
            {profile?.role ?? 'CO_EXPLORER'} · {isLocalMode && !user ? 'Local mode' : 'Cloud sync'}
          </div>
        </div>
      </aside>

      {/* Mobile slide-over nav */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="w-60 bg-[#0B1120] border-r border-[#1F2937] p-4 flex flex-col gap-6">
            <div className="flex items-center justify-between px-2">
              <span className="font-display text-lg font-semibold text-[#F3F4F6]">
                MetaEye-Void
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-[#9CA3AF]"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md whitespace-nowrap ${
                      active ? 'bg-[#111827] text-[#F3F4F6]' : 'text-[#9CA3AF]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-[#1F2937] px-4 md:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm truncate">
              <span className="text-[#9CA3AF]">MetaEye-Void</span>
              <span className="mx-2 text-[#4B5563]">/</span>
              <span className="text-[#F3F4F6] font-medium">{currentNav.breadcrumb}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isLocalMode && !user) {
                setIsLocalMode(false);
                setLastTurn(null);
              } else {
                void logOut();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isLocalMode && !user ? 'Exit local mode' : 'Sign out'}
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-6xl w-full mx-auto space-y-6">
          {bannerError && (
            <div className="p-3 bg-[#111827] border border-[#DC2626]/60 rounded-md text-xs text-[#FCA5A5]">
              {bannerError}
            </div>
          )}

          {activeModule === 'overview' && (
            <OverviewPanel
              status={status}
              metricsText={metricsText}
              sessions={sessions}
              activeSession={activeSession}
              macros={macros}
              loading={dataLoading}
              onSelectSession={(id) => {
                setActiveSessionId(id);
                setLastTurn(null);
              }}
              onCreateSession={handleCreateSession}
              onDeleteSession={handleDeleteSession}
              onHotswap={handleHotswap}
              onRefreshStatus={refreshEngineStatus}
            />
          )}

          {activeModule === 'metacog' && (
            <MetacogPanel
              activeSession={activeSession}
              lastTurn={lastTurn}
              onRunTurn={handleRunTurn}
              onEnsureSession={() => handleCreateSession('Primary Session', 'EN')}
            />
          )}

          {activeModule === 'livevoice' && (
            <LiveVoicePanel
              activeSession={activeSession}
              onVoiceTurnComplete={handleVoiceTurnComplete}
            />
          )}

          {activeModule === 'macros' && (
            <MacrosPanel
              macros={macros}
              loading={dataLoading}
              onRequestCreateMacro={handleRequestCreateMacro}
              onRequestVerifyMacro={handleRequestVerifyMacro}
              onDeleteMacro={handleDeleteMacro}
            />
          )}

          {activeModule === 'embedder' && <EmbedderPanel />}

          {activeModule === 'discord' && (
            <DiscordAndAuthPanel
              status={status}
              profile={profile}
              activeSession={activeSession}
              tokens={tokens}
              auditLogs={auditLogs}
              onIssueToken={handleIssueToken}
              onRotateToken={handleRotateToken}
              onRevokeToken={handleRevokeToken}
              onDeleteToken={handleDeleteToken}
            />
          )}

          {activeModule === 'integration' && <IntegrationPanel />}

          {activeModule === 'guides' && <GuidesPanel />}
        </main>
      </div>

      <SovereignConfirmModal
        pending={pendingConfirm}
        onClose={() => setPendingConfirm(null)}
      />
    </div>
  );
}
export default App;
