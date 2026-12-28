#!/usr/bin/env bash
set -euo pipefail

# Unified procedural bootstrap for native Termux (Android Bionic ARM64) and PRoot Distro (Ubuntu/Debian).
# Usage:
#   bash scripts/termux-bootstrap.sh [--dry-run] [--accept-agreements] [--non-interactive]

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

CONSENT_DRY_RUN=0
CONSENT_ACCEPT_ALL=0
CONSENT_NON_INTERACTIVE=0
DEBUG_EXPLICIT=""
SCANLOG_DEBUG="${SCANLOG_DEBUG:-0}"

for arg in "$@"; do
  case "$arg" in
    --dry-run) CONSENT_DRY_RUN=1 ;;
    --accept-agreements) CONSENT_ACCEPT_ALL=1 ;;
    --non-interactive) CONSENT_NON_INTERACTIVE=1 ;;
    --debug|--scanlog) SCANLOG_DEBUG=1; DEBUG_EXPLICIT=1 ;;
    --no-debug) SCANLOG_DEBUG=0; DEBUG_EXPLICIT=1 ;;
    -h|--help)
      cat <<'EOF'
Usage: bash scripts/termux-bootstrap.sh [OPTIONS]
  --dry-run             Show procedural stages and required agreements without changing files.
  --accept-agreements   Explicitly pre-accept agreements and optional Termux workaround steps.
  --non-interactive     Fail closed if any required agreement lacks --accept-agreements.
  --debug, --scanlog    Enable verbose redacted scanlog debug mode during install/build.
  --no-debug            Disable scanlog debug mode without prompting.
  -h, --help            Show this help text.
EOF
      exit 0
      ;;
    *)
      printf "Unknown option: %s (use --help)\n" "$arg" >&2
      exit 1
      ;;
  esac
done

export NEEDLE_TELEMETRY=0
export DO_NOT_TRACK=1

# 1. Reject Android shared storage (/sdcard is mounted noexec, breaking node_modules/.bin)
case "$APP_DIR" in
  /sdcard/*|/storage/*|*/storage/shared/*)
    echo "ERROR: Project is on Android shared storage ($APP_DIR), which is mounted noexec."
    echo "Move the repository into \$HOME (for example: mv \"$APP_DIR\" \"\$HOME/metaeye-void\") and re-run."
    exit 1
    ;;
esac

# 2. Detect environment: native Termux vs PRoot Distro vs standard Linux
ENV_MODE="linux"
if [ -n "${TERMUX_VERSION:-}" ] || [ -d "/data/data/com.termux/files/usr" ]; then
  if [ -f "/etc/os-release" ] && grep -qiE "ubuntu|debian|alpine" /etc/os-release; then
    ENV_MODE="proot"
  else
    ENV_MODE="termux"
  fi
fi

# shellcheck source=scripts/lib/termux-consent.sh
source "$APP_DIR/scripts/lib/termux-consent.sh"

print_banner "MetaEye-Void Termux Bootstrap (runtime: $ENV_MODE)"

# 3. Verify Node.js >= 20
if ! command -v node >/dev/null 2>&1; then
  if [ "$ENV_MODE" = "termux" ]; then
    echo "Node.js not found. Install with: pkg update && pkg install -y nodejs-lts"
  else
    echo "Node.js not found. Install Node.js 20+ (22 LTS recommended) before continuing."
  fi
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "ERROR: Node.js >= 20 required (found v$(node -v))."
  exit 1
fi
echo "[1/6] Node.js $(node -v) / npm $(npm -v) verified ($ENV_MODE)"

# 4. Optional scanlog debug mode toggle at start
if [ -z "$DEBUG_EXPLICIT" ] && [ "$CONSENT_ACCEPT_ALL" -eq 0 ] && [ "$CONSENT_NON_INTERACTIVE" -eq 0 ] && [ "$SCANLOG_DEBUG" != "1" ]; then
  if confirm_step "termux-bootstrap.sh" "ST-00" \
    "Enable scanlog debug mode?" \
    "Logs redacted inline contract hashes and vacuum stats to .termux-state/scanlog.log." 0; then
    SCANLOG_DEBUG=1
  fi
fi
export SCANLOG_DEBUG

# 5. Procedural user agreements before modifying node_modules or dist/
rc=0
confirm_agreement "termux-bootstrap.sh" "AG-01" \
  "Local Storage & Zero-Telemetry Build Scope" \
  "Install npm dependencies locally under $APP_DIR and compile dist/client + dist/server." \
  "Reversible local build only. Telemetry is disabled (NEEDLE_TELEMETRY=0, DO_NOT_TRACK=1). No system-wide edits." || rc=$?
if [ "$rc" -ne 0 ]; then
  echo "Bootstrap aborted before installing dependencies."
  [ "$rc" -eq 2 ] && exit 2 || exit 0
fi

rc=0
confirm_agreement "termux-bootstrap.sh" "AG-02" \
  "Offline Local Mode & Sovereign 'I' Confirmation Gate" \
  "Local mode isolates workspace data in browser localStorage; no cloud sync required." \
  "Metaprogram rewrites, macro commits, and external dispatches remain gated by explicit human approval (Lex Forensica LF-09)." || rc=$?
if [ "$rc" -ne 0 ]; then
  echo "Bootstrap aborted by user."
  [ "$rc" -eq 2 ] && exit 2 || exit 0
fi

# 6. Inline contracts check & vacuum pass before install
echo ""
echo "[2/6] Running inline contract check & vacuum hygiene (pre-install)..."
if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
  SCANLOG_DEBUG=0 node scripts/inline-scan-contracts.mjs --phase=install
else
  SCANLOG_DEBUG="$SCANLOG_DEBUG" node scripts/inline-scan-contracts.mjs --phase=install
fi

# 7. Install dependencies with Termux-safe native binary checks
echo ""
echo "[3/6] Installing npm dependencies..."
if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
  echo "  [dry-run] Would run: npm install --no-audit --no-fund (fallback --legacy-peer-deps)"
elif [ "$ENV_MODE" = "termux" ]; then
  if command -v esbuild >/dev/null 2>&1; then
    export ESBUILD_BINARY_PATH="$(command -v esbuild)"
    echo "Using system esbuild binary: $ESBUILD_BINARY_PATH"
  fi

  npm install --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund

  # Optional ARM64 native workaround: lightningcss-android-arm64
  if [ "$(uname -m)" = "aarch64" ] && ! node -e "require('lightningcss')" >/dev/null 2>&1; then
    if confirm_step "termux-bootstrap.sh" "ST-01" \
      "Install lightningcss-android-arm64 workaround?" \
      "Tailwind v4 needs the Android ARM64 native binding. Installs with --no-save (does not edit package.json)." 1; then
      npm install --no-save lightningcss-android-arm64 || \
        echo "WARN: lightningcss-android-arm64 unavailable. See TERMUX_DEPLOY.md for @tailwindcss/postcss fallback."
    fi
  fi

  # Optional fallback: pure-WASM esbuild when native binary fails on Android Bionic
  if [ -z "${ESBUILD_BINARY_PATH:-}" ] && [ -x "node_modules/.bin/esbuild" ]; then
    if ! node_modules/.bin/esbuild --version >/dev/null 2>&1; then
      if confirm_step "termux-bootstrap.sh" "ST-01B" \
        "Install esbuild-wasm fallback?" \
        "Native esbuild failed on Android Bionic. Installs pure-WASM esbuild with --no-save." 1; then
        npm install --no-save esbuild-wasm
        if [ -x "node_modules/esbuild-wasm/bin/esbuild" ]; then
          export ESBUILD_BINARY_PATH="$APP_DIR/node_modules/esbuild-wasm/bin/esbuild"
        fi
      fi
    fi
  fi
else
  npm install --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund
fi

# 8. Build client (dist/client) and server (dist/server) to plain JS
echo ""
echo "[4/6] Building frontend (inline contracts + Vite -> dist/client)..."
if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
  echo "  [dry-run] Would run: npm run scan:contracts && npm run build:client && npm run build:server"
else
  SCANLOG_DEBUG="$SCANLOG_DEBUG" npm run scan:contracts
  if ! npm run build:client; then
    echo ""
    echo "ERROR: Frontend build failed."
    echo "Common Termux causes:"
    echo "  - Illegal instruction (Rolldown on older ARMv8.0 CPU): run inside 'proot-distro login ubuntu' or see TERMUX_DEPLOY.md."
    echo "  - Missing lightningcss.android-arm64.node: install lightningcss-android-arm64 or switch to @tailwindcss/postcss (TERMUX_DEPLOY.md)."
    exit 1
  fi

  echo "[5/6] Building backend (TypeScript -> plain JS dist/server)..."
  npm run build:server
fi

echo ""
echo "[6/6] Bootstrap procedure complete."
echo "Review recorded agreements : bash scripts/termux-agreements.sh"
echo "Start production server    : bash scripts/termux-start.sh"
echo "Local URL                  : http://127.0.0.1:${PORT:-3000}"
