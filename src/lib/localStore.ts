import { createClientDefaultScratchpad } from './firestoreService.ts';
import type {
  AuditLogDoc,
  MetacogSessionDoc,
  RefreshTokenDoc,
  ShorthandMacroDoc,
  UserProfileDoc,
} from '../types.ts';

const PREFIX = 'metaeye_void_local_v1';
export const LOCAL_USER_UID = 'local-termux-user';

function keyFor(name: string): string {
  return `${PREFIX}_${name}`;
}

function readList<T>(name: string): T[] {
  try {
    const raw = window.localStorage.getItem(keyFor(name));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(name: string, items: T[]): void {
  try {
    window.localStorage.setItem(keyFor(name), JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getLocalProfile(): UserProfileDoc {
  return {
    uid: LOCAL_USER_UID,
    email: 'local@device',
    displayName: 'Local Workspace',
    role: 'CO_EXPLORER',
    expertiseLevel: 'INTERMEDIATE',
  };
}

export function listLocalSessions(): MetacogSessionDoc[] {
  return readList<MetacogSessionDoc>('sessions');
}

export function createLocalSession(
  title: string,
  language: 'EN' | 'CZ' = 'EN',
  activeModelGen: 2 | 3 = 3,
  activeLayers: 2 | 4 | 8 | 16 | 20 = 20,
): MetacogSessionDoc {
  const scratchpad = createClientDefaultScratchpad();
  const now = new Date().toISOString();
  const doc: MetacogSessionDoc = {
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    ownerId: LOCAL_USER_UID,
    title: title.trim().slice(0, 120) || 'Local Session',
    activeModelGen,
    activeLayers,
    activeLanguage: language,
    biocomputerLevel: 8,
    activeMode: scratchpad.active_mode,
    mazeStage: scratchpad.maze_topology_tracker.active_stage,
    lockOpacityState: scratchpad.maze_topology_tracker.lock_opacity_state,
    tapInState: scratchpad.tap_in_protocol_state,
    precisionGamma: scratchpad.metareasoning_controller.precision_shadow_price_gamma,
    metaDPrime: scratchpad.metareasoning_controller.meta_d_prime_sensitivity,
    primaryDPrime: scratchpad.metareasoning_controller.primary_d_prime,
    lastChannel1: '',
    channel2: scratchpad,
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const next = [doc, ...listLocalSessions()];
  writeList('sessions', next);
  return doc;
}

export function updateLocalSession(
  sessionId: string,
  patch: Partial<MetacogSessionDoc>,
): void {
  const now = new Date().toISOString();
  const next = listLocalSessions().map((s) =>
    s.id === sessionId ? { ...s, ...patch, updatedAt: now } : s,
  );
  writeList('sessions', next);
}

export function deleteLocalSession(sessionId: string): void {
  writeList(
    'sessions',
    listLocalSessions().filter((s) => s.id !== sessionId),
  );
  writeList(
    'audit_logs',
    readList<AuditLogDoc>('audit_logs').filter((l) => l.sessionId !== sessionId),
  );
}

export function listLocalAuditLogs(sessionId: string): AuditLogDoc[] {
  return readList<AuditLogDoc>('audit_logs')
    .filter((l) => l.sessionId === sessionId)
    .sort((a, b) => b.turnIndex - a.turnIndex);
}

export function appendLocalAuditLog(
  sessionId: string,
  entry: Omit<AuditLogDoc, 'id' | 'ownerId' | 'sessionId' | 'createdAt'>,
): AuditLogDoc {
  const doc: AuditLogDoc = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ownerId: LOCAL_USER_UID,
    sessionId,
    turnIndex: Math.max(1, Math.round(entry.turnIndex)),
    utterancePreview: entry.utterancePreview.slice(0, 240),
    outcome: entry.outcome,
    selectedTools: entry.selectedTools.slice(0, 10),
    suppressedTools: entry.suppressedTools.slice(0, 10),
    confidence: Math.max(0, Math.min(1, Number(entry.confidence) || 0)),
    voeSurprisalNats: Math.max(0, Math.min(20, Number(entry.voeSurprisalNats) || 0)),
    metaEfficiencyScore: Math.max(-20, Math.min(20, Number(entry.metaEfficiencyScore) || 0)),
    createdAt: new Date().toISOString(),
  };
  writeList('audit_logs', [doc, ...readList<AuditLogDoc>('audit_logs')].slice(0, 500));
  return doc;
}

export function listLocalMacros(): ShorthandMacroDoc[] {
  return readList<ShorthandMacroDoc>('macros');
}

export function createLocalMacro(input: {
  macroTrigger: string;
  biocomputerLevels: string;
  formalExpansion: string;
  defaultOperator: string;
  deepjudgeWarrantScore: number;
  warrantVerified: boolean;
  staleHabitRiskFlag: boolean;
}): ShorthandMacroDoc {
  const now = new Date().toISOString();
  const doc: ShorthandMacroDoc = {
    id: `macro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ownerId: LOCAL_USER_UID,
    macroTrigger: input.macroTrigger.trim().slice(0, 120),
    biocomputerLevels: input.biocomputerLevels.trim().slice(0, 80) || 'L6-L8',
    formalExpansion: input.formalExpansion.trim().slice(0, 1000),
    defaultOperator: input.defaultOperator.trim().slice(0, 80) || 'opacify_parameter',
    deepjudgeWarrantScore: Math.max(0, Math.min(1, Number(input.deepjudgeWarrantScore) || 0)),
    warrantVerified: Boolean(input.warrantVerified),
    staleHabitRiskFlag: Boolean(input.staleHabitRiskFlag),
    createdAt: now,
    updatedAt: now,
  };
  writeList('macros', [doc, ...listLocalMacros()]);
  return doc;
}

export function updateLocalMacro(
  macroId: string,
  patch: Partial<ShorthandMacroDoc>,
): void {
  const now = new Date().toISOString();
  const next = listLocalMacros().map((m) =>
    m.id === macroId ? { ...m, ...patch, updatedAt: now } : m,
  );
  writeList('macros', next);
}

export function deleteLocalMacro(macroId: string): void {
  writeList(
    'macros',
    listLocalMacros().filter((m) => m.id !== macroId),
  );
}

export function listLocalTokens(): RefreshTokenDoc[] {
  return readList<RefreshTokenDoc>('tokens');
}

export function saveLocalTokenRecord(
  tokenId: string,
  input: { tokenHash: string; label: string; expiresAtMs: number },
): RefreshTokenDoc {
  const now = new Date().toISOString();
  const doc: RefreshTokenDoc = {
    id: tokenId,
    ownerId: LOCAL_USER_UID,
    tokenHash: input.tokenHash.toLowerCase(),
    label: input.label.trim().slice(0, 80) || 'workspace-session',
    revoked: false,
    expiresAtMs: Math.round(input.expiresAtMs),
    createdAt: now,
    updatedAt: now,
  };
  writeList('tokens', [doc, ...listLocalTokens()]);
  return doc;
}

export function markLocalTokenRevoked(tokenId: string): void {
  const now = new Date().toISOString();
  writeList(
    'tokens',
    listLocalTokens().map((t) =>
      t.id === tokenId ? { ...t, revoked: true, updatedAt: now } : t,
    ),
  );
}

export function deleteLocalTokenRecord(tokenId: string): void {
  writeList(
    'tokens',
    listLocalTokens().filter((t) => t.id !== tokenId),
  );
}
