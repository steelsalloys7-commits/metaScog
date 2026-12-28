import fs from 'node:fs';
import path from 'node:path';

export interface CoreConceptLayer {
  id: string;
  title: string;
  role: string;
  source_anchor: string;
  endpoints: string[];
}

export interface IntegrationEndpoint {
  method: 'GET' | 'POST';
  path: string;
  layer: string;
  gate: 'open' | 'sovereign_confirm' | 'token_scoped' | 'webhook_guarded';
  summary: string;
}

export interface LexForensicaAxiom {
  id: string;
  title: string;
  rule: string;
  enforcement: string;
  maps_to_layer: string;
}

export const CORE_CONCEPT_LAYERS: CoreConceptLayer[] = [
  {
    id: 'L0_QSSU_ContractGuard',
    title: 'QSS-U Contract Guard',
    role: 'Fail-closed startup verification of OpenAPI, SQL schema, and Proto3 contracts plus health/metrics probes.',
    source_anchor: 'src/engine.ts (verifyQssuContracts)',
    endpoints: ['GET /healthz', 'GET /metrics', 'GET /api/integration/manifest'],
  },
  {
    id: 'L1_Needle_Engine',
    title: 'Cactus Needle 3/2 Engine',
    role: '3,072-d deterministic FNV-1a embedder, tool registry, and hot-swappable Laddered SAN layer slices (2/4/8/16/20L).',
    source_anchor: 'src/engine.ts (CactusNeedleEngine)',
    endpoints: ['GET /api/tools', 'POST /api/embed', 'POST /api/model/hotswap'],
  },
  {
    id: 'L2_Metacog_DualChannel',
    title: 'Dual-Channel Metacognition',
    role: 'Channel 1 vocal summary (<=60 words) + Channel 2 scratchpad, ACT-R gate, Terminology Firewall, and Shorthand Macro vault.',
    source_anchor: 'src/engine.ts (MetacogAssistantEngine)',
    endpoints: [
      'POST /api/metacog/turn',
      'POST /api/macros/verify',
      'GET /api/sessions',
      'GET /api/sessions/:id',
    ],
  },
  {
    id: 'L3_LiveVoice_Interlock',
    title: 'LiveVoice Interlock',
    role: 'Precision-aware VAD, Parr POMDP hesitation pause holds, and Bayesian phonetic STT repair.',
    source_anchor: 'src/engine.ts (LiveVoiceApiModule)',
    endpoints: ['POST /api/voice/vad', 'POST /api/voice/utterance'],
  },
  {
    id: 'L4_Discord_Auth_Bridge',
    title: 'Discord & Scoped Auth Bridge',
    role: 'PASETOv4-format scoped token lifecycle and SSRF-safe Discord webhook bridge (dry-run when unset).',
    source_anchor: 'src/services/tokenStore.ts, src/services/discordBridge.ts',
    endpoints: [
      'POST /api/auth/authenticate',
      'POST /api/auth/validate',
      'POST /api/auth/rotate',
      'POST /api/auth/revoke',
      'GET /api/discord/status',
      'POST /api/discord/turn',
      'POST /api/discord/dispatch',
    ],
  },
];

export const INTEGRATION_ENDPOINTS: IntegrationEndpoint[] = [
  {
    method: 'GET',
    path: '/healthz',
    layer: 'L0_QSSU_ContractGuard',
    gate: 'open',
    summary: 'Service readiness, QSS-U State B status, engine slice, and Discord mode.',
  },
  {
    method: 'GET',
    path: '/metrics',
    layer: 'L0_QSSU_ContractGuard',
    gate: 'open',
    summary: 'Prometheus text format counters for turns, gated calls, suppressed calls, and voice frames.',
  },
  {
    method: 'GET',
    path: '/api/integration/manifest',
    layer: 'L0_QSSU_ContractGuard',
    gate: 'open',
    summary: 'Canonical combo-repo entry manifest with core-concept alignment and endpoint index.',
  },
  {
    method: 'GET',
    path: '/api/integration/lex-forensica',
    layer: 'L0_QSSU_ContractGuard',
    gate: 'open',
    summary: 'Lex Forensica Axioms local AI LLM format spec (?format=json|yaml|modelfile).',
  },
  {
    method: 'GET',
    path: '/api/debug/scanlog',
    layer: 'L0_QSSU_ContractGuard',
    gate: 'open',
    summary: 'Vacuum background layer status and redacted scanlog buffer (entries shown when debug enabled).',
  },
  {
    method: 'POST',
    path: '/api/debug/scanlog/toggle',
    layer: 'L0_QSSU_ContractGuard',
    gate: 'open',
    summary: 'Toggle SCANLOG_DEBUG mode at runtime and optionally trigger an immediate vacuum pass.',
  },
  {
    method: 'GET',
    path: '/api/tools',
    layer: 'L1_Needle_Engine',
    gate: 'open',
    summary: 'List registered Needle tool schemas, regex triggers, and embedding dimension (3,072).',
  },
  {
    method: 'POST',
    path: '/api/embed',
    layer: 'L1_Needle_Engine',
    gate: 'open',
    summary: 'Compute 3,072-d vector, optional pairwise cosine similarity, and ranked tool matches.',
  },
  {
    method: 'POST',
    path: '/api/model/hotswap',
    layer: 'L1_Needle_Engine',
    gate: 'open',
    summary: 'Switch active generation (2 or 3) and Laddered SAN slice depth (2, 4, 8, 16, 20).',
  },
  {
    method: 'POST',
    path: '/api/metacog/turn',
    layer: 'L2_Metacog_DualChannel',
    gate: 'sovereign_confirm',
    summary: 'Execute EN/CZ dual-channel turn with confidence gating and Sovereign I confirmation.',
  },
  {
    method: 'POST',
    path: '/api/macros/verify',
    layer: 'L2_Metacog_DualChannel',
    gate: 'sovereign_confirm',
    summary: 'Score macro warrant and enforce explicit Sovereign I confirmation before commit.',
  },
  {
    method: 'GET',
    path: '/api/sessions',
    layer: 'L2_Metacog_DualChannel',
    gate: 'open',
    summary: 'List active in-memory sessions and audit log count.',
  },
  {
    method: 'GET',
    path: '/api/sessions/:id',
    layer: 'L2_Metacog_DualChannel',
    gate: 'open',
    summary: 'Inspect Channel 2 scratchpad state for a specific session ID.',
  },
  {
    method: 'POST',
    path: '/api/voice/vad',
    layer: 'L3_LiveVoice_Interlock',
    gate: 'open',
    summary: 'Evaluate precision-aware VAD state and hesitation pause holds over PCM frames.',
  },
  {
    method: 'POST',
    path: '/api/voice/utterance',
    layer: 'L3_LiveVoice_Interlock',
    gate: 'sovereign_confirm',
    summary: 'Repair voice STT transcript phonetically and run completed turn.',
  },
  {
    method: 'POST',
    path: '/api/auth/authenticate',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'token_scoped',
    summary: 'Issue scoped access and refresh token pair bound to user, session, and role.',
  },
  {
    method: 'POST',
    path: '/api/auth/validate',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'token_scoped',
    summary: 'Validate scoped access token against expected user and session.',
  },
  {
    method: 'POST',
    path: '/api/auth/rotate',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'token_scoped',
    summary: 'Rotate refresh token and revoke previous token.',
  },
  {
    method: 'POST',
    path: '/api/auth/revoke',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'token_scoped',
    summary: 'Revoke a token record immediately by token_id.',
  },
  {
    method: 'GET',
    path: '/api/discord/status',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'open',
    summary: 'Check whether Discord webhook bridge is running in live or dry-run preview mode.',
  },
  {
    method: 'POST',
    path: '/api/discord/turn',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'sovereign_confirm',
    summary: 'Run metacognitive turn formatted for Discord bot channel interaction.',
  },
  {
    method: 'POST',
    path: '/api/discord/dispatch',
    layer: 'L4_Discord_Auth_Bridge',
    gate: 'webhook_guarded',
    summary: 'Dispatch redacted Channel 1/2 summary to Discord webhook or return dry-run preview.',
  },
];

export const LEX_FORENSICA_AXIOMS: LexForensicaAxiom[] = [
  {
    id: 'LF-01',
    title: 'Chain of Custody & Provenance',
    rule: 'Every factual claim must reference an explicit source ID, session turn, exhibit, or hash; unsourced claims are marked UNVERIFIED_PROVENANCE.',
    enforcement: 'HARD_FAIL_IF_MISSING',
    maps_to_layer: 'L2_Metacog_DualChannel',
  },
  {
    id: 'LF-02',
    title: 'Non-Fabrication & Null Preservation',
    rule: 'Never invent missing timestamps, citations, quotes, metrics, or actor intents. Emit UNRESOLVED_GAP when source data is absent.',
    enforcement: 'HARD_FAIL_ON_SYNTHESIS',
    maps_to_layer: 'L0_QSSU_ContractGuard',
  },
  {
    id: 'LF-03',
    title: 'Calibrated Burden of Proof',
    rule: 'Label each proposition as OBSERVED_FACT, CORROBORATED_INFERENCE, HYPOTHESIS, or UNRESOLVED_GAP using floors <0.10 suppress, 0.10–0.74 human gate, >=0.75 autonomous non-destructive.',
    enforcement: 'CONFIDENCE_GATE',
    maps_to_layer: 'L1_Needle_Engine',
  },
  {
    id: 'LF-04',
    title: 'Observation-Interpretation Separation',
    rule: 'Channel 1 delivers a concise grounded summary (<=60 words); Channel 2 stores structured analysis, provenance, and uncertainty entropy.',
    enforcement: 'DUAL_CHANNEL_SCHEMA',
    maps_to_layer: 'L2_Metacog_DualChannel',
  },
  {
    id: 'LF-05',
    title: 'Falsification & Competing Hypotheses',
    rule: 'Always record at least one plausible alternative or non-inculpatory hypothesis and state what evidence would falsify the primary claim.',
    enforcement: 'REQUIRED_FIELD',
    maps_to_layer: 'L2_Metacog_DualChannel',
  },
  {
    id: 'LF-06',
    title: 'Scope Containment (ACT-R Gate)',
    rule: 'Evaluate fragments against the active goal scheme and park tangents in act_r_buffer.parking_buffer.',
    enforcement: 'TOOL_GATE',
    maps_to_layer: 'L2_Metacog_DualChannel',
  },
  {
    id: 'LF-07',
    title: 'Terminology Firewall',
    rule: 'Disambiguate polysemous terms across legal-forensic, cybernetic, NLP, and everyday usage before applying any rule.',
    enforcement: 'TOOL_GATE',
    maps_to_layer: 'L2_Metacog_DualChannel',
  },
  {
    id: 'LF-08',
    title: 'Append-Only Auditability',
    rule: 'Record selected tools, suppressed tools, confidence, VoE surprisal, and confirmation outcomes for every evaluated turn.',
    enforcement: 'AUDIT_LOG',
    maps_to_layer: 'L4_Discord_Auth_Bridge',
  },
  {
    id: 'LF-09',
    title: 'Sovereign Human Authority',
    rule: 'Binding classifications, metaprogram rewrites, shorthand macro commits, and external dispatches require explicit Sovereign I confirmation.',
    enforcement: 'CONFIRMATION_MODAL',
    maps_to_layer: 'L4_Discord_Auth_Bridge',
  },
  {
    id: 'LF-10',
    title: 'Local-First Confidentiality & Redaction',
    rule: 'Zero telemetry; redact secrets, tokens, and unconsented personal identifiers before any external webhook or export.',
    enforcement: 'ENV_AND_REDACTION',
    maps_to_layer: 'L0_QSSU_ContractGuard',
  },
];

const ALLOWLISTED_ASSETS = {
  yaml: 'contracts/lex_forensica.llm.yaml',
  modelfile: 'contracts/Modelfile.lex-forensica',
} as const;

export function readLexForensicaAsset(
  projectRoot: string,
  kind: 'yaml' | 'modelfile',
): { filename: string; content: string } {
  const relPath = ALLOWLISTED_ASSETS[kind];
  const fullPath = path.join(projectRoot, relPath);
  return {
    filename: relPath,
    content: fs.readFileSync(fullPath, 'utf8'),
  };
}

export function buildIntegrationManifest(runtime: {
  active_generation: number;
  active_generation_label: string;
  active_layers: number;
  discord_mode: 'live' | 'dry-run';
  telemetry_disabled: boolean;
}) {
  return {
    repo: 'MetaEye-Void (Needle Metacog)',
    version: '3.1.0',
    entry_doc: 'INTEGRATION_ENTRY.md',
    qssu_state: 'STATE_B',
    offline_first: true,
    runtime: {
      language: 'TypeScript / Node.js',
      build_output: 'dist/client + dist/server/server.js',
      termux_entry: 'scripts/termux-start.sh',
      ...runtime,
    },
    persistence_adapters: {
      cloud_sync: 'Firebase Auth + Cloud Firestore (src/lib/firestoreService.ts)',
      offline_local: 'Browser localStorage (src/lib/localStore.ts)',
    },
    contracts: [
      'contracts/openapi.yaml',
      'contracts/schema.sql',
      'proto/needle_discord_metacog.proto',
      'contracts/lex_forensica.llm.yaml',
      'contracts/Modelfile.lex-forensica',
    ],
    confidence_gates: {
      suppress_below: 0.1,
      sovereign_confirm_range: [0.1, 0.74],
      autonomous_non_destructive_min: 0.75,
    },
    core_concepts: CORE_CONCEPT_LAYERS,
    endpoints: INTEGRATION_ENDPOINTS,
    lex_forensica: {
      id: 'lex-forensica-axioms-v1',
      axiom_count: LEX_FORENSICA_AXIOMS.length,
      yaml_endpoint: '/api/integration/lex-forensica?format=yaml',
      modelfile_endpoint: '/api/integration/lex-forensica?format=modelfile',
      json_endpoint: '/api/integration/lex-forensica?format=json',
    },
  };
}
