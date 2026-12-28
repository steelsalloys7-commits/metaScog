import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase.ts';
import { OperationType, handleFirestoreError } from './firestoreErrors.ts';
import type {
  AuditLogDoc,
  Channel2Scratchpad,
  MetacogSessionDoc,
  RefreshTokenDoc,
  ShorthandMacroDoc,
  UserProfileDoc,
} from '../types.ts';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

export function createClientDefaultScratchpad(): Channel2Scratchpad {
  return {
    active_biocomputer_levels: [
      'L6_Program',
      'L7_Metaprogram',
      'L8_SelfMetaprogrammer',
    ],
    active_mode: 'BASELINE_INTERLOCK',
    tap_in_protocol_state: 'PHASE_2_TAP_IN_LOCKED',
    act_r_buffer: {
      current_goal_scheme: 'Metasphere_Biocomputer_Audit',
      retrieved_chunk_id: 'CHUNK_INIT_00',
      relevance_justification: 'Q1-Q4 verified against sovereign session goal',
      parking_buffer: [],
    },
    metareasoning_controller: {
      estimated_uncertainty_entropy: 'LOW',
      precision_shadow_price_gamma: 0.65,
      meta_d_prime_sensitivity: 1.15,
      primary_d_prime: 1.05,
      meta_efficiency_metric: 1.095,
      rescue_anchor_active: false,
      voe_surprisal_nats: 0.42,
      overthinking_suppressed: false,
      recursion_depth: 1,
    },
    maze_topology_tracker: {
      active_stage: 'STAGE_0_OPEN',
      current_room_hypothesis: 'Baseline exploratory state',
      detected_blockade_device: 'NONE',
      lock_opacity_state: 'TRANSPARENT_UNEXAMINED',
      epistemological_crutch_bracket: 'NONE',
    },
    terminology_calibration_log: [],
    shorthand_macro_registry: [],
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as UserProfileDoc;
      if (user.displayName && user.displayName !== existing.displayName) {
        await updateDoc(ref, {
          displayName: user.displayName.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      }
      return {
        ...existing,
        displayName: user.displayName ?? existing.displayName,
      };
    }

    const email = (user.email ?? 'user@example.com').slice(0, 320);
    const profile = {
      uid,
      email,
      displayName: (user.displayName ?? email.split('@')[0]).slice(0, 120),
      role: 'CO_EXPLORER' as const,
      expertiseLevel: 'INTERMEDIATE' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return {
      uid,
      email,
      displayName: profile.displayName,
      role: 'CO_EXPLORER',
      expertiseLevel: 'INTERMEDIATE',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserSessions(uid: string): Promise<MetacogSessionDoc[]> {
  const path = 'sessions';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MetacogSessionDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMetacogSession(
  uid: string,
  title: string,
  language: 'EN' | 'CZ' = 'EN',
  activeModelGen: 2 | 3 = 3,
  activeLayers: 2 | 4 | 8 | 16 | 20 = 20,
): Promise<MetacogSessionDoc> {
  const sessionId = sanitizeId(`sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `sessions/${sessionId}`;
  const scratchpad = createClientDefaultScratchpad();
  const safeTitle = title.trim().slice(0, 120) || 'Metacog Session';

  try {
    await setDoc(doc(db, 'sessions', sessionId), {
      ownerId: uid,
      title: safeTitle,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: sessionId,
      ownerId: uid,
      title: safeTitle,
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
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMetacogSession(
  sessionId: string,
  patch: Partial<
    Pick<
      MetacogSessionDoc,
      | 'title'
      | 'activeModelGen'
      | 'activeLayers'
      | 'activeLanguage'
      | 'biocomputerLevel'
      | 'activeMode'
      | 'mazeStage'
      | 'lockOpacityState'
      | 'tapInState'
      | 'precisionGamma'
      | 'metaDPrime'
      | 'primaryDPrime'
      | 'lastChannel1'
      | 'channel2'
      | 'turnCount'
    >
  >,
): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'sessions', sessionId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMetacogSession(sessionId: string): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listSessionAuditLogs(
  uid: string,
  sessionId: string,
): Promise<AuditLogDoc[]> {
  const path = `sessions/${sessionId}/audit_logs`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('turnIndex', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLogDoc, 'id'>),
    }));
  } catch (error) {
    // Fallback without orderBy in case composite index is still building
    try {
      const qFallback = query(
        collection(db, path),
        where('ownerId', '==', uid),
        limit(100),
      );
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuditLogDoc, 'id'>),
        }))
        .sort((a, b) => b.turnIndex - a.turnIndex);
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function appendAuditLog(
  uid: string,
  sessionId: string,
  entry: Omit<AuditLogDoc, 'id' | 'ownerId' | 'sessionId' | 'createdAt'>,
): Promise<AuditLogDoc> {
  const logId = sanitizeId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `sessions/${sessionId}/audit_logs/${logId}`;
  const cleanEntry = {
    ownerId: uid,
    sessionId,
    turnIndex: Math.max(1, Math.min(100000, Math.round(entry.turnIndex))),
    utterancePreview: entry.utterancePreview.slice(0, 240),
    outcome: entry.outcome,
    selectedTools: entry.selectedTools.slice(0, 10),
    suppressedTools: entry.suppressedTools.slice(0, 10),
    confidence: Math.max(0, Math.min(1, Number(entry.confidence) || 0)),
    voeSurprisalNats: Math.max(0, Math.min(20, Number(entry.voeSurprisalNats) || 0)),
    metaEfficiencyScore: Math.max(-20, Math.min(20, Number(entry.metaEfficiencyScore) || 0)),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'sessions', sessionId, 'audit_logs', logId), cleanEntry);
    return {
      id: logId,
      ...cleanEntry,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserMacros(uid: string): Promise<ShorthandMacroDoc[]> {
  const path = 'shorthand_macros';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ShorthandMacroDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createShorthandMacro(
  uid: string,
  input: {
    macroTrigger: string;
    biocomputerLevels: string;
    formalExpansion: string;
    defaultOperator: string;
    deepjudgeWarrantScore: number;
    warrantVerified: boolean;
    staleHabitRiskFlag: boolean;
  },
): Promise<ShorthandMacroDoc> {
  const macroId = sanitizeId(`macro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `shorthand_macros/${macroId}`;
  const payload = {
    ownerId: uid,
    macroTrigger: input.macroTrigger.trim().slice(0, 120),
    biocomputerLevels: input.biocomputerLevels.trim().slice(0, 80) || 'L6-L8',
    formalExpansion: input.formalExpansion.trim().slice(0, 1000),
    defaultOperator: input.defaultOperator.trim().slice(0, 80) || 'opacify_parameter',
    deepjudgeWarrantScore: Math.max(0, Math.min(1, Number(input.deepjudgeWarrantScore) || 0)),
    warrantVerified: Boolean(input.warrantVerified),
    staleHabitRiskFlag: Boolean(input.staleHabitRiskFlag),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'shorthand_macros', macroId), payload);
    return {
      id: macroId,
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShorthandMacro(
  macroId: string,
  patch: Partial<
    Pick<
      ShorthandMacroDoc,
      | 'macroTrigger'
      | 'biocomputerLevels'
      | 'formalExpansion'
      | 'defaultOperator'
      | 'deepjudgeWarrantScore'
      | 'warrantVerified'
      | 'staleHabitRiskFlag'
    >
  >,
): Promise<void> {
  const path = `shorthand_macros/${macroId}`;
  try {
    await updateDoc(doc(db, 'shorthand_macros', macroId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShorthandMacro(macroId: string): Promise<void> {
  const path = `shorthand_macros/${macroId}`;
  try {
    await deleteDoc(doc(db, 'shorthand_macros', macroId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserTokens(uid: string): Promise<RefreshTokenDoc[]> {
  const path = 'refresh_tokens';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RefreshTokenDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTokenRecord(
  uid: string,
  tokenId: string,
  input: { tokenHash: string; label: string; expiresAtMs: number },
): Promise<RefreshTokenDoc> {
  const safeId = sanitizeId(tokenId);
  const path = `refresh_tokens/${safeId}`;
  const payload = {
    ownerId: uid,
    tokenHash: input.tokenHash.toLowerCase(),
    label: input.label.trim().slice(0, 80) || 'workspace-session',
    revoked: false,
    expiresAtMs: Math.round(input.expiresAtMs),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'refresh_tokens', safeId), payload);
    return {
      id: safeId,
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markTokenRevoked(tokenId: string): Promise<void> {
  const path = `refresh_tokens/${tokenId}`;
  try {
    await updateDoc(doc(db, 'refresh_tokens', tokenId), {
      revoked: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTokenRecord(tokenId: string): Promise<void> {
  const path = `refresh_tokens/${tokenId}`;
  try {
    await deleteDoc(doc(db, 'refresh_tokens', tokenId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
