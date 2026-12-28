export type ModuleId =
  | 'overview'
  | 'metacog'
  | 'livevoice'
  | 'macros'
  | 'embedder'
  | 'discord'
  | 'integration';

export type SovereignRoleDb = 'SOVEREIGN_I' | 'CO_EXPLORER' | 'AUDITOR';
export type ExpertiseLevel = 'NOVICE' | 'INTERMEDIATE' | 'EXPERT';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName?: string;
  role: SovereignRoleDb;
  expertiseLevel: ExpertiseLevel;
  discordSnowflake?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Channel2Scratchpad {
  active_biocomputer_levels: string[];
  active_mode: string;
  tap_in_protocol_state: string;
  act_r_buffer: {
    current_goal_scheme: string;
    retrieved_chunk_id: string;
    relevance_justification: string;
    parking_buffer: string[];
  };
  metareasoning_controller: {
    estimated_uncertainty_entropy: string;
    precision_shadow_price_gamma: number;
    meta_d_prime_sensitivity: number;
    primary_d_prime: number;
    meta_efficiency_metric: number;
    rescue_anchor_active: boolean;
    voe_surprisal_nats: number;
    overthinking_suppressed: boolean;
    recursion_depth: number;
  };
  maze_topology_tracker: {
    active_stage: string;
    current_room_hypothesis: string;
    detected_blockade_device: string;
    lock_opacity_state: string;
    epistemological_crutch_bracket: string;
  };
  terminology_calibration_log: Array<{ term: string; canonical_mapping: string }>;
  shorthand_macro_registry: Array<{
    macro_id: string;
    macro_trigger: string;
    formal_expansion: string;
    deepjudge_warrant_score: number;
    warrant_verified: boolean;
  }>;
}

export interface MetacogSessionDoc {
  id: string;
  ownerId: string;
  title: string;
  activeModelGen: 2 | 3;
  activeLayers: 2 | 4 | 8 | 16 | 20;
  activeLanguage: 'EN' | 'CZ';
  biocomputerLevel: number;
  activeMode: string;
  mazeStage: string;
  lockOpacityState: string;
  tapInState: string;
  precisionGamma: number;
  metaDPrime: number;
  primaryDPrime: number;
  lastChannel1: string;
  channel2: Channel2Scratchpad;
  turnCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogDoc {
  id: string;
  ownerId: string;
  sessionId: string;
  turnIndex: number;
  utterancePreview: string;
  outcome: 'EXECUTED' | 'CONFIRMED' | 'REJECTED' | 'SUPPRESSED';
  selectedTools: string[];
  suppressedTools: string[];
  confidence: number;
  voeSurprisalNats: number;
  metaEfficiencyScore: number;
  createdAt?: unknown;
}

export interface ShorthandMacroDoc {
  id: string;
  ownerId: string;
  macroTrigger: string;
  biocomputerLevels: string;
  formalExpansion: string;
  defaultOperator: string;
  deepjudgeWarrantScore: number;
  warrantVerified: boolean;
  staleHabitRiskFlag: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RefreshTokenDoc {
  id: string;
  ownerId: string;
  tokenHash: string;
  label: string;
  revoked: boolean;
  expiresAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NeedleFunctionCall {
  name: string;
  arguments: Record<string, unknown>;
  confidence: number;
  triggered_by_regex: boolean;
}

export interface PendingConfirmationState {
  kind: 'turn' | 'macro_verify' | 'macro_create';
  title: string;
  reason: string;
  toolName: string;
  confidence: number;
  proposedMode: string;
  details: Record<string, unknown>;
  staleHabitRisk?: boolean;
  onConfirm: () => Promise<void>;
  onReject: () => Promise<void>;
}

export interface ToolRegistryItem {
  name: string;
  description: string;
  parameters_json_schema: Record<string, unknown>;
  regex_trigger: string | null;
}

export interface EngineStatusResponse {
  status: string;
  qssu_state: string;
  engine: string;
  active_generation: 2 | 3;
  active_generation_label: string;
  active_layers: 2 | 4 | 8 | 16 | 20;
  telemetry_disabled: boolean;
  runtime: string;
  discord: {
    configured: boolean;
    mode: 'live' | 'dry-run';
    has_bot_token: boolean;
  };
}

export interface TurnResponse {
  session_id: string;
  channel_1_vocal: string;
  channel_2_scratchpad: Channel2Scratchpad;
  confidence: number;
  requires_human_confirmation: boolean;
  pending_confirmation: {
    tool_name: string;
    arguments: Record<string, unknown>;
    confidence: number;
    reason: string;
    proposed_mode: string;
  } | null;
  function_calls: NeedleFunctionCall[];
  suppressed_calls: string[];
  reasoning: string;
  voe_surprisal_nats: number;
}
