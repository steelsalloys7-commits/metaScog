#!/usr/bin/env bash
set -euo pipefail

# Procedural launcher for prebuilt MetaEye-Void production server (plain Node.js, no tsx/esbuild at runtime).
# Includes explicit user confirmations for network exposure, Termux-API hooks, and local .env loading.
# Usage:
#   bash scripts/termux-start.sh [--dry-run] [--accept-agreements] [--non-interactive]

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
Usage: bash scripts/termux-start.sh [OPTIONS]
  --dry-run             Show startup procedure and agreements without launching the server.
  --accept-agreements   Explicitly pre-accept startup agreements and optional hooks.
  --non-interactive     Fail closed if any required agreement lacks --accept-agreements.
  --debug, --scanlog    Enable verbose redacted scanlog debug mode and vacuum trace output.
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

export NODE_ENV="production"
export HOST="${HOST:-127.0.0.1}"
export PORT="${PORT:-3000}"
export NEEDLE_TELEMETRY=0
export DO_NOT_TRACK=1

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

print_banner "MetaEye-Void Termux Production Launch ($ENV_MODE)"

if [ "$CONSENT_DRY_RUN" -eq 0 ] && { [ ! -f "$APP_DIR/dist/server/server.js" ] || [ ! -f "$APP_DIR/dist/client/index.html" ]; }; then
  echo "Production build not found. Run 'bash scripts/termux-bootstrap.sh' first."
  exit 1
fi

# 1. Network bind & secure-origin confirmation
rc=0
if [ "$HOST" = "127.0.0.1" ] || [ "$HOST" = "localhost" ]; then
  confirm_agreement "termux-start.sh" "AG-03" \
    "Local Loopback Server Bind (${HOST}:${PORT})" \
    "Starts plain Node.js server bound strictly to device loopback (no LAN exposure)." \
    "Chrome secure-context features (LiveVoice mic & Google popup) stay enabled on http://${HOST}:${PORT}." || rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "Launch cancelled by user."
    [ "$rc" -eq 2 ] && exit 2 || exit 0
  fi
else
  # Non-loopback binding always prompts fresh (allow_cached=0) because of LAN exposure risk
  confirm_agreement "termux-start.sh" "AG-03-LAN" \
    "WARNING: Non-Loopback Network Bind (${HOST}:${PORT})" \
    "Exposes MetaEye-Void beyond loopback to other devices on the local network." \
    "HTTP on non-localhost breaks browser microphone LiveVoice & Google Sign-In. Proceed only on trusted private networks." 0 || rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "Launch cancelled to protect loopback isolation."
    [ "$rc" -eq 2 ] && exit 2 || exit 0
  fi
fi

# 2. Optional local .env loading (prints ONLY variable names, never secret values)
if [ -f "$APP_DIR/.env" ]; then
  ENV_KEYS=()
  while IFS='=' read -r key _value; do
    case "$key" in
      ''|\#*) continue ;;
    esac
    if [[ "$key" =~ ^[A-Z_][A-Z0-9_]*$ ]]; then
      ENV_KEYS+=("$key")
    fi
  done < "$APP_DIR/.env"

  if [ "${#ENV_KEYS[@]}" -gt 0 ]; then
    KEY_LIST="${ENV_KEYS[*]}"
    if confirm_step "termux-start.sh" "ST-03" \
      "Load optional local .env variables?" \
      "Detected keys (values hidden): $KEY_LIST" 0; then
      if [ "$CONSENT_DRY_RUN" -eq 0 ]; then
        while IFS='=' read -r key value; do
          case "$key" in
            ''|\#*) continue ;;
          esac
          if [[ "$key" =~ ^[A-Z_][A-Z0-9_]*$ ]] && [ -z "${!key+x}" ]; then
            export "$key=${value%$'\r'}"
          fi
        done < "$APP_DIR/.env"
        echo "  Loaded ${#ENV_KEYS[@]} local .env key(s)."
      fi
    else
      echo "  Skipped .env loading (Discord bridge remains in dry-run preview if unset)."
    fi
  fi
fi

# 3. Optional Termux-API wake lock & notification hooks with guaranteed cleanup
WAKE_LOCK_HELD=0
NOTIF_ID="metaeye-void-server"
URL="http://${HOST}:${PORT}"

cleanup() {
  if [ "$WAKE_LOCK_HELD" -eq 1 ] && command -v termux-wake-unlock >/dev/null 2>&1; then
    termux-wake-unlock >/dev/null 2>&1 || true
    echo "Released Termux wake lock."
  fi
  if command -v termux-notification-remove >/dev/null 2>&1; then
    termux-notification-remove "$NOTIF_ID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

if command -v termux-wake-lock >/dev/null 2>&1 || command -v termux-notification >/dev/null 2>&1; then
  if confirm_step "termux-start.sh" "ST-02" \
    "Enable Termux-API wake lock & ongoing notification?" \
    "Helps prevent Android Doze from suspending the server; released automatically on Ctrl+C." 1; then
    if [ "$CONSENT_DRY_RUN" -eq 0 ]; then
      if command -v termux-wake-lock >/dev/null 2>&1; then
        termux-wake-lock >/dev/null 2>&1 && WAKE_LOCK_HELD=1 || true
        [ "$WAKE_LOCK_HELD" -eq 1 ] && echo "  Acquired Termux wake lock."
      fi
      if command -v termux-notification >/dev/null 2>&1; then
        termux-notification \
          --id "$NOTIF_ID" \
          --title "MetaEye-Void running" \
          --content "Serving production build at ${URL}" \
          --ongoing >/dev/null 2>&1 || true
      fi
    fi
  fi
else
  echo ""
  echo "Note: Termux-API commands not detected (optional). Install termux-api for wake lock & notifications."
fi

# 4. Optional scanlog debug mode toggle at start & inline vacuum/contract pass
if [ -z "$DEBUG_EXPLICIT" ] && [ "$CONSENT_ACCEPT_ALL" -eq 0 ] && [ "$CONSENT_NON_INTERACTIVE" -eq 0 ] && [ "$SCANLOG_DEBUG" != "1" ]; then
  if confirm_step "termux-start.sh" "ST-00" \
    "Enable scanlog debug mode?" \
    "Turns on redacted vacuum/contract scanlog output and /api/debug/scanlog entries." 0; then
    SCANLOG_DEBUG=1
  fi
fi
export SCANLOG_DEBUG

if command -v node >/dev/null 2>&1; then
  if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
    SCANLOG_DEBUG=0 node "$APP_DIR/scripts/inline-scan-contracts.mjs" --phase=start
  else
    SCANLOG_DEBUG="$SCANLOG_DEBUG" node "$APP_DIR/scripts/inline-scan-contracts.mjs" --phase=start
  fi
fi

if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
  echo ""
  echo "[dry-run] Would execute: SCANLOG_DEBUG=${SCANLOG_DEBUG} node $APP_DIR/dist/server/server.js (${URL})"
  exit 0
fi

echo ""
echo "Starting MetaEye-Void at ${URL} (scanlog_debug=${SCANLOG_DEBUG}, press Ctrl+C to stop)..."
node "$APP_DIR/dist/server/server.js"
