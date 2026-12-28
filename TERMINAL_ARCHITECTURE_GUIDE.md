# MetaEye-Void — Terminal-Only End-to-End Architecture, Setup & Modularity Guide

Complete terminal-first reference for installing, configuring, building, verifying, and running **MetaEye-Void (Needle Metacog v3.1.0)** across **native Termux (Android ARM64)**, **PRoot Distro (Ubuntu/Debian)**, and **standard Linux / Docker**.

---

## 1. End-to-End Terminal-Only Process (Start to Verified Live Server)

Run every command from a shell inside `$HOME` (never `/sdcard` or `/storage/*`, which mount `noexec`).

### Step 1 — Install System Packages

**Native Termux (Android Bionic ARM64):**
```bash
pkg update && pkg upgrade -y
pkg install -y nodejs-lts git python make clang esbuild termux-api
```

**PRoot Distro (Ubuntu/Debian inside Termux):**
```bash
pkg install -y proot-distro
proot-distro install ubuntu
proot-distro login ubuntu
apt update && apt install -y curl git build-essential python3
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
```

**Standard Linux / Desktop:**
```bash
# Ensure Node.js >= 20 (22 LTS recommended) and git are installed
node -v && npm -v && git --version
```

### Step 2 — Place Repository & Mark Scripts Executable
```bash
cd "$HOME/metaeye-void"
chmod +x scripts/inline-scan-contracts.mjs \
         scripts/lib/termux-consent.sh \
         scripts/termux-bootstrap.sh \
         scripts/termux-start.sh \
         scripts/termux-agreements.sh
```

### Step 3 — Dry-Run Preview & Inline Contract Check (Zero Changes)
```bash
bash scripts/termux-bootstrap.sh --dry-run
node scripts/inline-scan-contracts.mjs --phase=install --debug
```
Expected result: `[contracts-inline:install] OK` or `[scanlog] ... PASS` for all 5 contract files (`openapi.yaml`, `schema.sql`, `needle_discord_metacog.proto`, `lex_forensica.llm.yaml`, `Modelfile.lex-forensica`).

### Step 4 — Optional Local Settings (`.env`)
Never commit `.env`. Omit it completely if running offline / dry-run mode.
```bash
cp .env.example .env
# Edit only if enabling optional server-side Discord webhook or custom host/port/debug:
# HOST=127.0.0.1
# PORT=3000
# SCANLOG_DEBUG=0
# DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

### Step 5 — Bootstrap Install & Production Build (Interactive Agreements)
```bash
bash scripts/termux-bootstrap.sh
```
Procedural checkpoints run in order:
1. `[1/6]` Verify Node.js `>= 20` and detect runtime (`termux`, `proot`, or `linux`).
2. `ST-00` Optional prompt: **Enable scanlog debug mode?** (`y/N`, or force with `--debug` / `--no-debug`).
3. `AG-01` Exact `I AGREE`: `$HOME` storage, zero telemetry (`NEEDLE_TELEMETRY=0`, `DO_NOT_TRACK=1`), local build to `dist/`.
4. `AG-02` Exact `I AGREE`: Offline `localStorage` isolation & Sovereign `'I'` confirmation gate (`LF-09`).
5. `[2/6]` Pre-install inline contract check + vacuum hygiene (`scripts/inline-scan-contracts.mjs --phase=install`).
6. `[3/6]` `npm install` + optional Termux ARM64 workaround prompts (`ST-01` `lightningcss-android-arm64`, `ST-01B` `esbuild-wasm`).
7. `[4/6]` `npm run scan:contracts` + `vite build` → `dist/client/`.
8. `[5/6]` `tsc -p tsconfig.server.json` → plain JS `dist/server/server.js`.
9. `[6/6]` Ready to launch.

*Non-interactive / CI equivalent (explicit opt-in only; fails closed with exit `2` otherwise):*
```bash
bash scripts/termux-bootstrap.sh --non-interactive --accept-agreements --no-debug
```

### Step 6 — Start Production Server (Plain Node.js — No `tsx`/`esbuild` at Runtime)
```bash
bash scripts/termux-start.sh
```
Startup prompts:
- `AG-03` Loopback bind confirmation (`127.0.0.1:3000`). If you override `HOST=0.0.0.0`, `AG-03-LAN` **always** prompts fresh `I AGREE`.
- `ST-03` If `.env` exists, displays **key names only** (never values) before exporting.
- `ST-02` Optional `termux-wake-lock` + ongoing `termux-notification` (auto-released on `Ctrl+C` / `SIGTERM`).
- `ST-00` Optional scanlog debug mode toggle + inline contract/vacuum check (`--phase=start`).

### Step 7 — Terminal Verification Suite (Second Shell Tab)
```bash
# 1. Health & QSS-U State B readiness
curl -s http://127.0.0.1:3000/healthz

# 2. Combo-repo manifest (5 layers, 22 aligned endpoints)
curl -s http://127.0.0.1:3000/api/integration/manifest

# 3. 3,072-d deterministic embedding
curl -s -X POST http://127.0.0.1:3000/api/embed \
  -H 'Content-Type: application/json' \
  -d '{"text":"Lex Forensica chain of custody check"}'

# 4. Dual-channel metacognition turn
curl -s -X POST http://127.0.0.1:3000/api/metacog/turn \
  -H 'Content-Type: application/json' \
  -d '{"session_id":"term-check","utterance":"Inspect amnesic blockade at the locked door","language":"EN"}'

# 5. Lex Forensica local AI spec (json | yaml | modelfile)
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=yaml' | head -n 20

# 6. Vacuum & scanlog debug mode runtime toggle
curl -s http://127.0.0.1:3000/api/debug/scanlog
curl -s -X POST http://127.0.0.1:3000/api/debug/scanlog/toggle \
  -H 'Content-Type: application/json' \
  -d '{"enabled":true}'
```

### Step 8 — Open UI or Inspect / Reset Agreements
- Open `http://127.0.0.1:3000` in Chrome on the same device (required secure origin for LiveVoice microphone & Google popup).
- Choose **Continue offline (local mode)** for zero-account, air-gapped operation.
- Inspect consent log: `bash scripts/termux-agreements.sh`
- Reset consent log: `bash scripts/termux-agreements.sh --reset`
- Stop server cleanly: press `Ctrl+C` (releases wake lock & clears ongoing notification automatically).

---

## 2. Full Architecture List

```text
metaeye-void/
├── package.json                        # Split runtime deps vs build/dev deps + inline preinstall/build scripts
├── tsconfig.json                       # Client TypeScript config (lint via npm run lint)
├── tsconfig.server.json                # Pure-JS server build -> dist/server/ (NodeNext + rewriteRelativeImportExtensions)
├── vite.config.ts                      # React + Tailwind v4 Vite build -> dist/client/
├── eslint.config.js                    # Firestore rules ESLint config (npm run lint:rules)
├── .env.example                        # Safe environment variable template (no secrets)
├── .gitignore                          # Excludes node_modules/, dist/, .env*, .termux-state/, *.log
├── Dockerfile / docker-compose.yml     # Container deployment manifests
├── fly.toml                            # Fly.io deployment manifest
├── INTEGRATION_ENTRY.md                # Combo-repo entry point & core-concept matrix
├── TERMUX_DEPLOY.md                    # Termux quirks, dependencies & agreements summary
├── TERMINAL_ARCHITECTURE_GUIDE.md      # This terminal-only end-to-end guide
│
├── contracts/                          # L0 QSS-U & Lex Forensica canonical specs (verified inline)
│   ├── openapi.yaml                    # OpenAPI 3.1.0 contract (all aligned endpoints)
│   ├── schema.sql                      # SQL invariant schema (5 core tables)
│   ├── lex_forensica.llm.yaml          # 10 Lex Forensica axioms + local LLM output schema
│   └── Modelfile.lex-forensica         # Ready-to-load Ollama Modelfile
│
├── proto/
│   └── needle_discord_metacog.proto    # Proto3 service contract (Auth, Metacog, LiveVoice)
│
├── scripts/                            # Procedural automation, consent, contracts & vacuum
│   ├── inline-scan-contracts.mjs       # Zero-dep inline contract verifier + .termux-state vacuum
│   ├── lib/
│   │   └── termux-consent.sh           # Shared AG-*/ST-* confirmation library + 0600 TSV log
│   ├── termux-bootstrap.sh             # Pre-install scan -> npm install -> ARM64 fixes -> build
│   ├── termux-start.sh                 # Loopback/LAN guard -> .env keys -> Termux-API -> node start
│   └── termux-agreements.sh            # Registry viewer & safe --reset utility
│
├── server.ts                           # Express entry (QSS-U guard, API routes, Vite dev / dist prod)
└── src/
    ├── engine.ts                       # L0-L3 core (Node-only): Needle 3/2, 3,072-d embedder, EN/CZ turns, VAD
    ├── discordBot.ts                   # Discord turn & hotswap context handler
    ├── services/
    │   ├── tokenStore.ts               # Scoped PASETOv4-format token store + pruneExpired()
    │   ├── discordBridge.ts            # SSRF-safe webhook dispatch (dry-run when unset)
    │   ├── integrationManifest.ts      # Single source of truth for layers, endpoints, axioms
    │   └── vacuumLayer.ts              # Background token vacuum, inline SHA checks, scanlog ring buffer
    ├── types.ts                        # Shared client TypeScript interfaces
    ├── index.css                       # Tailwind v4 (@import "tailwindcss";)
    ├── main.tsx                        # React mount
    ├── App.tsx                         # Dual-adapter shell (Cloud Firestore OR Offline localStorage)
    ├── lib/
    │   ├── firebase.ts                 # Optional Google Sign-In + Firestore client init
    │   ├── firestoreService.ts         # Cloud sync persistence adapter
    │   ├── firestoreErrors.ts          # Structured Firestore error mapper
    │   └── localStore.ts               # Offline localStorage persistence adapter
    └── components/
        ├── ErrorBoundary.tsx           # Crash isolation boundary
        ├── SovereignConfirmModal.tsx   # Human-in-the-loop modal (rewrites, macros, gated calls)
        ├── OverviewPanel.tsx           # Metrics counters, sessions, engine slice hot-swap
        ├── MetacogPanel.tsx            # Dual-channel EN/CZ turn runner & Channel 2 inspector
        ├── LiveVoicePanel.tsx          # Browser mic VAD, secure-context guard, STT repair
        ├── MacrosPanel.tsx             # Shorthand macro vault & warrant verification
        ├── EmbedderPanel.tsx           # 3,072-d embedding & tool similarity console
        ├── DiscordAndAuthPanel.tsx     # Token lifecycle, audit log & Discord bridge dispatch
        └── IntegrationPanel.tsx        # Core-concept matrix, endpoint filter & Lex Forensica downloads
```

### Runtime Architecture Layers
| Layer | Role | Source Anchor |
|---|---|---|
| `L0_QSSU_ContractGuard` | Fail-closed contract verification, health, metrics, manifest, Lex Forensica assets, vacuum/scanlog debug | `src/engine.ts`, `src/services/integrationManifest.ts`, `src/services/vacuumLayer.ts` |
| `L1_Needle_Engine` | Cactus Needle 3 (2/4/8/16/20L) / Needle 2 (14MB Core), 3,072-d FNV-1a embedder, tool registry | `src/engine.ts` |
| `L2_Metacog_DualChannel` | Channel 1 vocal (`<=60w`) + Channel 2 scratchpad, ACT-R gate, Terminology Firewall, Macros | `src/engine.ts` |
| `L3_LiveVoice_Interlock` | Precision-aware VAD, Parr POMDP hesitation pause holds, Bayesian phonetic STT repair | `src/engine.ts` |
| `L4_Discord_Auth_Bridge` | Scoped token lifecycle (`authenticate`/`validate`/`rotate`/`revoke`) & SSRF-safe Discord bridge | `src/services/tokenStore.ts`, `src/services/discordBridge.ts` |

---

## 3. Package Requirements Matrix

### System Requirements
| Target | Required Packages | Optional Packages |
|---|---|---|
| Native Termux (ARM64) | `nodejs-lts`, `git`, `python`, `make`, `clang` | `esbuild` (system Bionic binary), `termux-api` (+ Termux:API app) |
| PRoot Ubuntu / Debian | `nodejs` (>=20, 22 LTS rec.), `git`, `build-essential`, `python3`, `curl` | `ollama` / `llama.cpp` |
| Standard Linux / Docker | Node.js `>=20`, `npm >=10` | `ollama` / `llama.cpp` |

### npm Dependencies (`package.json`)
| Scope | Packages | Purpose / Termux Note |
|---|---|---|
| Runtime (`dependencies`) | `express ^4.21.2`, `firebase ^13.5.1`, `lucide-react ^1.96.0`, `react ^19.3.1`, `react-dom ^19.3.1` | Pure JS — identical across Termux, PRoot, Linux. `firebase` idle in Offline Local Mode. |
| Build (`devDependencies`) | `typescript ^5.7.2`, `vite ^8.4.6`, `@vitejs/plugin-react ^6.4.0`, `tailwindcss ^4.3.5`, `@tailwindcss/vite ^4.3.5` | Only needed during build. `npm start` runs pure JS `dist/server/server.js`. |
| Dev / Lint (`devDependencies`) | `tsx ^4.19.2`, `eslint ^10.17.0`, `@firebase/eslint-plugin-security-rules ^0.0.2`, `@types/*` | Skipped in prod (`npm ci --omit=dev` after build). |
| Optional ARM64 fallbacks (`--no-save`) | `lightningcss-android-arm64`, `esbuild-wasm` | Installed only on Termux when prompted (`ST-01` / `ST-01B`). |

---

## 4. Settings & Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `HOST` | `127.0.0.1` (`termux-start.sh`) / `0.0.0.0` (`server.ts`) | Bind interface. Use `127.0.0.1` on Android for security & mic/popup secure origin. |
| `PORT` | `3000` | HTTP server port. |
| `NODE_ENV` | `production` (`npm start` / `termux-start.sh`) | Serves prebuilt `dist/client` when `production`; mounts Vite middleware otherwise. |
| `SCANLOG_DEBUG` | `0` | `1` enables verbose redacted contract/vacuum scanlog output & `/api/debug/scanlog` entries. |
| `NEEDLE_TELEMETRY` | `0` (forced) | Disables telemetry. |
| `DO_NOT_TRACK` | `1` (forced) | Disables tracking. |
| `DISCORD_WEBHOOK_URL` | *(unset)* | Optional server-side webhook; stays in **dry-run preview** when unset. Never expose client-side. |
| `DISCORD_BOT_TOKEN` | *(unset)* | Optional bot token metadata flag (redacted; never echoed). |

---

## 5. Modularity & Compatibility Options

| Dimension | Option A | Option B | Option C |
|---|---|---|---|
| **Persistence** | Offline Local Mode (`localStorage`, zero sign-in) | Cloud Sync (Firebase Auth + Firestore) | — |
| **Runtime** | Native Termux (Bionic ARM64) | PRoot Distro (Ubuntu/Debian glibc) | Linux / Docker (`Dockerfile`) |
| **CSS / Bundler Build** | Default `@tailwindcss/vite` (+ `lightningcss-android-arm64`) | `@tailwindcss/postcss` fallback (see `TERMUX_DEPLOY.md`) | Prebuild `dist/client` on desktop, run `npm run build:server` on phone |
| **ESBuild / TS Runtime** | Compiled `node dist/server/server.js` (zero `esbuild` at runtime) | Termux `pkg install esbuild` (`ESBUILD_BINARY_PATH`) | `esbuild-wasm` fallback (`--no-save`) |
| **Engine Slice** | Needle 3 Laddered SAN (`2/4/8/16/20` layers) | Needle 2 Legacy (`14MB` core) | — |
| **Discord Bridge** | Dry-run preview (default, no webhook) | Live SSRF-guarded webhook (`DISCORD_WEBHOOK_URL`) | — |
| **Local AI Runtime** | Sidecar deterministic only (zero LLM required) | Ollama (`ollama create lex-forensica -f contracts/Modelfile.lex-forensica`) | `llama.cpp` GGUF (`Q4_K_M`, `temp 0.10`, `top_p 0.85`) |
| **Script Execution Mode** | Interactive (`I AGREE` / `y/N` prompts) | Preview (`--dry-run`) | Scripted (`--non-interactive --accept-agreements`) |
| **Debug / Vacuum Layer** | Quiet (`--no-debug`, default) | Verbose redacted scanlog (`--debug` / `--scanlog` / runtime toggle) | — |

---

## 6. Complete Endpoint Matrix (22 Endpoints)

| Method | Path | Layer | Gate |
|---|---|---|---|
| `GET` | `/healthz` | `L0` | Open |
| `GET` | `/metrics` | `L0` | Open |
| `GET` | `/api/integration/manifest` | `L0` | Open |
| `GET` | `/api/integration/lex-forensica?format=json\|yaml\|modelfile` | `L0` | Open |
| `GET` | `/api/debug/scanlog` | `L0` | Open (entries hidden unless debug on) |
| `POST` | `/api/debug/scanlog/toggle` | `L0` | Open |
| `GET` | `/api/tools` | `L1` | Open |
| `POST` | `/api/embed` | `L1` | Open |
| `POST` | `/api/model/hotswap` | `L1` | Open |
| `POST` | `/api/metacog/turn` | `L2` | Sovereign Gate |
| `POST` | `/api/macros/verify` | `L2` | Sovereign Gate |
| `GET` | `/api/sessions` | `L2` | Open |
| `GET` | `/api/sessions/:id` | `L2` | Open |
| `POST` | `/api/voice/vad` | `L3` | Open |
| `POST` | `/api/voice/utterance` | `L3` | Sovereign Gate |
| `POST` | `/api/auth/authenticate` | `L4` | Token Scoped |
| `POST` | `/api/auth/validate` | `L4` | Token Scoped |
| `POST` | `/api/auth/rotate` | `L4` | Token Scoped |
| `POST` | `/api/auth/revoke` | `L4` | Token Scoped |
| `GET` | `/api/discord/status` | `L4` | Open |
| `POST` | `/api/discord/turn` | `L4` | Sovereign Gate |
| `POST` | `/api/discord/dispatch` | `L4` | Webhook Guard |

---

## 7. Terminal Troubleshooting Quick Checks

| Symptom | Fix Command / Action |
|---|---|
| `EACCES` on `node_modules/.bin/*` | Move repo off `/sdcard` into `$HOME/metaeye-void`. |
| `Cannot find module '../lightningcss.android-arm64.node'` | `npm install --no-save lightningcss-android-arm64` or switch to `@tailwindcss/postcss` (`TERMUX_DEPLOY.md`). |
| `Illegal instruction` during `vite build` (older ARMv8.0 CPU) | Build inside `proot-distro login ubuntu`, or copy prebuilt `dist/client/` and run `npm run build:server`. |
| Script exits with code `2` | Non-interactive shell blocked required agreement (`AG-01`/`AG-03`). Run interactively or pass `--accept-agreements`. |
| Contract check fails (`[contracts-inline:*] FAIL`) | Run `node scripts/inline-scan-contracts.mjs --phase=build --debug` to inspect exact missing file/marker. |
| Port `3000` already in use | Start on another port: `PORT=3030 bash scripts/termux-start.sh`. |
| LiveVoice mic or Google popup blocked | Open `http://127.0.0.1:3000` or `http://localhost:3000` (not `192.168.x.x`). |
| Re-prompt all agreements fresh | `bash scripts/termux-agreements.sh --reset`. |

---

## 8. Useful npm Scripts Summary

```bash
npm run scan:contracts   # Standalone inline contract + vacuum check
npm run build            # Inline contracts + Vite client build + tsc server build
npm run build:client     # Frontend only -> dist/client/
npm run build:server     # Backend only -> dist/server/
npm start                # Production plain Node.js server
npm run dev              # Development server (tsx + Vite middleware)
npm run lint             # TypeScript check (tsc --noEmit)
npm run lint:rules       # Firestore security rules ESLint check
```
