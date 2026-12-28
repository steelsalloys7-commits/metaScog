import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  CactusNeedleEngine,
  EMBEDDING_DIM,
  LiveVoiceApiModule,
  MetacogAssistantEngine,
  MetricsExporter,
  type SovereignRole,
  SystemError,
  computeNeedle3072Embedding,
  cosineSimilarity3072,
  createDefaultScratchpad,
  evaluateMacroWarrant,
  generationLabel,
  sanitizeRuntimeEnvironment,
  verifyQssuContracts,
} from './src/engine.ts';
import { DiscordBotContext } from './src/discordBot.ts';
import {
  dispatchToDiscord,
  getDiscordStatus,
} from './src/services/discordBridge.ts';
import { ScopedTokenStore } from './src/services/tokenStore.ts';
import {
  LEX_FORENSICA_AXIOMS,
  buildIntegrationManifest,
  readLexForensicaAsset,
} from './src/services/integrationManifest.ts';
import { VacuumBackgroundLayer } from './src/services/vacuumLayer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// When running compiled JS from dist/server/server.js, step up two levels to repo root.
const projectRoot =
  path.basename(__dirname) === 'server' && path.basename(path.dirname(__dirname)) === 'dist'
    ? path.resolve(__dirname, '..', '..')
    : __dirname;

const runtimeCtx = sanitizeRuntimeEnvironment();

// QSS-U Contract Guard: halts immediately on missing or malformed contracts (State A)
const openapiSpec = fs.readFileSync(path.join(projectRoot, 'contracts/openapi.yaml'), 'utf8');
const databaseSchema = fs.readFileSync(path.join(projectRoot, 'contracts/schema.sql'), 'utf8');
const protoSpec = fs.readFileSync(
  path.join(projectRoot, 'proto/needle_discord_metacog.proto'),
  'utf8',
);
verifyQssuContracts(openapiSpec, databaseSchema, protoSpec);

const metrics = new MetricsExporter();
const needle = new CactusNeedleEngine();
const metacog = new MetacogAssistantEngine(needle, metrics);
const liveVoice = new LiveVoiceApiModule(metacog, metrics);
const discordCtx = new DiscordBotContext(metacog, liveVoice);
const tokenStore = new ScopedTokenStore();
const vacuumLayer = new VacuumBackgroundLayer({
  projectRoot,
  initialDebug: process.env.SCANLOG_DEBUG === '1' || process.env.SCANLOG_DEBUG === 'true',
  pruneTokensFn: () => tokenStore.pruneExpired(),
});
vacuumLayer.runVacuumPass('startup');
vacuumLayer.startBackgroundLoop(300_000);

const app = express();
app.use(express.json({ limit: '1mb' }));

function statusPayload() {
  return {
    status: 'OK',
    qssu_state: 'STATE_B',
    engine: 'Cactus_Needle_3_CQ2',
    active_generation: needle.activeGeneration,
    active_generation_label: generationLabel(needle.activeGeneration),
    active_layers: needle.activeLayers,
    telemetry_disabled: runtimeCtx.telemetry_disabled,
    runtime: 'nodejs',
    discord: getDiscordStatus(),
  };
}

app.get('/healthz', (_req: Request, res: Response) => {
  res.json(statusPayload());
});

app.get('/metrics', (_req: Request, res: Response) => {
  res.type('text/plain; version=0.0.4').send(metrics.renderPrometheus());
});

app.get('/api/tools', (_req: Request, res: Response) => {
  res.json({
    embedding_dim: EMBEDDING_DIM,
    tools: needle.registeredTools.map((t) => ({
      name: t.name,
      description: t.description,
      parameters_json_schema: t.parameters_json_schema,
      regex_trigger: t.regex_trigger,
    })),
  });
});

app.post('/api/embed', (req: Request, res: Response) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) {
    return res.status(400).json({ error: 'text must be a non-empty string' });
  }
  const vector = computeNeedle3072Embedding(text);
  const compareText =
    typeof req.body?.compare_text === 'string' ? req.body.compare_text.trim() : '';
  const pairwiseSimilarity = compareText
    ? Number(cosineSimilarity3072(vector, computeNeedle3072Embedding(compareText)).toFixed(6))
    : null;

  const toolMatches = needle.registeredTools
    .map((tool) => ({
      name: tool.name,
      description: tool.description,
      cosine_similarity: Number(cosineSimilarity3072(vector, tool.embedding_3072).toFixed(6)),
    }))
    .sort((a, b) => b.cosine_similarity - a.cosine_similarity);

  return res.json({
    dimension: EMBEDDING_DIM,
    model_generation: req.body?.model_generation === 2 ? 2 : 3,
    vector,
    pairwise_similarity: pairwiseSimilarity,
    tool_matches: toolMatches,
  });
});

app.post('/api/metacog/turn', (req: Request, res: Response) => {
  const sessionId =
    typeof req.body?.session_id === 'string' && req.body.session_id.trim()
      ? req.body.session_id.trim().slice(0, 128)
      : 'default-http-session';
  const utterance =
    typeof req.body?.utterance === 'string' && req.body.utterance.trim()
      ? req.body.utterance.slice(0, 4000)
      : 'Inspect amnesic blockade at the locked door';
  const language = req.body?.language === 'CZ' ? 'CZ' : 'EN';
  const prosodicPauseMs = Number.isFinite(req.body?.prosodic_pause_ms)
    ? Math.max(0, Math.min(30000, Number(req.body.prosodic_pause_ms)))
    : 0;
  const userIsExpert = Boolean(req.body?.user_is_expert);
  const explicitConfirmation = Boolean(req.body?.explicit_confirmation);
  const incomingScratchpad =
    req.body?.scratchpad_state && typeof req.body.scratchpad_state === 'object'
      ? req.body.scratchpad_state
      : undefined;

  const result = metacog.processTurn(
    sessionId,
    utterance,
    language,
    prosodicPauseMs,
    userIsExpert,
    explicitConfirmation,
    incomingScratchpad,
  );

  return res.json({
    session_id: sessionId,
    channel_1_vocal: result.channel_1_vocal,
    channel_2_scratchpad: result.channel_2_scratchpad,
    confidence: result.run_result.confidence,
    requires_human_confirmation: result.requires_human_confirmation,
    pending_confirmation: result.pending_confirmation,
    function_calls: result.run_result.function_calls,
    suppressed_calls: result.run_result.suppressed_calls.map((c) => c.name),
    reasoning: result.run_result.reasoning,
    voe_surprisal_nats: result.voe_surprisal_nats,
  });
});

app.post('/api/model/hotswap', (req: Request, res: Response) => {
  try {
    const generation = Number(req.body?.generation ?? req.body?.target_generation ?? 3);
    const layers = Number(req.body?.layers ?? req.body?.active_layers ?? 20);
    const result = discordCtx.handleModelHotswap(generation, layers);
    return res.json({ success: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Hot-swap failed';
    return res.status(400).json({ success: false, error: message });
  }
});

app.post('/api/macros/verify', (req: Request, res: Response) => {
  const macroTrigger =
    typeof req.body?.macro_trigger === 'string' ? req.body.macro_trigger.trim() : '';
  const formalExpansion =
    typeof req.body?.formal_expansion === 'string' ? req.body.formal_expansion.trim() : '';
  const approvedBySovereign = Boolean(req.body?.approved_by_sovereign_i);

  if (!macroTrigger || !formalExpansion) {
    return res.status(400).json({
      error: 'macro_trigger and formal_expansion are required.',
    });
  }

  const evaluation = evaluateMacroWarrant(macroTrigger, formalExpansion);
  if (!approvedBySovereign) {
    return res.status(200).json({
      warrant_verified: false,
      requires_human_confirmation: true,
      ...evaluation,
    });
  }

  return res.status(200).json({
    warrant_verified: true,
    requires_human_confirmation: false,
    ...evaluation,
  });
});

// Scoped Token Lifecycle Endpoints (/api/auth/*)
app.post('/api/auth/authenticate', (req: Request, res: Response) => {
  const userId =
    typeof req.body?.user_id === 'string' && req.body.user_id.trim()
      ? req.body.user_id.trim().slice(0, 128)
      : '';
  const sessionId =
    typeof req.body?.session_id === 'string' && req.body.session_id.trim()
      ? req.body.session_id.trim().slice(0, 128)
      : 'default-session';
  const label =
    typeof req.body?.label === 'string' && req.body.label.trim()
      ? req.body.label.trim().slice(0, 80)
      : 'workspace-session';
  const rawRole = String(req.body?.role ?? 'CoExplorer');
  const role: SovereignRole =
    rawRole === 'SovereignI' || rawRole === 'SOVEREIGN_I'
      ? 'SovereignI'
      : rawRole === 'Auditor' || rawRole === 'AUDITOR'
        ? 'Auditor'
        : 'CoExplorer';

  if (!userId) {
    return res.status(400).json({ authorized: false, error_code: 'MISSING_USER_ID' });
  }

  const pair = tokenStore.issue(userId, sessionId, role, label);
  return res.json({ authorized: true, ...pair });
});

app.post('/api/auth/validate', (req: Request, res: Response) => {
  const token =
    typeof req.body?.paseto_access_token === 'string' ? req.body.paseto_access_token.trim() : '';
  const expectedUser =
    typeof req.body?.expected_user_id === 'string' ? req.body.expected_user_id.trim() : undefined;
  const expectedSession =
    typeof req.body?.expected_session_id === 'string'
      ? req.body.expected_session_id.trim()
      : undefined;

  if (!token) {
    return res.status(400).json({ valid: false, role: '' });
  }

  const result = tokenStore.validateAccessToken(token, expectedUser, expectedSession);
  return res.json({
    valid: result.valid,
    role: result.role ?? '',
    user_id: result.userId ?? '',
    session_id: result.sessionId ?? '',
  });
});

app.post('/api/auth/rotate', (req: Request, res: Response) => {
  const refreshToken =
    typeof req.body?.refresh_token === 'string' ? req.body.refresh_token.trim() : '';
  if (!refreshToken) {
    return res.status(400).json({ authorized: false, error_code: 'MISSING_REFRESH_TOKEN' });
  }

  const rotated = tokenStore.rotate(refreshToken);
  if (!rotated) {
    return res.status(401).json({ authorized: false, error_code: 'INVALID_OR_REVOKED_TOKEN' });
  }

  return res.json({ authorized: true, ...rotated });
});

app.post('/api/auth/revoke', (req: Request, res: Response) => {
  const tokenId = typeof req.body?.token_id === 'string' ? req.body.token_id.trim() : '';
  if (!tokenId) {
    return res.status(400).json({ revoked: false, error: 'token_id is required' });
  }
  const revoked = tokenStore.revoke(tokenId);
  return res.json({ revoked });
});

// LiveVoice Endpoints
app.post('/api/voice/vad', (req: Request, res: Response) => {
  const sessionId =
    typeof req.body?.session_id === 'string' && req.body.session_id.trim()
      ? req.body.session_id.trim().slice(0, 128)
      : 'default-voice-session';
  const pcm: number[] = Array.isArray(req.body?.pcm_16khz_mono)
    ? req.body.pcm_16khz_mono.slice(0, 4096).map((v: unknown) => Number(v) || 0)
    : [];
  const hasHesitation = Boolean(req.body?.has_hesitation_marker);

  const session = liveVoice.getOrCreateSession(sessionId);
  const vadState = liveVoice.evaluatePrecisionAwareVad(session, pcm, hasHesitation);
  return res.json({
    session_id: sessionId,
    vad_state: vadState,
    accumulated_silence_ms: session.accumulated_silence_ms,
    detected_word_repetitions: session.detected_word_repetitions,
    barge_in_triggered: session.barge_in_triggered,
  });
});

app.post('/api/voice/utterance', (req: Request, res: Response) => {
  const sessionId =
    typeof req.body?.session_id === 'string' && req.body.session_id.trim()
      ? req.body.session_id.trim().slice(0, 128)
      : 'default-voice-session';
  const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
  if (!transcript) {
    return res.status(400).json({ error: 'transcript is required' });
  }
  const language = req.body?.language === 'CZ' ? 'CZ' : 'EN';
  const session = liveVoice.getOrCreateSession(sessionId);
  const out = liveVoice.processCompletedVoiceUtterance(session, transcript, language);
  return res.json({ session_id: sessionId, ...out });
});

// Discord Webhook Bridge Endpoints
app.get('/api/discord/status', (_req: Request, res: Response) => {
  res.json(getDiscordStatus());
});

app.post('/api/discord/turn', (req: Request, res: Response) => {
  try {
    const userId = String(req.body?.discord_user_id ?? 'anon').slice(0, 64);
    const channelId = String(req.body?.channel_id ?? 'default').slice(0, 64);
    const utterance = String(req.body?.utterance ?? '').trim().slice(0, 4000);
    if (!utterance) {
      return res.status(400).json({ error: 'utterance is required' });
    }
    const language = req.body?.language === 'CZ' ? 'CZ' : 'EN';
    const explicitConfirmation = Boolean(req.body?.explicit_confirmation);

    const out = discordCtx.handleDiscordTurn(
      userId,
      channelId,
      utterance,
      language,
      explicitConfirmation,
    );
    return res.json(out);
  } catch (err) {
    if (err instanceof SystemError && err.code === 'AuthFailure') {
      return res.status(403).json({ error: err.message });
    }
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' });
  }
});

app.post('/api/discord/dispatch', async (req: Request, res: Response) => {
  try {
    const sessionId =
      typeof req.body?.session_id === 'string' && req.body.session_id.trim()
        ? req.body.session_id.trim().slice(0, 128)
        : 'default-http-session';
    const channel1Vocal =
      typeof req.body?.channel_1_vocal === 'string' ? req.body.channel_1_vocal.slice(0, 2000) : '';
    const language = req.body?.language === 'CZ' ? 'CZ' : 'EN';
    const confidence = Number.isFinite(req.body?.confidence) ? Number(req.body.confidence) : 0;
    const explicitConfirmation = Boolean(req.body?.explicit_confirmation);
    const channel2 =
      req.body?.channel_2_scratchpad && typeof req.body.channel_2_scratchpad === 'object'
        ? req.body.channel_2_scratchpad
        : (metacog.sessions.get(sessionId) ?? createDefaultScratchpad());

    if (!channel1Vocal) {
      return res.status(400).json({ error: 'channel_1_vocal is required for dispatch.' });
    }

    const result = await dispatchToDiscord({
      sessionId,
      channel1Vocal,
      channel2,
      confidence,
      language,
      explicitConfirmation,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      dispatched: false,
      error: err instanceof Error ? err.message : 'Discord dispatch failed.',
    });
  }
});

app.get('/api/sessions', (_req: Request, res: Response) => {
  const items = Array.from(metacog.sessions.entries()).map(([id, state]) => ({
    session_id: id,
    active_mode: state.active_mode,
    tap_in_protocol_state: state.tap_in_protocol_state,
    maze_stage: state.maze_topology_tracker.active_stage,
    macro_count: state.shorthand_macro_registry.length,
  }));
  res.json({ sessions: items, audit_log_count: metacog.auditLogs.length });
});

app.get('/api/sessions/:id', (req: Request, res: Response) => {
  const state = metacog.sessions.get(req.params.id);
  if (!state) {
    return res.status(404).json({ error: 'Session not found' });
  }
  return res.json({ session_id: req.params.id, channel_2_scratchpad: state });
});

// Combo-Repo Integration Entry & Lex Forensica Local AI Format Endpoints
app.get('/api/integration/manifest', (_req: Request, res: Response) => {
  const discord = getDiscordStatus();
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.json(
    buildIntegrationManifest({
      active_generation: needle.activeGeneration,
      active_generation_label: generationLabel(needle.activeGeneration),
      active_layers: needle.activeLayers,
      discord_mode: discord.mode,
      telemetry_disabled: runtimeCtx.telemetry_disabled,
    }),
  );
});

app.get('/api/integration/lex-forensica', (req: Request, res: Response) => {
  const rawFormat = typeof req.query?.format === 'string' ? req.query.format.toLowerCase() : 'json';
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (rawFormat === 'yaml') {
      const asset = readLexForensicaAsset(projectRoot, 'yaml');
      return res.type('text/plain; charset=utf-8').send(asset.content);
    }
    if (rawFormat === 'modelfile') {
      const asset = readLexForensicaAsset(projectRoot, 'modelfile');
      return res.type('text/plain; charset=utf-8').send(asset.content);
    }
    const yamlAsset = readLexForensicaAsset(projectRoot, 'yaml');
    const modelfileAsset = readLexForensicaAsset(projectRoot, 'modelfile');
    return res.json({
      id: 'lex-forensica-axioms-v1',
      format: 'metaeye-void.local-llm-spec',
      axioms: LEX_FORENSICA_AXIOMS,
      files: {
        yaml: { filename: yamlAsset.filename, content: yamlAsset.content },
        modelfile: { filename: modelfileAsset.filename, content: modelfileAsset.content },
      },
      commands: {
        ollama_create: 'ollama create lex-forensica -f contracts/Modelfile.lex-forensica',
        ollama_run: 'OLLAMA_HOST=127.0.0.1:11434 ollama run lex-forensica',
      },
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to load Lex Forensica assets.',
    });
  }
});

// Vacuum Background Layer & Scanlog Debug Mode Endpoints
app.get('/api/debug/scanlog', (_req: Request, res: Response) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.json(vacuumLayer.getSnapshot());
});

app.post('/api/debug/scanlog/toggle', (req: Request, res: Response) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const nextEnabled =
    typeof req.body?.enabled === 'boolean'
      ? req.body.enabled
      : !vacuumLayer.isDebugEnabled();
  vacuumLayer.setDebugMode(nextEnabled);
  const vacuumResult =
    req.body?.run_vacuum === false ? null : vacuumLayer.runVacuumPass('manual_toggle');
  return res.json({
    ...vacuumLayer.getSnapshot(),
    vacuum_result: vacuumResult,
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const clientDir = path.join(projectRoot, 'dist/client');
    app.use(express.static(clientDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  const host = (process.env.HOST ?? '').trim() || '0.0.0.0';
  app.listen(port, host, () => {
    console.log(
      JSON.stringify({
        status: 'STATE_B_ACTIVE',
        bind: `${host}:${port}`,
        telemetry_disabled: runtimeCtx.telemetry_disabled,
        mode: isProd ? 'production' : 'development',
      }),
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
