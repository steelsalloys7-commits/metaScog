# MetaEye-Void (Needle Metacog v3.1.0) — Complete Commands Handbook

Standalone, offline-first command documentation synthesized from the live MetaEye-Void guide catalog.
All values are sanitized defaults (`HOST=127.0.0.1`, `PORT=3000`, `SCANLOG_DEBUG=0`, `NEEDLE_TELEMETRY=0`).

## Table of Contents

1. [Termux Setup & Consent Flags](#termux-setup--consent-flags)
2. [Full 22-Endpoint Curl Sheet](#full-22-endpoint-curl-sheet)
3. [Lex Forensica Axioms & Local AI](#lex-forensica-axioms--local-ai)
4. [Docker, Fly.io & Verification](#docker-flyio--verification)

---

## Termux Setup & Consent Flags

Native Termux and PRoot Ubuntu prerequisites, procedural consent flags, scanlog debug toggle, and agreements log commands.

### Hints & Safeguards

- Always keep the repository under $HOME (never /sdcard or /storage/*), because Android shared storage is mounted noexec.
- Open http://127.0.0.1:3000 on the phone itself so Chrome grants secure-origin access for LiveVoice microphone and Google Sign-In.
- Agreement decisions are stored locally with 0600 permissions at .termux-state/agreements.log; non-interactive runs fail closed with exit code 2 unless --accept-agreements is passed.
- Overriding HOST to 0.0.0.0 triggers the always-fresh AG-03-LAN warning because non-loopback HTTP exposes the local server to LAN devices.
- On older ARMv8.0 CPUs hitting Illegal instruction during vite build, build inside proot-distro login ubuntu or copy prebuilt dist/client/.

### Commands

#### Native Termux prerequisites

```bash
pkg update && pkg upgrade -y && pkg install -y nodejs-lts git python make clang esbuild termux-api
```

*Install Termux:API companion app for wake lock and notification hooks.*

#### PRoot Ubuntu setup (ARMv8.0 safe)

```bash
pkg install -y proot-distro && proot-distro install ubuntu && proot-distro login ubuntu
```

*Recommended if older phone CPUs hit Illegal instruction on native bundlers.*

#### Mark scripts executable

```bash
chmod +x scripts/inline-scan-contracts.mjs scripts/lib/termux-consent.sh scripts/termux-bootstrap.sh scripts/termux-start.sh scripts/termux-agreements.sh
```

*Run inside $HOME/metaeye-void before first launch.*

#### Preview bootstrap without changes

```bash
bash scripts/termux-bootstrap.sh --dry-run
```

*Shows AG-01, AG-02, ST-00, and inline contract stages read-only.*

#### Interactive bootstrap & build

```bash
bash scripts/termux-bootstrap.sh
```

*Runs pre-install scan, npm install, ARM64 checks, Vite build, and tsc server build.*

#### Bootstrap with scanlog debug mode

```bash
bash scripts/termux-bootstrap.sh --debug
```

*Appends redacted SHA hashes and vacuum stats to .termux-state/scanlog.log (500-line cap).*

#### Non-interactive explicit opt-in

```bash
bash scripts/termux-bootstrap.sh --non-interactive --accept-agreements --no-debug
```

*Without --accept-agreements, non-interactive shells fail closed with exit code 2.*

#### Start local loopback server

```bash
bash scripts/termux-start.sh
```

*Default HOST=127.0.0.1, PORT=3000; checks AG-03, optional .env key names (ST-03), and wake lock (ST-02).*

#### Start on alternate port with debug

```bash
PORT=3030 bash scripts/termux-start.sh --scanlog
```

*Avoids EADDRINUSE conflicts while enabling /api/debug/scanlog entries.*

#### Inspect or reset agreements log

```bash
bash scripts/termux-agreements.sh
bash scripts/termux-agreements.sh --reset
```

*Displays AG-01..AG-03 / ST-00..ST-03 registry and .termux-state/agreements.log.*

#### Manual lightningcss ARM64 workaround

```bash
npm install --no-save lightningcss-android-arm64
```

*Fixes missing lightningcss.android-arm64.node on Android Bionic.*

---

## Full 22-Endpoint Curl Sheet

Every live MetaEye-Void endpoint grouped by layer (L0-L4) with copyable curl commands and confirmation gate notes.

### Hints & Safeguards

- Confidence gate contract: below 0.10 suppressed, 0.10 to 0.74 requires Sovereign I confirmation, 0.75+ autonomous non-destructive only.
- GET /api/debug/scanlog returns summary counters while quiet; entries appear only after enabling SCANLOG_DEBUG=1 or calling POST /api/debug/scanlog/toggle.
- POST /api/discord/dispatch stays safely in dry-run preview mode unless DISCORD_WEBHOOK_URL is configured server-side.
- All token endpoints (/api/auth/*) operate with scoped PASETOv4-format bindings; expired tokens are pruned automatically by the background vacuum layer.

### Commands

#### 01 · GET /healthz (L0 Open)

```bash
curl -s http://127.0.0.1:3000/healthz
```

*Service readiness, QSS-U State B, active Needle slice, Discord mode.*

#### 02 · GET /metrics (L0 Open)

```bash
curl -s http://127.0.0.1:3000/metrics
```

*Prometheus exposition counters for turns, gated calls, suppressed calls, voice frames.*

#### 03 · GET /api/integration/manifest (L0 Open)

```bash
curl -s http://127.0.0.1:3000/api/integration/manifest
```

*Combo-repo alignment manifest across 5 layers and 22 endpoints.*

#### 04 · GET /api/integration/lex-forensica (L0 Open)

```bash
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=json'
```

*Supports format=json, format=yaml, or format=modelfile.*

#### 05 · GET /api/debug/scanlog (L0 Open)

```bash
curl -s http://127.0.0.1:3000/api/debug/scanlog
```

*Vacuum pass counts and contract status; entries visible only when debug is enabled.*

#### 06 · POST /api/debug/scanlog/toggle (L0 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/debug/scanlog/toggle -H 'Content-Type: application/json' -d '{"enabled":true,"run_vacuum":true}'
```

*Toggles SCANLOG_DEBUG at runtime and optionally triggers an immediate vacuum pass.*

#### 07 · GET /api/tools (L1 Open)

```bash
curl -s http://127.0.0.1:3000/api/tools
```

*Lists registered Needle tool schemas, regex triggers, and embedding dim (3,072).*

#### 08 · POST /api/embed (L1 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/embed -H 'Content-Type: application/json' -d '{"text":"Lex Forensica provenance","compare_text":"chain of custody"}'
```

*Returns 3,072-d vector, pairwise cosine similarity, and ranked tool matches.*

#### 09 · POST /api/model/hotswap (L1 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/model/hotswap -H 'Content-Type: application/json' -d '{"generation":3,"layers":16}'
```

*Switches between Needle 3 (2/4/8/16/20L) and Needle 2 (14MB Core).*

#### 10 · POST /api/metacog/turn (L2 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/metacog/turn -H 'Content-Type: application/json' -d '{"session_id":"cli-1","utterance":"Inspect amnesic blockade","language":"EN","explicit_confirmation":false}'
```

*Dual-channel EN/CZ turn; set explicit_confirmation=true only after human approval.*

#### 11 · POST /api/macros/verify (L2 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/macros/verify -H 'Content-Type: application/json' -d '{"macro_trigger":"glass-lock","formal_expansion":"Audit transparent prior","approved_by_sovereign_i":false}'
```

*Scores macro warrant and enforces Sovereign I confirmation gate.*

#### 12 · GET /api/sessions (L2 Open)

```bash
curl -s http://127.0.0.1:3000/api/sessions
```

*Lists active in-memory sessions and audit log count.*

#### 13 · GET /api/sessions/:id (L2 Open)

```bash
curl -s http://127.0.0.1:3000/api/sessions/cli-1
```

*Fetches Channel 2 scratchpad state for a session ID.*

#### 14 · POST /api/voice/vad (L3 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/voice/vad -H 'Content-Type: application/json' -d '{"session_id":"voice-1","pcm_16khz_mono":[0.01,0.02,-0.01],"has_hesitation_marker":true}'
```

*Evaluates precision-aware VAD and hesitation pause holds over PCM samples.*

#### 15 · POST /api/voice/utterance (L3 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/voice/utterance -H 'Content-Type: application/json' -d '{"session_id":"voice-1","transcript":"inspect locked door","language":"EN"}'
```

*Runs Bayesian phonetic STT repair and dispatches completed voice turn.*

#### 16 · POST /api/auth/authenticate (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/authenticate -H 'Content-Type: application/json' -d '{"user_id":"local-user","session_id":"cli-1","role":"CoExplorer","label":"cli"}'
```

*Issues scoped PASETOv4-format access and refresh token pair.*

#### 17 · POST /api/auth/validate (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/validate -H 'Content-Type: application/json' -d '{"paseto_access_token":"$ACCESS_TOKEN","expected_user_id":"local-user","expected_session_id":"cli-1"}'
```

*Validates token binding against expected user and session IDs.*

#### 18 · POST /api/auth/rotate (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/rotate -H 'Content-Type: application/json' -d '{"refresh_token":"$REFRESH_TOKEN"}'
```

*Issues a new token pair and revokes the previous refresh token.*

#### 19 · POST /api/auth/revoke (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/revoke -H 'Content-Type: application/json' -d '{"token_id":"$TOKEN_ID"}'
```

*Revokes a token immediately by token_id.*

#### 20 · GET /api/discord/status (L4 Open)

```bash
curl -s http://127.0.0.1:3000/api/discord/status
```

*Reports live webhook vs dry-run preview mode.*

#### 21 · POST /api/discord/turn (L4 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/discord/turn -H 'Content-Type: application/json' -d '{"discord_user_id":"user-1","channel_id":"ch-1","utterance":"Audit autopilot rule","language":"EN","explicit_confirmation":false}'
```

*Executes metacog turn framed for Discord bot context.*

#### 22 · POST /api/discord/dispatch (L4 Webhook Guard)

```bash
curl -s -X POST http://127.0.0.1:3000/api/discord/dispatch -H 'Content-Type: application/json' -d '{"session_id":"cli-1","channel_1_vocal":"Grounded summary.","language":"EN","confidence":0.82,"explicit_confirmation":true}'
```

*Sends SSRF-guarded embed when DISCORD_WEBHOOK_URL is set, or returns dry-run preview.*

---

## Lex Forensica Axioms & Local AI

All 10 evidentiary axioms (LF-01..LF-10), dual-channel JSON output rules, and local Ollama / llama.cpp build commands.

### Hints & Safeguards

- LF-01 Provenance & LF-02 Non-Fabrication: cite explicit source IDs or turn indices; emit UNRESOLVED_GAP rather than inventing missing facts.
- LF-03 Burden of Proof & LF-04 Separation: classify claims (OBSERVED_FACT, CORROBORATED_INFERENCE, HYPOTHESIS, UNRESOLVED_GAP) and cap Channel 1 at 60 words.
- LF-05 Falsification & LF-06 Scope Gate: record at least one competing hypothesis with falsification condition; park tangents in parking_buffer.
- LF-07 Terminology Firewall & LF-08 Auditability: disambiguate EN/CZ polysemous terms and log selected, suppressed, and gated tool calls.
- LF-09 Sovereign Authority & LF-10 Confidentiality: gate binding actions on explicit human approval and never echo raw tokens or webhook URLs.

### Commands

#### Download Lex Forensica YAML spec

```bash
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=yaml' -o lex_forensica.llm.yaml
```

*Contains LF-01..LF-10 axioms, decoding profile, dual-channel JSON schema, and EN/CZ firewall.*

#### Download Ollama Modelfile

```bash
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=modelfile' -o Modelfile.lex-forensica
```

*Swap FROM to a 1B-3B Q4_K_M model on low-RAM Termux devices.*

#### Build local Ollama model

```bash
ollama create lex-forensica -f contracts/Modelfile.lex-forensica
```

*Bakes temperature 0.10, top_p 0.85, num_ctx 8192, and all 10 axioms into the local model.*

#### Run local Ollama strictly on loopback

```bash
OLLAMA_HOST=127.0.0.1:11434 ollama run lex-forensica
```

*Zero outbound telemetry; answers in EN or CZ matching input.*

#### Run quantized GGUF with llama.cpp

```bash
llama-cli -m model.Q4_K_M.gguf --temp 0.10 --top-p 0.85 --ctx-size 8192 --no-display-prompt
```

*Alternative offline runtime matching contracts/lex_forensica.llm.yaml parameters.*

---

## Docker, Fly.io & Verification

Non-root container builds, sanitized environment defaults, inline contract checks, and Step 2 completeness verification.

### Hints & Safeguards

- The Docker runtime uses a minimal non-root Node.js 22 Alpine image running plain node dist/server/server.js with zero build tools at runtime.
- Keep .env local and uncommitted; .env.example contains sanitized defaults (HOST=127.0.0.1, SCANLOG_DEBUG=0, empty webhook placeholders).
- Run npm run verify:all before deploying to confirm all 5 contracts, zero stale references, zero unfinished stubs, 22 mounted endpoints, and a live smoke check.

### Commands

#### Standalone inline contracts & vacuum check

```bash
npm run scan:contracts
node scripts/inline-scan-contracts.mjs --phase=build --debug
```

*Verifies all 5 contract files, cleans .tmp/.bak files, trims scanlog.log.*

#### Full production build (inline + client + server)

```bash
npm run build
```

*Runs inline-scan-contracts, Vite build (-> dist/client), and tsc (-> dist/server).*

#### Step 2 full completeness & smoke check

```bash
npm run verify:all
```

*Validates sanitized manifests, zero stubs, 22 mounted endpoints, shell syntax, and live server smoke test.*

#### TypeScript & Firestore rules lint

```bash
npm run lint && npm run lint:rules
```

*Runs tsc --noEmit and eslint firestore.rules.*

#### Initialize sanitized local .env

```bash
cp .env.example .env
```

*Never commit .env; omit completely for offline dry-run operation.*

#### Build & start non-root Docker Compose stack

```bash
docker compose up --build -d && docker compose ps
```

*Publishes 127.0.0.1:8080, read-only rootfs, 256M cap, and /healthz check.*

#### Check container health & stop cleanly

```bash
docker compose logs --tail=40 metaeye-void
docker compose down
```

*Use down without deleting local workspace docs.*

#### Deploy to Fly.io using fly.toml

```bash
flyctl deploy --config fly.toml
```

*Uses PORT=8080, HOST=0.0.0.0, SCANLOG_DEBUG=0, HTTPS redirect, and /healthz check.*

---

## Consent & Agreement IDs Quick Reference

| ID | Script | Purpose | Rule |
|---|---|---|---|
| `AG-01` | `termux-bootstrap.sh` | `$HOME` storage, zero telemetry, local build | Exact `I AGREE` (cached) |
| `AG-02` | `termux-bootstrap.sh` | Offline `localStorage` & Sovereign `I` gate (`LF-09`) | Exact `I AGREE` (cached) |
| `AG-03` | `termux-start.sh` | Local loopback bind (`127.0.0.1:3000`) | Exact `I AGREE` (cached) |
| `AG-03-LAN` | `termux-start.sh` | Non-loopback bind warning (`HOST=0.0.0.0`) | Always fresh `I AGREE` |
| `ST-00` | `bootstrap` / `start` | Optional `SCANLOG_DEBUG` mode toggle | `y/N` prompt |
| `ST-01` / `ST-01B` | `termux-bootstrap.sh` | Optional ARM64 `lightningcss` / `esbuild-wasm` | `y/N` (`--no-save`) |
| `ST-02` | `termux-start.sh` | Optional Termux-API wake lock & notification | `y/N` (auto-released) |
| `ST-03` | `termux-start.sh` | Optional local `.env` key export (names only) | `y/N` prompt |

## Sanitized Environment Variables

```bash
HOST=127.0.0.1          # Use 0.0.0.0 only inside containers (Docker/Fly.io)
PORT=3000               # Default local port (8080 inside container manifests)
NODE_ENV=production     # Serves prebuilt dist/client + dist/server/server.js
SCANLOG_DEBUG=0         # 1 enables redacted vacuum/contract scanlog entries
NEEDLE_TELEMETRY=0      # Telemetry disabled
DO_NOT_TRACK=1          # Tracking disabled
DISCORD_WEBHOOK_URL=    # Optional server-side only; empty keeps dry-run preview
```
