import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';

export const EMBEDDING_DIM = 3072;
export const CONFIDENCE_FLOOR = 0.1;
export const AUTONOMOUS_ACT_THRESHOLD = 0.75;
export const MAX_VOCAL_WORDS = 60;

export class SystemError extends Error {
  public readonly code:
    | 'ContractGuardHalt'
    | 'NeedleEngineHalt'
    | 'AuthFailure'
    | 'VoiceError';

  constructor(
    code: 'ContractGuardHalt' | 'NeedleEngineHalt' | 'AuthFailure' | 'VoiceError',
    message: string,
  ) {
    const prefixes: Record<typeof code, string> = {
      ContractGuardHalt: 'STOP=Missing_database_schema_or_invalid_proto_spec',
      NeedleEngineHalt: 'STOP=Missing_cact_weights_or_invalid_tool_grammar_schema',
      AuthFailure: 'AuthFailure',
      VoiceError: 'VoicePipelineError',
    };
    super(`${prefixes[code]}: ${message}`);
    this.name = 'SystemError';
    this.code = code;
  }
}

export interface SanitizedRuntimeContext {
  telemetry_disabled: boolean;
  proot_sanitized: boolean;
  termux_bin_prepended: boolean;
  simulator_fallback: boolean;
}

export function sanitizeRuntimeEnvironment(): SanitizedRuntimeContext {
  process.env.NEEDLE_TELEMETRY = '0';
  process.env.DO_NOT_TRACK = '1';

  let prootSanitized = false;
  for (const key of ['ANDROID_ROOT', 'ANDROID_DATA'] as const) {
    if (process.env[key] !== undefined) {
      delete process.env[key];
      prootSanitized = true;
    }
  }

  return {
    telemetry_disabled:
      process.env.NEEDLE_TELEMETRY === '0' && process.env.DO_NOT_TRACK === '1',
    proot_sanitized: prootSanitized,
    termux_bin_prepended: false,
    simulator_fallback: true,
  };
}

export function verifyQssuContracts(
  openapiSpec: string,
  databaseSchema: string,
  protoSpec: string,
): void {
  if (
    openapiSpec.trim().length === 0 ||
    !openapiSpec.includes('openapi: 3.') ||
    !openapiSpec.includes('/api/embed')
  ) {
    throw new SystemError(
      'ContractGuardHalt',
      'OpenAPI_Spec missing required 3.x header or /api/embed path',
    );
  }

  const requiredTables = [
    'CREATE TABLE IF NOT EXISTS users',
    'CREATE TABLE IF NOT EXISTS sessions',
    'CREATE TABLE IF NOT EXISTS shorthand_macros',
    'CREATE TABLE IF NOT EXISTS tool_embeddings',
    'CREATE TABLE IF NOT EXISTS audit_logs',
  ];

  for (const table of requiredTables) {
    if (!databaseSchema.includes(table)) {
      throw new SystemError(
        'ContractGuardHalt',
        `Database_Schema missing table invariant: ${table}`,
      );
    }
  }

  if (
    !protoSpec.includes('syntax = "proto3";') ||
    !protoSpec.includes('service LiveVoiceService') ||
    !protoSpec.includes('service MetacogEngineService')
  ) {
    throw new SystemError(
      'ContractGuardHalt',
      'Proto3 specification missing LiveVoiceService or MetacogEngineService',
    );
  }
}

// ============================================================================
// MAC CORE: AuthEngine, TokenManager, MetricsExporter
// ============================================================================

export type SovereignRole = 'SovereignI' | 'CoExplorer' | 'Auditor';

export const AuthEngine = {
  evaluateAccess(
    role: SovereignRole,
    isMetaprogramRewrite: boolean,
    explicitHumanConfirmation: boolean,
  ): void {
    if (role === 'SovereignI') {
      if (isMetaprogramRewrite && !explicitHumanConfirmation) {
        throw new SystemError(
          'AuthFailure',
          "REQ-SEC-06 Violation: Metaprogram rewrite requires explicit Sovereign 'I' confirmation",
        );
      }
      return;
    }
    if (role === 'CoExplorer' && !isMetaprogramRewrite) {
      return;
    }
    throw new SystemError(
      'AuthFailure',
      'Insufficient role authority for requested biocomputer level operation',
    );
  },
};

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const U64_MASK = 0xffffffffffffffffn;
const GOLDEN_STEP = 0x9e3779b97f4a7c15n;

export class TokenManager {
  private readonly seed: Buffer;
  private readonly domain = Buffer.from('paseto-v4-local-domain', 'utf8');

  constructor(seed?: Buffer) {
    this.seed = seed ? Buffer.from(seed) : crypto.randomBytes(32);
  }

  issueScopedToken(userId: string, sessionId: string): string {
    const input = Buffer.concat([
      this.seed,
      this.domain,
      Buffer.from(userId, 'utf8'),
      Buffer.from(sessionId, 'utf8'),
    ]);
    let mac = FNV_OFFSET;
    for (const byte of input) {
      mac ^= BigInt(byte);
      mac = (mac * FNV_PRIME) & U64_MASK;
    }
    const hex = mac.toString(16).padStart(16, '0');
    return `v4.local.${userId}.${sessionId}.${hex}`;
  }

  verifyToken(token: string, expectedUser: string, expectedSession: string): boolean {
    const expected = this.issueScopedToken(expectedUser, expectedSession);
    const a = Buffer.from(token, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
}

export class MetricsExporter {
  public totalTurns = 0;
  public autonomousToolCalls = 0;
  public suppressedToolCalls = 0;
  public confirmationGatedCalls = 0;
  public liveVoiceFramesProcessed = 0;
  public metacogPauseHolds = 0;

  renderPrometheus(): string {
    return [
      '# HELP needle_total_turns Total processed metacognitive turns',
      '# TYPE needle_total_turns counter',
      `needle_total_turns ${this.totalTurns}`,
      '# HELP needle_autonomous_tool_calls Tool calls executed autonomously (c >= 0.75)',
      '# TYPE needle_autonomous_tool_calls counter',
      `needle_autonomous_tool_calls ${this.autonomousToolCalls}`,
      '# HELP needle_suppressed_tool_calls Tool calls withheld below 0.10 floor',
      '# TYPE needle_suppressed_tool_calls counter',
      `needle_suppressed_tool_calls ${this.suppressedToolCalls}`,
      '# HELP needle_confirmation_gated_calls Tool calls gated by Sovereign I modal (0.10 <= c < 0.75)',
      '# TYPE needle_confirmation_gated_calls counter',
      `needle_confirmation_gated_calls ${this.confirmationGatedCalls}`,
      '# HELP needle_live_voice_frames_processed Total 20ms PCM frames analyzed',
      '# TYPE needle_live_voice_frames_processed counter',
      `needle_live_voice_frames_processed ${this.liveVoiceFramesProcessed}`,
      '# HELP needle_metacog_pause_holds Total Parr POMDP dysfluency pause holds',
      '# TYPE needle_metacog_pause_holds counter',
      `needle_metacog_pause_holds ${this.metacogPauseHolds}`,
      '',
    ].join('\n');
  }
}

// ============================================================================
// CACTUS NEEDLE 3 / 2 ENGINE & 3,072-DIM TOOL EMBEDDER
// ============================================================================

export type NeedleGeneration = 2 | 3;

export function generationLabel(gen: NeedleGeneration): string {
  return gen === 2 ? 'Needle2Legacy14MB' : 'Needle3LadderedSAN';
}

export interface NeedleToolSchema {
  name: string;
  description: string;
  parameters_json_schema: Record<string, unknown>;
  regex_trigger: string | null;
  embedding_3072: number[];
}

export interface NeedleFunctionCall {
  name: string;
  arguments: Record<string, unknown>;
  confidence: number;
  triggered_by_regex: boolean;
}

export interface NeedleRunResult {
  function_calls: NeedleFunctionCall[];
  suppressed_calls: NeedleFunctionCall[];
  reasoning: string;
  confidence: number;
}

export function computeNeedle3072Embedding(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9_\p{L}\p{N}]+/u)
    .filter((s) => s.length > 0);

  for (let pos = 0; pos < tokens.length; pos++) {
    const tokenBytes = Buffer.from(tokens[pos], 'utf8');
    let h1 = FNV_OFFSET;
    for (const b of tokenBytes) {
      h1 ^= BigInt(b);
      h1 = (h1 * FNV_PRIME) & U64_MASK;
    }
    for (let k = 0n; k < 8n; k++) {
      const idx = Number(((h1 + ((k * GOLDEN_STEP) & U64_MASK)) & U64_MASK) % BigInt(EMBEDDING_DIM));
      const sign = ((h1 >> (k + 8n)) & 1n) === 0n ? 1 : -1;
      const positionalDecay = 1 / (1 + pos * 0.05);
      vec[idx] += sign * positionalDecay;
    }
  }

  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 1e-6) {
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      vec[i] /= norm;
    }
  }
  return vec;
}

export function cosineSimilarity3072(a: number[], b: number[]): number {
  if (a.length !== EMBEDDING_DIM || b.length !== EMBEDDING_DIM) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export class CactusNeedleEngine {
  public activeGeneration: NeedleGeneration = 3;
  public activeLayers = 20;
  public readonly registeredTools: NeedleToolSchema[] = [];
  private readonly compiledTriggers = new Map<string, RegExp>();

  constructor() {
    this.registerMetacogToolset();
  }

  private registerMetacogToolset(): void {
    const definitions: Array<{
      name: string;
      description: string;
      schema: Record<string, unknown>;
      pattern: string | null;
    }> = [
      {
        name: 'audit_biocomputer_metaprogram',
        description:
          "Audit a personal belief, stored program, or metaprogram across Lilly's 11-level biocomputer hierarchy and apply scientistic flattening.",
        schema: {
          type: 'object',
          required: ['target_belief_or_program'],
          properties: {
            target_belief_or_program: { type: 'string' },
            biocomputer_level: { type: 'integer', default: 7 },
            operation: { type: 'string', default: 'opacify_parameter' },
          },
        },
        pattern:
          '(?:^|[\\s.,!?;:])(audit|biocomputer|level\\s*[5-9]|metaprogram\\s+rule|scientistic|flattening|autopilot)(?=$|[\\s.,!?;:])',
      },
      {
        name: 'navigate_amnesic_maze',
        description:
          'Resolve an amnesic blockade, mental blank, blackout, melting maze, or locked door by opacifying the lock and applying The Key is No Key topological inversion.',
        schema: {
          type: 'object',
          required: ['blockade_metaphor'],
          properties: {
            blockade_metaphor: { type: 'string' },
            defense_mechanism: { type: 'string', default: 'habit_prior_lock' },
            sandbox_bracket: { type: 'string', default: 'inspect_lock_architecture' },
          },
        },
        pattern:
          '(?:^|[\\s.,!?;:])(amnesic|blockade|blackout|melting\\s+maze|melting\\s+floor|locked\\s+door|key\\s+is\\s+no\\s+key|mental\\s+blank|blok[aá]d[ay]|v[sš]echno\\s+zmizelo)(?=$|[\\s.,!?;:])',
      },
      {
        name: 'gate_actr_topic_relevance',
        description:
          'Evaluate topic relevance using the ACT-R 4-question retrieval gate, cache tangents to the parking buffer, or prune associative drift.',
        schema: {
          type: 'object',
          required: ['candidate_chunk', 'active_goal_scheme'],
          properties: {
            candidate_chunk: { type: 'string' },
            active_goal_scheme: { type: 'string' },
            triage_action: { type: 'string', default: 'on_path_core' },
          },
        },
        pattern:
          '(?:^|[\\s.,!?;:])(tangent|parking\\s+buffer|off\\s+topic|drift|act-r|relevance\\s+gate)(?=$|[\\s.,!?;:])',
      },
      {
        name: 'calibrate_terminology_firewall',
        description:
          'Disambiguate overlapping terms (metaprogram, desire, habit, projection, introspection, self) across NLP, psychoanalysis, cybernetics, and Active Inference.',
        schema: {
          type: 'object',
          required: ['polysemous_term'],
          properties: {
            polysemous_term: { type: 'string' },
            target_level: { type: 'string', default: 'L2_Cybernetic' },
          },
        },
        pattern:
          '(?:^|[\\s.,!?;:])(nlp|psychoanaly\\w*|conflat\\w*|disambiguat\\w*|polysem\\w*|folk\\s+desire)(?=$|[\\s.,!?;:])',
      },
      {
        name: 'manage_shorthand_macro',
        description:
          'Capture, verify, or invoke a personal metaprogrammatic shorthand macro or conceptual pact (Tap-In) in the Knowledge Vault.',
        schema: {
          type: 'object',
          required: ['macro_trigger'],
          properties: {
            macro_trigger: { type: 'string' },
            action: { type: 'string', default: 'formalize_new' },
            formal_expansion: { type: 'string', default: '' },
          },
        },
        pattern:
          "(?:^|[\\s.,!?;:])(let's\\s+call\\s+that|shorthand|macro|tap-in|glass-pane\\s+lock|z[aá]mek\\s+ze\\s+sklen[eě]n[eé]\\s+tabule|ulo[zž]\\s+to)(?=$|[\\s.,!?;:])",
      },
    ];

    for (const def of definitions) {
      const embedding = computeNeedle3072Embedding(`${def.name}: ${def.description}`);
      if (def.pattern) {
        this.compiledTriggers.set(def.name, new RegExp(def.pattern, 'iu'));
      }
      this.registeredTools.push({
        name: def.name,
        description: def.description,
        parameters_json_schema: def.schema,
        regex_trigger: def.pattern,
        embedding_3072: embedding,
      });
    }
  }

  hotSwap(generation: NeedleGeneration, layers: number): number {
    const start = performance.now();
    if (generation === 3 && ![2, 4, 8, 16, 20].includes(layers)) {
      throw new SystemError(
        'NeedleEngineHalt',
        `Invalid Laddered SAN slice depth: ${layers}. Supported depths: 2, 4, 8, 16, 20`,
      );
    }
    this.activeGeneration = generation;
    this.activeLayers = layers;
    return Math.round((performance.now() - start) * 1000);
  }

  runGrammarConstrainedTurn(utterance: string, topK: number): NeedleRunResult {
    const queryVec = computeNeedle3072Embedding(utterance);
    const lower = utterance.toLowerCase();

    const scored = this.registeredTools
      .map((tool) => {
        const trigger = this.compiledTriggers.get(tool.name);
        const regexHit = trigger ? trigger.test(utterance) : false;
        const sim = cosineSimilarity3072(queryVec, tool.embedding_3072);
        const calibratedScore = regexHit
          ? clamp(0.84 + sim * 0.15, 0.12, 0.99)
          : clamp(sim * 2.2, 0.01, 0.95);
        return { tool, confidence: calibratedScore, regexHit };
      })
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, topK);

    const functionCalls: NeedleFunctionCall[] = [];
    const suppressedCalls: NeedleFunctionCall[] = [];

    for (const { tool, confidence, regexHit } of scored) {
      if (!regexHit && confidence < 0.05) continue;
      const call: NeedleFunctionCall = {
        name: tool.name,
        arguments: this.synthesizeArgs(tool.name, utterance, lower),
        confidence,
        triggered_by_regex: regexHit,
      };
      if (confidence >= CONFIDENCE_FLOOR || regexHit) {
        if (regexHit || confidence >= 0.35) {
          functionCalls.push(call);
        } else {
          suppressedCalls.push(call);
        }
      } else {
        suppressedCalls.push(call);
      }
    }

    const topConfidence =
      functionCalls[0]?.confidence ?? suppressedCalls[0]?.confidence ?? 0.04;

    return {
      reasoning: `Laddered SAN (${generationLabel(this.activeGeneration)}, ${this.activeLayers}L) evaluated ${topK} pruned tools against byte-level grammar.`,
      confidence: topConfidence,
      function_calls: functionCalls,
      suppressed_calls: suppressedCalls,
    };
  }

  private synthesizeArgs(
    toolName: string,
    utterance: string,
    lower: string,
  ): Record<string, unknown> {
    switch (toolName) {
      case 'navigate_amnesic_maze':
        return {
          blockade_metaphor: lower.includes('melting')
            ? 'melting maze of rooms and floors'
            : lower.includes('blackout') || lower.includes('zmizelo')
              ? 'protective cognitive reset blackout'
              : 'amnesic blockade / locked door',
          defense_mechanism:
            lower.includes('childhood') || lower.includes('trauma')
              ? 'repression_coex'
              : 'habit_prior_lock',
          sandbox_bracket: 'inspect_lock_architecture',
        };
      case 'calibrate_terminology_firewall': {
        const candidates = [
          'metaprogram',
          'projection',
          'desire',
          'habit',
          'introspection',
          'self',
        ];
        const term = candidates.find((t) => lower.includes(t)) ?? 'metaprogram';
        return { polysemous_term: term, target_level: 'L2_Cybernetic' };
      }
      case 'manage_shorthand_macro': {
        const action =
          lower.includes('ulož to') || lower.includes('yes, lock')
            ? 'verify_warrant'
            : lower.includes("let's call that")
              ? 'formalize_new'
              : 'invoke_amortized';
        return {
          macro_trigger: 'Glass-Pane Lock / Zámek ze skleněné tabule',
          action,
          formal_expansion:
            'Amortized defensive habit prior E(pi) with transparent high gamma_C masquerading as an objective Level 1 reality constraint.',
        };
      }
      case 'gate_actr_topic_relevance':
        return {
          candidate_chunk: Array.from(utterance).slice(0, 64).join(''),
          active_goal_scheme: 'Biocomputer_Level_7_8_Audit',
          triage_action: 'cache_to_parking_buffer',
        };
      default:
        return {
          target_belief_or_program: Array.from(utterance).slice(0, 80).join(''),
          biocomputer_level: 7,
          operation: 'opacify_parameter',
        };
    }
  }
}

// ============================================================================
// METACOGNITION ENGINE, TYPE-2 SDT (meta-d') & ACCESS TAP-IN DIALECT
// ============================================================================

export interface ActRBufferState {
  current_goal_scheme: string;
  retrieved_chunk_id: string;
  relevance_justification: string;
  parking_buffer: string[];
}

export interface MetareasoningState {
  estimated_uncertainty_entropy: string;
  precision_shadow_price_gamma: number;
  meta_d_prime_sensitivity: number;
  primary_d_prime: number;
  meta_efficiency_metric: number;
  rescue_anchor_active: boolean;
  voe_surprisal_nats: number;
  overthinking_suppressed: boolean;
  recursion_depth: number;
}

export interface MazeTopologyState {
  active_stage: string;
  current_room_hypothesis: string;
  detected_blockade_device: string;
  lock_opacity_state: string;
  epistemological_crutch_bracket: string;
}

export interface TerminologyCalibrationEntry {
  term: string;
  canonical_mapping: string;
}

export interface ShorthandMacroRecord {
  macro_id: string;
  macro_trigger: string;
  formal_expansion: string;
  deepjudge_warrant_score: number;
  warrant_verified: boolean;
}

export interface Channel2Scratchpad {
  active_biocomputer_levels: string[];
  active_mode: string;
  tap_in_protocol_state: string;
  act_r_buffer: ActRBufferState;
  metareasoning_controller: MetareasoningState;
  maze_topology_tracker: MazeTopologyState;
  terminology_calibration_log: TerminologyCalibrationEntry[];
  shorthand_macro_registry: ShorthandMacroRecord[];
}

export interface AuditLogEntry {
  log_id: number;
  session_id: string;
  turn_index: number;
  selected_tools: string[];
  suppressed_tools: string[];
  confidence: number;
  voe_surprisal_nats: number;
  meta_efficiency_score: number;
  timestamp: number;
}

export function createDefaultScratchpad(): Channel2Scratchpad {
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

export interface ProcessTurnOutput {
  channel_1_vocal: string;
  channel_2_scratchpad: Channel2Scratchpad;
  run_result: NeedleRunResult;
  requires_human_confirmation: boolean;
  pending_confirmation: {
    tool_name: string;
    arguments: Record<string, unknown>;
    confidence: number;
    reason: string;
    proposed_mode: string;
  } | null;
  voe_surprisal_nats: number;
}

export function evaluateMacroWarrant(
  macroTrigger: string,
  formalExpansion: string,
): {
  deepjudge_warrant_score: number;
  stale_habit_risk_flag: boolean;
  rationale: string;
} {
  const triggerLen = macroTrigger.trim().length;
  const expansionWords = formalExpansion.trim().split(/\s+/).filter(Boolean).length;
  const lower = `${macroTrigger} ${formalExpansion}`.toLowerCase();

  let score = 0.55;
  if (triggerLen >= 4) score += 0.12;
  if (expansionWords >= 6) score += 0.15;
  if (
    lower.includes('prior') ||
    lower.includes('habit') ||
    lower.includes('level') ||
    lower.includes('gamma') ||
    lower.includes('policy') ||
    lower.includes('lock') ||
    lower.includes('metaprogram')
  ) {
    score += 0.14;
  }
  const staleRisk =
    lower.includes('always') ||
    lower.includes('never') ||
    lower.includes('objective reality') ||
    expansionWords < 4;

  const clamped = Number(clamp(staleRisk ? score - 0.12 : score, 0.15, 0.99).toFixed(3));
  return {
    deepjudge_warrant_score: clamped,
    stale_habit_risk_flag: staleRisk,
    rationale: staleRisk
      ? 'Absolute phrasing or sparse expansion detected; review for stale habit lock before confirming.'
      : 'Macro expansion maps cleanly to an inspectable metaprogrammatic parameter.',
  };
}

export class MetacogAssistantEngine {
  public readonly sessions = new Map<string, Channel2Scratchpad>();
  public readonly auditLogs: AuditLogEntry[] = [];
  private nextLogId = 1;

  constructor(
    public readonly needle: CactusNeedleEngine,
    public readonly metrics: MetricsExporter,
  ) {}

  static computeMetacognitiveEfficiency(
    metaDPrime: number,
    primaryDPrime: number,
  ): { score: number; rescueActive: boolean } {
    if (Math.abs(primaryDPrime) < 0.25) {
      return { score: metaDPrime - primaryDPrime, rescueActive: true };
    }
    return { score: metaDPrime / primaryDPrime, rescueActive: false };
  }

  static sanitizeChannel1Vocal(raw: string): string {
    const cleaned = raw.replace(/[*#`~]/g, '');
    const words = cleaned.trim().split(/\s+/).filter(Boolean);
    if (words.length <= MAX_VOCAL_WORDS) {
      return words.join(' ');
    }
    let truncated = words.slice(0, MAX_VOCAL_WORDS).join(' ');
    if (!truncated.endsWith('?') && !truncated.endsWith('.')) {
      truncated += '.';
    }
    return truncated;
  }

  static computeVoeAndOverthinkingGate(
    utterance: string,
    prosodicPauseMs: number,
    userIsExpert: boolean,
  ): { voeNats: number; suppressOverthinking: boolean } {
    const wordCount = utterance.trim().split(/\s+/).filter(Boolean).length;
    const voeNats = clamp(wordCount * 0.08 + prosodicPauseMs / 1000, 0.1, 4.5);
    const suppressOverthinking =
      voeNats < 0.55 || (userIsExpert && wordCount < 8 && prosodicPauseMs < 400);
    return { voeNats, suppressOverthinking };
  }

  processTurn(
    sessionId: string,
    utterance: string,
    language = 'EN',
    prosodicPauseMs = 0,
    userIsExpert = false,
    explicitConfirmation = false,
    existingScratchpad?: Channel2Scratchpad,
  ): ProcessTurnOutput {
    this.metrics.totalTurns += 1;
    const { voeNats, suppressOverthinking } =
      MetacogAssistantEngine.computeVoeAndOverthinkingGate(
        utterance,
        prosodicPauseMs,
        userIsExpert,
      );

    const runResult = this.needle.runGrammarConstrainedTurn(utterance, 5);
    if (runResult.suppressed_calls.length > 0) {
      this.metrics.suppressedToolCalls += runResult.suppressed_calls.length;
    }

    let scratchpad = existingScratchpad
      ? structuredClone(existingScratchpad)
      : this.sessions.get(sessionId);
    if (!scratchpad) {
      scratchpad = createDefaultScratchpad();
    }
    this.sessions.set(sessionId, scratchpad);

    const primaryCall = runResult.function_calls[0];
    const isMetaprogramRewrite =
      primaryCall?.name === 'manage_shorthand_macro' ||
      primaryCall?.name === 'audit_biocomputer_metaprogram';
    const confidenceGated =
      runResult.confidence >= CONFIDENCE_FLOOR &&
      runResult.confidence < AUTONOMOUS_ACT_THRESHOLD &&
      runResult.function_calls.length > 0;
    const requiresConfirmation =
      !explicitConfirmation && (confidenceGated || Boolean(isMetaprogramRewrite));

    if (requiresConfirmation && primaryCall) {
      this.metrics.confirmationGatedCalls += 1;
      const pendingReason =
        primaryCall.name === 'manage_shorthand_macro'
          ? 'REQ-SEC-06: Registering or verifying a shorthand macro requires explicit Sovereign confirmation.'
          : primaryCall.name === 'audit_biocomputer_metaprogram'
            ? 'REQ-SEC-06: Auditing or rewriting a level 7/8 metaprogram requires explicit Sovereign confirmation.'
            : `Confidence (${runResult.confidence.toFixed(2)}) sits below the autonomous threshold (${AUTONOMOUS_ACT_THRESHOLD}).`;

      return {
        channel_1_vocal:
          'This operation modifies metaprogrammatic state or falls below the autonomous confidence threshold. Please review and confirm to apply it.',
        channel_2_scratchpad: structuredClone(scratchpad),
        run_result: runResult,
        requires_human_confirmation: true,
        pending_confirmation: {
          tool_name: primaryCall.name,
          arguments: primaryCall.arguments,
          confidence: primaryCall.confidence,
          reason: pendingReason,
          proposed_mode:
            primaryCall.name === 'manage_shorthand_macro'
              ? 'SHORTHAND_CAPTURE'
              : 'BIOCOMPUTER_AUDIT',
        },
        voe_surprisal_nats: voeNats,
      };
    }

    scratchpad.metareasoning_controller.voe_surprisal_nats = voeNats;
    scratchpad.metareasoning_controller.overthinking_suppressed = suppressOverthinking;

    const eff = MetacogAssistantEngine.computeMetacognitiveEfficiency(
      scratchpad.metareasoning_controller.meta_d_prime_sensitivity,
      scratchpad.metareasoning_controller.primary_d_prime,
    );
    scratchpad.metareasoning_controller.meta_efficiency_metric = Number(
      eff.score.toFixed(4),
    );
    scratchpad.metareasoning_controller.rescue_anchor_active = eff.rescueActive;

    scratchpad.metareasoning_controller.recursion_depth =
      scratchpad.metareasoning_controller.recursion_depth >= 3
        ? 1
        : scratchpad.metareasoning_controller.recursion_depth + 1;

    if (runResult.function_calls.length > 0) {
      this.metrics.autonomousToolCalls += runResult.function_calls.length;
    }

    const lower = utterance.toLowerCase();
    const isCz =
      language.toUpperCase() === 'CZ' ||
      lower.includes('zámek') ||
      lower.includes('ulož to') ||
      lower.includes('zmizelo');

    let rawVocal: string;
    if (primaryCall) {
      switch (primaryCall.name) {
        case 'navigate_amnesic_maze':
          scratchpad.active_mode = 'MAZE_NAVIGATION';
          scratchpad.maze_topology_tracker = {
            active_stage: 'STAGE_3_OPACIFY_LOCK',
            current_room_hypothesis:
              'Repressive survival metaprogram guarding an overvalued prior',
            detected_blockade_device: 'REPRESSION_COEX',
            lock_opacity_state: 'OPACIFIED_INSPECTABLE',
            epistemological_crutch_bracket: 'AS_IF_FALSE_SANDBOX',
          };
          rawVocal = isCz
            ? 'Tato prázdnota není selháním paměti, ale aktivním ochranným metaprogramem sedmé úrovně. Místo abychom dveře vyráželi silou, prozkoumejme samotný zámek: jakému ohrožení se tento strážný program snaží předejít, kdyby se dveře otevřely?'
            : 'That mental blank is not a failure of recall, but an active level seven protective metaprogram doing its job. Instead of forcing the door open, let us inspect the lock itself: what does the guard program assume would happen to your system if that door opened?';
          break;
        case 'calibrate_terminology_firewall':
          scratchpad.active_mode = 'TERMINOLOGY_AUDIT';
          scratchpad.terminology_calibration_log.push({
            term: 'metaprogram',
            canonical_mapping:
              'L2 Lilly executive control over parallel routines vs commercial NLP static sorting filter',
          });
          rawVocal = isCz
            ? 'Oddělme tyto dvě roviny popisu, aby nedošlo k sémantickému posunu: komerční NLP označuje metaprogramem statický percepční filtr, zatímco v Lillyho biopočítači jde o rekurzivní exekutivní instrukci osmé úrovně. Kterou z těchto dvou vrstev nyní zkoumáme?'
            : "Let us separate those two levels of description first: commercial NLP uses metaprogram to mean a static perceptual sorting filter, whereas in Lilly's biocomputer it denotes level eight executive instructions that rewrite lower routines. Which of those two layers are we auditing right now?";
          break;
        case 'manage_shorthand_macro': {
          scratchpad.active_mode = 'SHORTHAND_CAPTURE';
          scratchpad.tap_in_protocol_state = 'PHASE_3_WEAK_MEASUREMENT_RESONANCE';
          const verified =
            explicitConfirmation || lower.includes('ulož to') || lower.includes('yes');
          scratchpad.shorthand_macro_registry.push({
            macro_id: `MACRO_${String(scratchpad.shorthand_macro_registry.length + 1).padStart(3, '0')}`,
            macro_trigger: String(
              primaryCall.arguments.macro_trigger ?? 'Glass-Pane Lock / Zámek ze skleněné tabule',
            ),
            formal_expansion: String(
              primaryCall.arguments.formal_expansion ??
                'Amortized habit prior E(pi) with transparent precision gamma_C masquerading as objective reality',
            ),
            deepjudge_warrant_score: 0.98,
            warrant_verified: verified,
          });
          rawVocal = isCz
            ? 'Zkratka Zámek ze skleněné tabule je nyní ověřena a uložena v naší znalostní bance. Když ji nyní aplikujeme na publikování kódu jako pouhou hypotézu coby-kdyby, jaká dětská obava se za tímto sklem skrývá?'
            : 'By naming that rule, you turned the locked room inside out into an empty balloon. Glass-Pane Lock is now recorded in your shorthand registry as a transparent habit policy masquerading as objective reality.';
          break;
        }
        case 'gate_actr_topic_relevance':
          scratchpad.active_mode = 'RELEVANCE_GATE';
          scratchpad.act_r_buffer.parking_buffer.push(
            Array.from(utterance).slice(0, 48).join(''),
          );
          rawVocal =
            'I have cached that tangential branch in our ACT-R parking buffer so we do not lose it. Returning to our active goal vector at level eight, how does that precision parameter shift your current action policy?';
          break;
        default:
          scratchpad.active_mode = 'BIOCOMPUTER_AUDIT';
          rawVocal =
            'Observing that internal rule shifts it from a transparent assumption into an inspectable level seven object. From the perspective of your central executive I, does that priority rule still serve your current environment?';
          break;
      }
    } else {
      rawVocal =
        'I am holding space with zero preprogrammed assumptions. Which room or metaprogrammatic rule in the biocomputer would your central I like to inspect first?';
    }

    const channel1 = MetacogAssistantEngine.sanitizeChannel1Vocal(rawVocal);
    const snapshot = structuredClone(scratchpad);

    this.auditLogs.push({
      log_id: this.nextLogId++,
      session_id: sessionId,
      turn_index: this.auditLogs.filter((l) => l.session_id === sessionId).length + 1,
      selected_tools: runResult.function_calls.map((c) => c.name),
      suppressed_tools: runResult.suppressed_calls.map((c) => c.name),
      confidence: runResult.confidence,
      voe_surprisal_nats: voeNats,
      meta_efficiency_score: snapshot.metareasoning_controller.meta_efficiency_metric,
      timestamp: Date.now(),
    });

    return {
      channel_1_vocal: channel1,
      channel_2_scratchpad: snapshot,
      run_result: runResult,
      requires_human_confirmation: false,
      pending_confirmation: null,
      voe_surprisal_nats: voeNats,
    };
  }
}

// ============================================================================
// LIVEVOICE API MODULE
// ============================================================================

export type LiveVoiceVadState =
  | 'Listening'
  | 'MetacogPauseHold'
  | 'DispatchingToNeedle'
  | 'SpeakingChannel1';

export interface LiveVoiceSession {
  session_id: string;
  vad_state: LiveVoiceVadState;
  accumulated_silence_ms: number;
  detected_word_repetitions: number;
  barge_in_triggered: boolean;
}

const STT_REPAIRS: Array<[string, string]> = [
  ['coax system', 'COEX system'],
  ['coax loop', 'COEX loop'],
  ['meta problem', 'metaprogram'],
  ['meta-problem', 'metaprogram'],
  ['actor buffer', 'ACT-R buffer'],
  ['day policy', 'dAI policy'],
  ['glass pain lock', 'Glass-Pane Lock'],
];

export class LiveVoiceApiModule {
  public readonly voiceSessions = new Map<string, LiveVoiceSession>();

  constructor(
    public readonly metacogEngine: MetacogAssistantEngine,
    public readonly metrics: MetricsExporter,
  ) {}

  getOrCreateSession(sessionId: string): LiveVoiceSession {
    let session = this.voiceSessions.get(sessionId);
    if (!session) {
      session = {
        session_id: sessionId,
        vad_state: 'Listening',
        accumulated_silence_ms: 0,
        detected_word_repetitions: 0,
        barge_in_triggered: false,
      };
      this.voiceSessions.set(sessionId, session);
    }
    return session;
  }

  static bayesianPhoneticSttRepair(rawTranscript: string): string {
    let repaired = rawTranscript;
    for (const [corrupt, canonical] of STT_REPAIRS) {
      const escaped = corrupt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?<=^|[\\s.,!?;:])${escaped}(?=$|[\\s.,!?;:])`, 'gi');
      repaired = repaired.replace(re, canonical);
    }
    return repaired;
  }

  evaluatePrecisionAwareVad(
    voiceSession: LiveVoiceSession,
    pcm16khzMono: number[],
    hasHesitationMarker: boolean,
  ): LiveVoiceVadState {
    this.metrics.liveVoiceFramesProcessed += 1;

    let rmsEnergy = 0;
    if (pcm16khzMono.length > 0) {
      let sumSq = 0;
      for (const sample of pcm16khzMono) {
        sumSq += sample * sample;
      }
      rmsEnergy = Math.sqrt(sumSq / pcm16khzMono.length);
    }

    if (rmsEnergy > 350) {
      if (voiceSession.vad_state === 'SpeakingChannel1') {
        voiceSession.barge_in_triggered = true;
      }
      voiceSession.accumulated_silence_ms = 0;
      if (hasHesitationMarker) {
        voiceSession.detected_word_repetitions += 1;
      }
      voiceSession.vad_state = 'Listening';
    } else {
      voiceSession.accumulated_silence_ms += 20;
      const thresholdMs =
        voiceSession.detected_word_repetitions > 0 || hasHesitationMarker ? 2200 : 800;

      if (
        voiceSession.accumulated_silence_ms < thresholdMs &&
        voiceSession.accumulated_silence_ms >= 400
      ) {
        this.metrics.metacogPauseHolds += 1;
        voiceSession.vad_state = 'MetacogPauseHold';
      } else if (voiceSession.accumulated_silence_ms >= thresholdMs) {
        voiceSession.vad_state = 'DispatchingToNeedle';
        voiceSession.detected_word_repetitions = 0;
      }
    }

    return voiceSession.vad_state;
  }

  processCompletedVoiceUtterance(
    voiceSession: LiveVoiceSession,
    whistleRawTranscript: string,
    language = 'EN',
  ): {
    transcript_repaired: string;
    channel_1_vocal: string;
    channel_2_scratchpad: Channel2Scratchpad;
    confidence: number;
  } {
    const repaired = LiveVoiceApiModule.bayesianPhoneticSttRepair(whistleRawTranscript);
    const result = this.metacogEngine.processTurn(
      voiceSession.session_id,
      repaired,
      language,
      voiceSession.accumulated_silence_ms,
      false,
    );
    voiceSession.vad_state = 'SpeakingChannel1';
    voiceSession.accumulated_silence_ms = 0;
    return {
      transcript_repaired: repaired,
      channel_1_vocal: result.channel_1_vocal,
      channel_2_scratchpad: result.channel_2_scratchpad,
      confidence: result.run_result.confidence,
    };
  }
}
