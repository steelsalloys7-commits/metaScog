# MetaEye-Void (Needle Metacog v3.1.0)

Offline-first **Node.js / Express + React / TypeScript** dual-channel metacognition sidecar, deterministic 3,072-d tool embedder, browser microphone LiveVoice VAD, Lex Forensica local AI blueprint, and printable offline PDF command guides.

Works identically on **native Termux (Android ARM64)**, **PRoot Distro (Ubuntu/Debian)**, **standard Linux / macOS**, and **non-root Docker / Fly.io containers**.

---

## Terminal & Termux Quick Start

> Keep the repository inside `$HOME` (never `/sdcard` or `/storage/*`, which mount `noexec`).

### 1. Install Prerequisites

**Native Termux (Android ARM64):**
```bash
pkg update && pkg upgrade -y
pkg install -y nodejs-lts git python make clang esbuild termux-api
```
*(Optional)* Install the companion **Termux:API** app from F-Droid/GitHub to enable `termux-wake-lock` and ongoing server notifications.

**PRoot Distro (Ubuntu/Debian inside Termux — recommended for older ARMv8.0 CPUs):**
```bash
pkg install -y proot-distro
proot-distro install ubuntu
proot-distro login ubuntu
apt update && apt install -y curl git build-essential python3
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
```

**Desktop Linux / macOS:**
```bash
node -v && npm -v && git --version   # Node.js >= 20 (22 LTS recommended)
```

### 2. Prepare Scripts & Preview (Read-Only)
```bash
cd "$HOME/metaeye-void"
chmod +x scripts/inline-scan-contracts.mjs \
         scripts/lib/termux-consent.sh \
         scripts/termux-bootstrap.sh \
         scripts/termux-start.sh \
         scripts/termux-agreements.sh

bash scripts/termux-bootstrap.sh --dry-run
```

### 3. Bootstrap Install & On-Device Production Build
```bash
bash scripts/termux-bootstrap.sh
```
The bootstrap procedure runs:
1. Node.js `>= 20` check & runtime detection (`termux` / `proot` / `linux`).
2. Optional `ST-00` scanlog debug mode toggle (`--debug` / `--no-debug`).
3. Explicit user agreements (`AG-01` local storage & zero telemetry, `AG-02` offline isolation & Sovereign `'I'` gate), logged locally to `.termux-state/agreements.log` (`0600`, gitignored).
4. Pre-install inline contract & vacuum hygiene check (`scripts/inline-scan-contracts.mjs`).
5. `npm install` with optional Termux ARM64 workaround prompts (`lightningcss-android-arm64`, `esbuild-wasm`).
6. Production build to `dist/client/` (Vite) and plain JS `dist/server/server.js` (`tsc` — zero `tsx`/`esbuild` needed at runtime).

*Non-interactive opt-in (otherwise fails closed with exit code `2`):*
```bash
bash scripts/termux-bootstrap.sh --non-interactive --accept-agreements --no-debug
```

### 4. Start Production Server
```bash
bash scripts/termux-start.sh
```
- Binds to `http://127.0.0.1:3000` by default (required secure origin in Chrome on Android for LiveVoice microphone and Google Sign-In).
- Overriding `HOST=0.0.0.0` always requires a fresh `I AGREE` warning (`AG-03-LAN`).
- Click **Continue offline (local mode)** to use every dashboard module with browser `localStorage` and zero sign-in or internet access.
- Inspect or reset recorded agreements: `bash scripts/termux-agreements.sh` (`--reset`).

---

## Minimal Environment Settings

Copy `.env.example` to `.env` only if you want to customize local settings (never commit `.env`):

```bash
cp .env.example .env
```

| Variable | Default | Notes |
|---|---|---|
| `HOST` | `127.0.0.1` (`termux-start.sh`) / `0.0.0.0` (containers) | Keep loopback on Android/Termux. |
| `PORT` | `3000` (`8080` in Docker/Fly.io) | HTTP port. |
| `NODE_ENV` | `production` | Serves prebuilt `dist/client` + `dist/server/server.js`. |
| `SCANLOG_DEBUG` | `0` | Set `1` to enable redacted vacuum/contract scanlog entries. |
| `NEEDLE_TELEMETRY` | `0` | Telemetry disabled. |
| `DO_NOT_TRACK` | `1` | Tracking disabled. |
| `DISCORD_WEBHOOK_URL` | *(empty)* | Optional server-side webhook. Leave empty for dry-run preview. |

Obsolete gateway secrets (`DISCORD_BOT_TOKEN`, Rust `DATABASE_URL`/`SQLX_OFFLINE`) have been removed.

---

## Termux Quirk Workarounds

| Issue | Fix |
|---|---|
| `EACCES` on `node_modules/.bin/*` | Move repo out of `/sdcard` into `$HOME/metaeye-void`. |
| Missing `lightningcss.android-arm64.node` | `npm install --no-save lightningcss-android-arm64` (or `@tailwindcss/postcss` fallback in `TERMUX_DEPLOY.md`). |
| `Illegal instruction` on `vite build` | Build inside `proot-distro login ubuntu`, or copy prebuilt `dist/client/` and run `npm run build:server`. |
| LiveVoice mic / popup blocked | Open `http://127.0.0.1:3000` (not `192.168.x.x`). |
| Port busy | `PORT=3030 bash scripts/termux-start.sh`. |

---

## Architecture & Key Modules

- **5 aligned layers** (`GET /api/integration/manifest`):
  - `L0_QSSU_ContractGuard`: startup contract verification, `/healthz`, `/metrics`, manifest, Lex Forensica assets, vacuum/scanlog debug toggle (`/api/debug/scanlog`, `/api/debug/scanlog/toggle`).
  - `L1_Needle_Engine`: Cactus Needle 3 (2/4/8/16/20L) / Needle 2 (14MB Core), 3,072-d FNV-1a embedder (`/api/embed`, `/api/tools`, `/api/model/hotswap`).
  - `L2_Metacog_DualChannel`: EN/CZ Channel 1 (`<=60` words) + Channel 2 scratchpad, ACT-R gate, Terminology Firewall, Shorthand Macro vault (`/api/metacog/turn`, `/api/macros/verify`, `/api/sessions`).
  - `L3_LiveVoice_Interlock`: precision-aware VAD, hesitation pause holds, phonetic STT repair (`/api/voice/vad`, `/api/voice/utterance`).
  - `L4_Discord_Auth_Bridge`: scoped PASETOv4-format token lifecycle (`/api/auth/*`) & SSRF-safe webhook bridge (`/api/discord/*`, dry-run when unset).
- **Dashboard modules**: Overview, Metacog, LiveVoice, Macros, Embedder, Discord & Auth, Integration (combo-repo manifest & Lex Forensica files), and **Guides** (built-in hints, copyable commands, and pure offline JS PDF downloads).

---

## Local AI (Lex Forensica Axioms)

Canonical files live under `contracts/`:
- `contracts/lex_forensica.llm.yaml` — 10 axioms (`LF-01`–`LF-10`), dual-channel JSON output schema, EN/CZ terminology firewall.
- `contracts/Modelfile.lex-forensica` — Ready-to-load Ollama Modelfile.

```bash
ollama create lex-forensica -f contracts/Modelfile.lex-forensica
OLLAMA_HOST=127.0.0.1:11434 ollama run lex-forensica
```

---

## Container Deploy & Verification

```bash
# Non-root Node.js 22 container (loopback port 127.0.0.1:8080, read-only rootfs)
docker compose up --build -d

# Fly.io deployment
flyctl deploy --config fly.toml

# End-to-end verification (contracts, sanitization, stub scan, 22 endpoints, shell syntax, smoke check)
npm run verify:all

# Regenerate standalone pushable Markdown + PDF documentation bundle
npm run export:docs
```

---

## Documentation Index

- [`TERMINAL_ARCHITECTURE_GUIDE.md`](./TERMINAL_ARCHITECTURE_GUIDE.md) — Full terminal-only start-to-finish guide & modularity matrix
- [`TERMUX_DEPLOY.md`](./TERMUX_DEPLOY.md) — Termux dependency matrix, consent agreements, and quirk fixes
- [`INTEGRATION_ENTRY.md`](./INTEGRATION_ENTRY.md) — Combo-repo entry point & core-concept alignment
- [`docs-export/`](./docs-export/README.md) — Standalone pushable commands handbook & 5 printable offline PDFs
