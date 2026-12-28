import type { PdfDocumentInput } from './pdfGenerator.ts';

export type GuideSheetId = 'termux' | 'endpoints' | 'lex_forensica' | 'deploy';

export interface GuideCommandItem {
  id: string;
  sheet: GuideSheetId;
  label: string;
  command: string;
  note: string;
}

export interface GuideHintItem {
  id: string;
  sheet: GuideSheetId;
  text: string;
}

export interface GuideSheetMeta {
  id: GuideSheetId;
  title: string;
  shortLabel: string;
  filename: string;
  description: string;
}

export const GUIDE_SHEETS: GuideSheetMeta[] = [
  {
    id: 'termux',
    title: 'Termux Setup & Consent Flags',
    shortLabel: 'Termux',
    filename: 'termux-setup-guide.pdf',
    description:
      'Native Termux and PRoot Ubuntu prerequisites, procedural consent flags, scanlog debug toggle, and agreements log commands.',
  },
  {
    id: 'endpoints',
    title: 'Full 22-Endpoint Curl Sheet',
    shortLabel: 'Endpoints',
    filename: 'api-endpoints-sheet.pdf',
    description:
      'Every live MetaEye-Void endpoint grouped by layer (L0-L4) with copyable curl commands and confirmation gate notes.',
  },
  {
    id: 'lex_forensica',
    title: 'Lex Forensica Axioms & Local AI',
    shortLabel: 'Lex Forensica',
    filename: 'lex-forensica-guide.pdf',
    description:
      'All 10 evidentiary axioms (LF-01..LF-10), dual-channel JSON output rules, and local Ollama / llama.cpp build commands.',
  },
  {
    id: 'deploy',
    title: 'Docker, Fly.io & Verification',
    shortLabel: 'Deploy & Verify',
    filename: 'deploy-verify-guide.pdf',
    description:
      'Non-root container builds, sanitized environment defaults, inline contract checks, and Step 2 completeness verification.',
  },
];

export function buildGuideHints(): GuideHintItem[] {
  return [
    {
      id: 'h-termux-1',
      sheet: 'termux',
      text: 'Always keep the repository under $HOME (never /sdcard or /storage/*), because Android shared storage is mounted noexec.',
    },
    {
      id: 'h-termux-2',
      sheet: 'termux',
      text: 'Open http://127.0.0.1:3000 on the phone itself so Chrome grants secure-origin access for LiveVoice microphone and Google Sign-In.',
    },
    {
      id: 'h-termux-3',
      sheet: 'termux',
      text: 'Agreement decisions are stored locally with 0600 permissions at .termux-state/agreements.log; non-interactive runs fail closed with exit code 2 unless --accept-agreements is passed.',
    },
    {
      id: 'h-termux-4',
      sheet: 'termux',
      text: 'Overriding HOST to 0.0.0.0 triggers the always-fresh AG-03-LAN warning because non-loopback HTTP exposes the local server to LAN devices.',
    },
    {
      id: 'h-termux-5',
      sheet: 'termux',
      text: 'On older ARMv8.0 CPUs hitting Illegal instruction during vite build, build inside proot-distro login ubuntu or copy prebuilt dist/client/.',
    },
    {
      id: 'h-ep-1',
      sheet: 'endpoints',
      text: 'Confidence gate contract: below 0.10 suppressed, 0.10 to 0.74 requires Sovereign I confirmation, 0.75+ autonomous non-destructive only.',
    },
    {
      id: 'h-ep-2',
      sheet: 'endpoints',
      text: 'GET /api/debug/scanlog returns summary counters while quiet; entries appear only after enabling SCANLOG_DEBUG=1 or calling POST /api/debug/scanlog/toggle.',
    },
    {
      id: 'h-ep-3',
      sheet: 'endpoints',
      text: 'POST /api/discord/dispatch stays safely in dry-run preview mode unless DISCORD_WEBHOOK_URL is configured server-side.',
    },
    {
      id: 'h-ep-4',
      sheet: 'endpoints',
      text: 'All token endpoints (/api/auth/*) operate with scoped PASETOv4-format bindings; expired tokens are pruned automatically by the background vacuum layer.',
    },
    {
      id: 'h-lf-1',
      sheet: 'lex_forensica',
      text: 'LF-01 Provenance & LF-02 Non-Fabrication: cite explicit source IDs or turn indices; emit UNRESOLVED_GAP rather than inventing missing facts.',
    },
    {
      id: 'h-lf-2',
      sheet: 'lex_forensica',
      text: 'LF-03 Burden of Proof & LF-04 Separation: classify claims (OBSERVED_FACT, CORROBORATED_INFERENCE, HYPOTHESIS, UNRESOLVED_GAP) and cap Channel 1 at 60 words.',
    },
    {
      id: 'h-lf-3',
      sheet: 'lex_forensica',
      text: 'LF-05 Falsification & LF-06 Scope Gate: record at least one competing hypothesis with falsification condition; park tangents in parking_buffer.',
    },
    {
      id: 'h-lf-4',
      sheet: 'lex_forensica',
      text: 'LF-07 Terminology Firewall & LF-08 Auditability: disambiguate EN/CZ polysemous terms and log selected, suppressed, and gated tool calls.',
    },
    {
      id: 'h-lf-5',
      sheet: 'lex_forensica',
      text: 'LF-09 Sovereign Authority & LF-10 Confidentiality: gate binding actions on explicit human approval and never echo raw tokens or webhook URLs.',
    },
    {
      id: 'h-dep-1',
      sheet: 'deploy',
      text: 'The Docker runtime uses a minimal non-root Node.js 22 Alpine image running plain node dist/server/server.js with zero build tools at runtime.',
    },
    {
      id: 'h-dep-2',
      sheet: 'deploy',
      text: 'Keep .env local and uncommitted; .env.example contains sanitized defaults (HOST=127.0.0.1, SCANLOG_DEBUG=0, empty webhook placeholders).',
    },
    {
      id: 'h-dep-3',
      sheet: 'deploy',
      text: 'Run npm run verify:all before deploying to confirm all 5 contracts, zero stale references, zero unfinished stubs, 22 mounted endpoints, and a live smoke check.',
    },
  ];
}

export function buildGuideCommands(baseUrl: string): GuideCommandItem[] {
  const origin = baseUrl.replace(/\/+$/, '');
  return [
    // Termux setup & consent flags
    {
      id: 't-pkg-native',
      sheet: 'termux',
      label: 'Native Termux prerequisites',
      command: 'pkg update && pkg upgrade -y && pkg install -y nodejs-lts git python make clang esbuild termux-api',
      note: 'Install Termux:API companion app for wake lock and notification hooks.',
    },
    {
      id: 't-pkg-proot',
      sheet: 'termux',
      label: 'PRoot Ubuntu setup (ARMv8.0 safe)',
      command: 'pkg install -y proot-distro && proot-distro install ubuntu && proot-distro login ubuntu',
      note: 'Recommended if older phone CPUs hit Illegal instruction on native bundlers.',
    },
    {
      id: 't-chmod',
      sheet: 'termux',
      label: 'Mark scripts executable',
      command: 'chmod +x scripts/inline-scan-contracts.mjs scripts/lib/termux-consent.sh scripts/termux-bootstrap.sh scripts/termux-start.sh scripts/termux-agreements.sh',
      note: 'Run inside $HOME/metaeye-void before first launch.',
    },
    {
      id: 't-dry-run',
      sheet: 'termux',
      label: 'Preview bootstrap without changes',
      command: 'bash scripts/termux-bootstrap.sh --dry-run',
      note: 'Shows AG-01, AG-02, ST-00, and inline contract stages read-only.',
    },
    {
      id: 't-bootstrap',
      sheet: 'termux',
      label: 'Interactive bootstrap & build',
      command: 'bash scripts/termux-bootstrap.sh',
      note: 'Runs pre-install scan, npm install, ARM64 checks, Vite build, and tsc server build.',
    },
    {
      id: 't-bootstrap-debug',
      sheet: 'termux',
      label: 'Bootstrap with scanlog debug mode',
      command: 'bash scripts/termux-bootstrap.sh --debug',
      note: 'Appends redacted SHA hashes and vacuum stats to .termux-state/scanlog.log (500-line cap).',
    },
    {
      id: 't-bootstrap-ci',
      sheet: 'termux',
      label: 'Non-interactive explicit opt-in',
      command: 'bash scripts/termux-bootstrap.sh --non-interactive --accept-agreements --no-debug',
      note: 'Without --accept-agreements, non-interactive shells fail closed with exit code 2.',
    },
    {
      id: 't-start',
      sheet: 'termux',
      label: 'Start local loopback server',
      command: 'bash scripts/termux-start.sh',
      note: 'Default HOST=127.0.0.1, PORT=3000; checks AG-03, optional .env key names (ST-03), and wake lock (ST-02).',
    },
    {
      id: 't-start-port',
      sheet: 'termux',
      label: 'Start on alternate port with debug',
      command: 'PORT=3030 bash scripts/termux-start.sh --scanlog',
      note: 'Avoids EADDRINUSE conflicts while enabling /api/debug/scanlog entries.',
    },
    {
      id: 't-agreements',
      sheet: 'termux',
      label: 'Inspect or reset agreements log',
      command: 'bash scripts/termux-agreements.sh\nbash scripts/termux-agreements.sh --reset',
      note: 'Displays AG-01..AG-03 / ST-00..ST-03 registry and .termux-state/agreements.log.',
    },
    {
      id: 't-arm64-css',
      sheet: 'termux',
      label: 'Manual lightningcss ARM64 workaround',
      command: 'npm install --no-save lightningcss-android-arm64',
      note: 'Fixes missing lightningcss.android-arm64.node on Android Bionic.',
    },

    // Full 22-endpoint curl sheet (L0 -> L4)
    {
      id: 'ep-01',
      sheet: 'endpoints',
      label: '01 · GET /healthz (L0 Open)',
      command: `curl -s ${origin}/healthz`,
      note: 'Service readiness, QSS-U State B, active Needle slice, Discord mode.',
    },
    {
      id: 'ep-02',
      sheet: 'endpoints',
      label: '02 · GET /metrics (L0 Open)',
      command: `curl -s ${origin}/metrics`,
      note: 'Prometheus exposition counters for turns, gated calls, suppressed calls, voice frames.',
    },
    {
      id: 'ep-03',
      sheet: 'endpoints',
      label: '03 · GET /api/integration/manifest (L0 Open)',
      command: `curl -s ${origin}/api/integration/manifest`,
      note: 'Combo-repo alignment manifest across 5 layers and 22 endpoints.',
    },
    {
      id: 'ep-04',
      sheet: 'endpoints',
      label: '04 · GET /api/integration/lex-forensica (L0 Open)',
      command: `curl -s '${origin}/api/integration/lex-forensica?format=json'`,
      note: 'Supports format=json, format=yaml, or format=modelfile.',
    },
    {
      id: 'ep-05',
      sheet: 'endpoints',
      label: '05 · GET /api/debug/scanlog (L0 Open)',
      command: `curl -s ${origin}/api/debug/scanlog`,
      note: 'Vacuum pass counts and contract status; entries visible only when debug is enabled.',
    },
    {
      id: 'ep-06',
      sheet: 'endpoints',
      label: '06 · POST /api/debug/scanlog/toggle (L0 Open)',
      command: `curl -s -X POST ${origin}/api/debug/scanlog/toggle -H 'Content-Type: application/json' -d '{"enabled":true,"run_vacuum":true}'`,
      note: 'Toggles SCANLOG_DEBUG at runtime and optionally triggers an immediate vacuum pass.',
    },
    {
      id: 'ep-07',
      sheet: 'endpoints',
      label: '07 · GET /api/tools (L1 Open)',
      command: `curl -s ${origin}/api/tools`,
      note: 'Lists registered Needle tool schemas, regex triggers, and embedding dim (3,072).',
    },
    {
      id: 'ep-08',
      sheet: 'endpoints',
      label: '08 · POST /api/embed (L1 Open)',
      command: `curl -s -X POST ${origin}/api/embed -H 'Content-Type: application/json' -d '{"text":"Lex Forensica provenance","compare_text":"chain of custody"}'`,
      note: 'Returns 3,072-d vector, pairwise cosine similarity, and ranked tool matches.',
    },
    {
      id: 'ep-09',
      sheet: 'endpoints',
      label: '09 · POST /api/model/hotswap (L1 Open)',
      command: `curl -s -X POST ${origin}/api/model/hotswap -H 'Content-Type: application/json' -d '{"generation":3,"layers":16}'`,
      note: 'Switches between Needle 3 (2/4/8/16/20L) and Needle 2 (14MB Core).',
    },
    {
      id: 'ep-10',
      sheet: 'endpoints',
      label: '10 · POST /api/metacog/turn (L2 Sovereign Gate)',
      command: `curl -s -X POST ${origin}/api/metacog/turn -H 'Content-Type: application/json' -d '{"session_id":"cli-1","utterance":"Inspect amnesic blockade","language":"EN","explicit_confirmation":false}'`,
      note: 'Dual-channel EN/CZ turn; set explicit_confirmation=true only after human approval.',
    },
    {
      id: 'ep-11',
      sheet: 'endpoints',
      label: '11 · POST /api/macros/verify (L2 Sovereign Gate)',
      command: `curl -s -X POST ${origin}/api/macros/verify -H 'Content-Type: application/json' -d '{"macro_trigger":"glass-lock","formal_expansion":"Audit transparent prior","approved_by_sovereign_i":false}'`,
      note: 'Scores macro warrant and enforces Sovereign I confirmation gate.',
    },
    {
      id: 'ep-12',
      sheet: 'endpoints',
      label: '12 · GET /api/sessions (L2 Open)',
      command: `curl -s ${origin}/api/sessions`,
      note: 'Lists active in-memory sessions and audit log count.',
    },
    {
      id: 'ep-13',
      sheet: 'endpoints',
      label: '13 · GET /api/sessions/:id (L2 Open)',
      command: `curl -s ${origin}/api/sessions/cli-1`,
      note: 'Fetches Channel 2 scratchpad state for a session ID.',
    },
    {
      id: 'ep-14',
      sheet: 'endpoints',
      label: '14 · POST /api/voice/vad (L3 Open)',
      command: `curl -s -X POST ${origin}/api/voice/vad -H 'Content-Type: application/json' -d '{"session_id":"voice-1","pcm_16khz_mono":[0.01,0.02,-0.01],"has_hesitation_marker":true}'`,
      note: 'Evaluates precision-aware VAD and hesitation pause holds over PCM samples.',
    },
    {
      id: 'ep-15',
      sheet: 'endpoints',
      label: '15 · POST /api/voice/utterance (L3 Sovereign Gate)',
      command: `curl -s -X POST ${origin}/api/voice/utterance -H 'Content-Type: application/json' -d '{"session_id":"voice-1","transcript":"inspect locked door","language":"EN"}'`,
      note: 'Runs Bayesian phonetic STT repair and dispatches completed voice turn.',
    },
    {
      id: 'ep-16',
      sheet: 'endpoints',
      label: '16 · POST /api/auth/authenticate (L4 Token Scoped)',
      command: `curl -s -X POST ${origin}/api/auth/authenticate -H 'Content-Type: application/json' -d '{"user_id":"local-user","session_id":"cli-1","role":"CoExplorer","label":"cli"}'`,
      note: 'Issues scoped PASETOv4-format access and refresh token pair.',
    },
    {
      id: 'ep-17',
      sheet: 'endpoints',
      label: '17 · POST /api/auth/validate (L4 Token Scoped)',
      command: `curl -s -X POST ${origin}/api/auth/validate -H 'Content-Type: application/json' -d '{"paseto_access_token":"$ACCESS_TOKEN","expected_user_id":"local-user","expected_session_id":"cli-1"}'`,
      note: 'Validates token binding against expected user and session IDs.',
    },
    {
      id: 'ep-18',
      sheet: 'endpoints',
      label: '18 · POST /api/auth/rotate (L4 Token Scoped)',
      command: `curl -s -X POST ${origin}/api/auth/rotate -H 'Content-Type: application/json' -d '{"refresh_token":"$REFRESH_TOKEN"}'`,
      note: 'Issues a new token pair and revokes the previous refresh token.',
    },
    {
      id: 'ep-19',
      sheet: 'endpoints',
      label: '19 · POST /api/auth/revoke (L4 Token Scoped)',
      command: `curl -s -X POST ${origin}/api/auth/revoke -H 'Content-Type: application/json' -d '{"token_id":"$TOKEN_ID"}'`,
      note: 'Revokes a token immediately by token_id.',
    },
    {
      id: 'ep-20',
      sheet: 'endpoints',
      label: '20 · GET /api/discord/status (L4 Open)',
      command: `curl -s ${origin}/api/discord/status`,
      note: 'Reports live webhook vs dry-run preview mode.',
    },
    {
      id: 'ep-21',
      sheet: 'endpoints',
      label: '21 · POST /api/discord/turn (L4 Sovereign Gate)',
      command: `curl -s -X POST ${origin}/api/discord/turn -H 'Content-Type: application/json' -d '{"discord_user_id":"user-1","channel_id":"ch-1","utterance":"Audit autopilot rule","language":"EN","explicit_confirmation":false}'`,
      note: 'Executes metacog turn framed for Discord bot context.',
    },
    {
      id: 'ep-22',
      sheet: 'endpoints',
      label: '22 · POST /api/discord/dispatch (L4 Webhook Guard)',
      command: `curl -s -X POST ${origin}/api/discord/dispatch -H 'Content-Type: application/json' -d '{"session_id":"cli-1","channel_1_vocal":"Grounded summary.","language":"EN","confidence":0.82,"explicit_confirmation":true}'`,
      note: 'Sends SSRF-guarded embed when DISCORD_WEBHOOK_URL is set, or returns dry-run preview.',
    },

    // Lex Forensica & local AI commands
    {
      id: 'lf-fetch-yaml',
      sheet: 'lex_forensica',
      label: 'Download Lex Forensica YAML spec',
      command: `curl -s '${origin}/api/integration/lex-forensica?format=yaml' -o lex_forensica.llm.yaml`,
      note: 'Contains LF-01..LF-10 axioms, decoding profile, dual-channel JSON schema, and EN/CZ firewall.',
    },
    {
      id: 'lf-fetch-modelfile',
      sheet: 'lex_forensica',
      label: 'Download Ollama Modelfile',
      command: `curl -s '${origin}/api/integration/lex-forensica?format=modelfile' -o Modelfile.lex-forensica`,
      note: 'Swap FROM to a 1B-3B Q4_K_M model on low-RAM Termux devices.',
    },
    {
      id: 'lf-ollama-create',
      sheet: 'lex_forensica',
      label: 'Build local Ollama model',
      command: 'ollama create lex-forensica -f contracts/Modelfile.lex-forensica',
      note: 'Bakes temperature 0.10, top_p 0.85, num_ctx 8192, and all 10 axioms into the local model.',
    },
    {
      id: 'lf-ollama-run',
      sheet: 'lex_forensica',
      label: 'Run local Ollama strictly on loopback',
      command: 'OLLAMA_HOST=127.0.0.1:11434 ollama run lex-forensica',
      note: 'Zero outbound telemetry; answers in EN or CZ matching input.',
    },
    {
      id: 'lf-llama-cpp',
      sheet: 'lex_forensica',
      label: 'Run quantized GGUF with llama.cpp',
      command: 'llama-cli -m model.Q4_K_M.gguf --temp 0.10 --top-p 0.85 --ctx-size 8192 --no-display-prompt',
      note: 'Alternative offline runtime matching contracts/lex_forensica.llm.yaml parameters.',
    },

    // Docker, Fly.io & verification
    {
      id: 'dep-inline-scan',
      sheet: 'deploy',
      label: 'Standalone inline contracts & vacuum check',
      command: 'npm run scan:contracts\nnode scripts/inline-scan-contracts.mjs --phase=build --debug',
      note: 'Verifies all 5 contract files, cleans .tmp/.bak files, trims scanlog.log.',
    },
    {
      id: 'dep-build',
      sheet: 'deploy',
      label: 'Full production build (inline + client + server)',
      command: 'npm run build',
      note: 'Runs inline-scan-contracts, Vite build (-> dist/client), and tsc (-> dist/server).',
    },
    {
      id: 'dep-verify-all',
      sheet: 'deploy',
      label: 'Step 2 full completeness & smoke check',
      command: 'npm run verify:all',
      note: 'Validates sanitized manifests, zero stubs, 22 mounted endpoints, shell syntax, and live server smoke test.',
    },
    {
      id: 'dep-lint',
      sheet: 'deploy',
      label: 'TypeScript & Firestore rules lint',
      command: 'npm run lint && npm run lint:rules',
      note: 'Runs tsc --noEmit and eslint firestore.rules.',
    },
    {
      id: 'dep-env',
      sheet: 'deploy',
      label: 'Initialize sanitized local .env',
      command: 'cp .env.example .env',
      note: 'Never commit .env; omit completely for offline dry-run operation.',
    },
    {
      id: 'dep-docker',
      sheet: 'deploy',
      label: 'Build & start non-root Docker Compose stack',
      command: 'docker compose up --build -d && docker compose ps',
      note: 'Publishes 127.0.0.1:8080, read-only rootfs, 256M cap, and /healthz check.',
    },
    {
      id: 'dep-docker-logs',
      sheet: 'deploy',
      label: 'Check container health & stop cleanly',
      command: 'docker compose logs --tail=40 metaeye-void\ndocker compose down',
      note: 'Use down without deleting local workspace docs.',
    },
    {
      id: 'dep-fly',
      sheet: 'deploy',
      label: 'Deploy to Fly.io using fly.toml',
      command: 'flyctl deploy --config fly.toml',
      note: 'Uses PORT=8080, HOST=0.0.0.0, SCANLOG_DEBUG=0, HTTPS redirect, and /healthz check.',
    },
  ];
}

export function buildPdfInputForSheet(sheetId: GuideSheetId, baseUrl: string): PdfDocumentInput {
  const meta = GUIDE_SHEETS.find((s) => s.id === sheetId) ?? GUIDE_SHEETS[0];
  const hints = buildGuideHints().filter((h) => h.sheet === sheetId).map((h) => h.text);
  const commands = buildGuideCommands(baseUrl)
    .filter((c) => c.sheet === sheetId)
    .map((c) => ({ label: c.label, command: c.command, note: c.note }));

  return {
    title: meta.title,
    subtitle: meta.description,
    metaLine: `Target Base URL: ${baseUrl} | Generated offline (pure JS PDF 1.4)`,
    sections: [
      {
        title: 'Key Hints & Safeguards',
        hints,
      },
      {
        title: 'Command Reference',
        commands,
      },
    ],
  };
}

export function buildCompleteHandbookPdfInput(baseUrl: string): PdfDocumentInput {
  const allHints = buildGuideHints();
  const allCommands = buildGuideCommands(baseUrl);

  return {
    title: 'MetaEye-Void Complete Command Handbook',
    subtitle:
      'Combined offline reference covering Termux setup and consent flags, all 22 API endpoints, Lex Forensica axioms and local AI commands, and Docker / Fly.io deployment.',
    metaLine: `Target Base URL: ${baseUrl} | 4 Guide Sheets | Generated offline (pure JS PDF 1.4)`,
    sections: GUIDE_SHEETS.map((sheet) => ({
      title: sheet.title,
      hints: allHints.filter((h) => h.sheet === sheet.id).map((h) => h.text),
      commands: allCommands
        .filter((c) => c.sheet === sheet.id)
        .map((c) => ({ label: c.label, command: c.command, note: c.note })),
    })),
  };
}
