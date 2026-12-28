# Termux & PRoot Distro Local Deployment Guide

This guide covers valid dependencies, exact quirk workarounds, and 1-command local production deployment for MetaEye-Void on Android ARM64 (**native Termux** and **PRoot Distro Ubuntu/Debian**).

## Quick Start (Both Environments)

Make sure the project lives inside `$HOME` (never `/sdcard`), then run:

```bash
chmod +x scripts/termux-bootstrap.sh scripts/termux-start.sh scripts/termux-agreements.sh
bash scripts/termux-bootstrap.sh --dry-run   # Preview steps & agreements without changes
bash scripts/termux-bootstrap.sh
bash scripts/termux-start.sh
```

Open `http://127.0.0.1:3000` in Chrome on the same phone. Click **Continue offline (local mode)** to run all dashboard modules with zero Firebase sign-in or internet access, or use Google Sign-In when online.

### Procedural Agreements & User Confirmations

Both scripts source `scripts/lib/termux-consent.sh` and enforce explicit user confirmation before impactful steps, recording decisions locally in `.termux-state/agreements.log` (`0600`, append-only, ignored by git):

| ID | Script | Purpose | Prompt Rule |
|---|---|---|---|
| `AG-01` | `termux-bootstrap.sh` | `$HOME` storage check, zero telemetry, local build to `dist/` | Exact `I AGREE` (cached after approval) |
| `AG-02` | `termux-bootstrap.sh` | Offline `localStorage` isolation & Sovereign `'I'` gate (`LF-09`) | Exact `I AGREE` (cached after approval) |
| `ST-01` / `ST-01B` | `termux-bootstrap.sh` | Optional `lightningcss-android-arm64` / `esbuild-wasm` (`--no-save`) | `y/N` step prompt |
| `AG-03` | `termux-start.sh` | Local loopback bind (`127.0.0.1:3000`) | Exact `I AGREE` (cached) |
| `AG-03-LAN` | `termux-start.sh` | Non-loopback bind warning (`HOST=0.0.0.0` / LAN IP) | Always prompts fresh `I AGREE` |
| `ST-02` | `termux-start.sh` | Optional `termux-wake-lock` & ongoing notification | `y/N` step prompt (auto-released on exit) |
| `ST-03` | `termux-start.sh` | Optional local `.env` load (lists **key names only**, never values) | `y/N` step prompt |

Useful flags:
- `--dry-run` — preview the full procedural plan without modifying files or starting the server.
- `--non-interactive` — fail closed if stdin is non-interactive and `--accept-agreements` is not set.
- `--accept-agreements` — explicit opt-in for automated/scripted runs (still logged in `.termux-state/agreements.log`).
- `bash scripts/termux-agreements.sh` (or `--reset`) — inspect or reset recorded agreements.

---

## System Prerequisites

### A) Native Termux (Bionic ARM64)
```bash
pkg update && pkg upgrade -y
pkg install -y nodejs-lts git python make clang esbuild termux-api
```
Install the companion **Termux:API** Android app (from F-Droid / GitHub) if you want `termux-wake-lock` and `termux-notification` hooks active. If omitted, the start script skips them cleanly.

### B) PRoot Distro (Ubuntu/Debian inside Termux)
Recommended if your phone CPU hits `Illegal instruction` on native bundler binaries:
```bash
pkg install -y proot-distro
proot-distro install ubuntu
proot-distro login ubuntu
# Inside Ubuntu:
apt update && apt install -y curl git build-essential python3
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
```

---

## Valid Dependencies Matrix

Production runtime (`npm start` runs compiled plain JavaScript via `node dist/server/server.js`, so **zero** build tools, `tsx`, or `esbuild` are required at runtime):

| Scope | Package | Termux Notes |
|---|---|---|
| Runtime | `express` | Pure JS, works identically on Termux & PRoot |
| Runtime | `firebase` | Pure JS Web SDK; unused when **Offline Local Mode** is selected |
| Runtime | `lucide-react` | Pure JS SVG icons |
| Runtime | `react`, `react-dom` | Pure JS |
| Build (dev) | `typescript` | Pure JS compiler — compiles `server.ts` → `dist/server/server.js` |
| Build (dev) | `vite`, `@vitejs/plugin-react` | Native bundler; see Rolldown workaround below for older ARMv8.0 CPUs |
| Build (dev) | `tailwindcss`, `@tailwindcss/vite` | Uses `lightningcss`; see Android ARM64 workaround below |
| Dev/Lint only | `tsx`, `eslint`, `@firebase/eslint-plugin-security-rules`, `@types/*` | Not needed in production; skipped by `npm ci --omit=dev` after build |

---

## Termux Quirk Workarounds

1. **Shared storage `/sdcard` (`noexec`)**
   - *Symptom*: `EACCES: permission denied` executing `node_modules/.bin/*`.
   - *Fix*: Keep the repo strictly under `$HOME` (`~/metaeye-void`). The bootstrap script blocks `/sdcard` and `/storage/*` automatically.

2. **`lightningcss` missing `android-arm64` binary (`tailwindcss` v4)**
   - *Symptom*: `Error: Cannot find module '../lightningcss.android-arm64.node'`.
   - *Fix 1 (automatic in bootstrap)*: `npm install --no-save lightningcss-android-arm64`.
   - *Fix 2 (PostCSS fallback)*: Install `tailwindcss @tailwindcss/postcss postcss`, add `postcss.config.mjs`:
     ```js
     export default { plugins: { '@tailwindcss/postcss': {} } };
     ```
     and remove `tailwindcss()` from `vite.config.ts`.

3. **`esbuild` / `tsx` Bionic libc mismatch**
   - *Symptom*: `@esbuild/linux-arm64 could not be found` or exec format error.
   - *Fix*: Install Termux's native `pkg install esbuild` (`ESBUILD_BINARY_PATH=$(command -v esbuild)`), OR install `esbuild-wasm` and set `ESBUILD_BINARY_PATH=$PWD/node_modules/esbuild-wasm/bin/esbuild`. At runtime, `npm start` executes `node dist/server/server.js`, bypassing `tsx`/`esbuild` completely.

4. **Vite 8 / Rolldown `Illegal instruction` on older ARMv8.0 CPUs**
   - *Symptom*: Instant `Illegal instruction` crash on `npm run build:client` (common on Snapdragon 680 and similar Cortex cores).
   - *Fix*: Run the build inside `proot-distro login ubuntu` (standard `linux-arm64` glibc binaries), OR copy `dist/client` from a desktop build and run only `npm run build:server && npm start` on Termux.

5. **Android Doze & Phantom Process Killer**
   - *Symptom*: Server stops shortly after turning off the screen.
   - *Fix*: `scripts/termux-start.sh` automatically acquires `termux-wake-lock`, posts an ongoing notification, and releases the wake lock cleanly on `Ctrl+C`.

6. **Microphone LiveVoice & Google Sign-In require a secure origin**
   - *Symptom*: `navigator.mediaDevices.getUserMedia` is undefined or Google popup fails on `http://192.168.x.x:3000`.
   - *Fix*: Always open `http://127.0.0.1:3000` (or `http://localhost:3000`) on the Android device itself. `scripts/termux-start.sh` defaults to `HOST=127.0.0.1` for both security and Chrome secure-context compatibility. Override with `HOST=0.0.0.0` only if you intentionally want LAN access.

7. **Optional Discord Webhook (server-side only)**
   - Create a local `.env` file (never commit it) with `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`. Without it, Discord dispatch stays safely in dry-run preview mode.
