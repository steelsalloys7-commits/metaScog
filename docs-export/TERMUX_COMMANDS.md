# Termux Setup & Consent Flags

Native Termux and PRoot Ubuntu prerequisites, procedural consent flags, scanlog debug toggle, and agreements log commands.

- **PDF Sheet**: `pdf/termux-setup-guide.pdf`
- **Default Base URL**: `http://127.0.0.1:3000`
- **Sanitized Notice**: No secrets or credentials included; replace `$ACCESS_TOKEN`, `$REFRESH_TOKEN`, `$TOKEN_ID`, or `$DISCORD_WEBHOOK_URL` with local runtime values.

## Key Hints & Safeguards

- Always keep the repository under $HOME (never /sdcard or /storage/*), because Android shared storage is mounted noexec.
- Open http://127.0.0.1:3000 on the phone itself so Chrome grants secure-origin access for LiveVoice microphone and Google Sign-In.
- Agreement decisions are stored locally with 0600 permissions at .termux-state/agreements.log; non-interactive runs fail closed with exit code 2 unless --accept-agreements is passed.
- Overriding HOST to 0.0.0.0 triggers the always-fresh AG-03-LAN warning because non-loopback HTTP exposes the local server to LAN devices.
- On older ARMv8.0 CPUs hitting Illegal instruction during vite build, build inside proot-distro login ubuntu or copy prebuilt dist/client/.

## Commands

### Native Termux prerequisites

```bash
pkg update && pkg upgrade -y && pkg install -y nodejs-lts git python make clang esbuild termux-api
```

*Install Termux:API companion app for wake lock and notification hooks.*

### PRoot Ubuntu setup (ARMv8.0 safe)

```bash
pkg install -y proot-distro && proot-distro install ubuntu && proot-distro login ubuntu
```

*Recommended if older phone CPUs hit Illegal instruction on native bundlers.*

### Mark scripts executable

```bash
chmod +x scripts/inline-scan-contracts.mjs scripts/lib/termux-consent.sh scripts/termux-bootstrap.sh scripts/termux-start.sh scripts/termux-agreements.sh
```

*Run inside $HOME/metaeye-void before first launch.*

### Preview bootstrap without changes

```bash
bash scripts/termux-bootstrap.sh --dry-run
```

*Shows AG-01, AG-02, ST-00, and inline contract stages read-only.*

### Interactive bootstrap & build

```bash
bash scripts/termux-bootstrap.sh
```

*Runs pre-install scan, npm install, ARM64 checks, Vite build, and tsc server build.*

### Bootstrap with scanlog debug mode

```bash
bash scripts/termux-bootstrap.sh --debug
```

*Appends redacted SHA hashes and vacuum stats to .termux-state/scanlog.log (500-line cap).*

### Non-interactive explicit opt-in

```bash
bash scripts/termux-bootstrap.sh --non-interactive --accept-agreements --no-debug
```

*Without --accept-agreements, non-interactive shells fail closed with exit code 2.*

### Start local loopback server

```bash
bash scripts/termux-start.sh
```

*Default HOST=127.0.0.1, PORT=3000; checks AG-03, optional .env key names (ST-03), and wake lock (ST-02).*

### Start on alternate port with debug

```bash
PORT=3030 bash scripts/termux-start.sh --scanlog
```

*Avoids EADDRINUSE conflicts while enabling /api/debug/scanlog entries.*

### Inspect or reset agreements log

```bash
bash scripts/termux-agreements.sh
bash scripts/termux-agreements.sh --reset
```

*Displays AG-01..AG-03 / ST-00..ST-03 registry and .termux-state/agreements.log.*

### Manual lightningcss ARM64 workaround

```bash
npm install --no-save lightningcss-android-arm64
```

*Fixes missing lightningcss.android-arm64.node on Android Bionic.*
