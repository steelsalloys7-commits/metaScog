#!/usr/bin/env bash
set -euo pipefail

# Inspect or reset recorded Termux user agreements (.termux-state/agreements.log).
# Usage:
#   bash scripts/termux-agreements.sh          # Show agreement registry & recorded log
#   bash scripts/termux-agreements.sh --reset  # Archive & clear recorded agreements (with confirmation)

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/lib/termux-consent.sh
source "$APP_DIR/scripts/lib/termux-consent.sh"

RESET=0
for arg in "$@"; do
  case "$arg" in
    --reset) RESET=1 ;;
    -h|--help)
      printf "Usage: bash scripts/termux-agreements.sh [--reset]\n"
      exit 0
      ;;
    *)
      printf "Unknown option: %s\n" "$arg" >&2
      exit 1
      ;;
  esac
done

print_banner "MetaEye-Void Termux Agreements Registry"
cat <<'EOF'
AG-01  Local Storage & Build Scope (bootstrap)
       Confirms repo lives inside $HOME (not /sdcard), zero telemetry, on-device build to dist/.
AG-02  Offline Local Mode & Sovereign 'I' Gate (bootstrap)
       Confirms localStorage isolation and human confirmation for rewrites, macros, and dispatches.
AG-03  Network Bind & Secure Origin (start)
       Confirms loopback 127.0.0.1 bind (strict 'I AGREE' if overridden to LAN/0.0.0.0).
ST-01  Optional ARM64 Native Workarounds (bootstrap)
       Prompts before installing lightningcss-android-arm64 or esbuild-wasm fallbacks.
ST-02  Optional Termux-API Hooks (start)
       Prompts before acquiring termux-wake-lock and posting ongoing termux-notification.
ST-03  Optional Local .env Loading (start)
       Lists key names only (never values) and prompts before exporting .env entries.
EOF

if [ "$RESET" -eq 1 ]; then
  if [ ! -f "$CONSENT_LOG_FILE" ]; then
    printf "\nNo recorded agreement log found at %s.\n" "$CONSENT_LOG_FILE"
    exit 0
  fi
  if confirm_step "termux-agreements.sh" "RESET-01" "Reset recorded agreements" \
    "Removes $CONSENT_LOG_FILE so all agreements will be prompted fresh next run." 0; then
    rm -f "$CONSENT_LOG_FILE"
    printf "Cleared local agreements log.\n"
  else
    printf "Reset cancelled.\n"
  fi
  exit 0
fi

printf "\nRecorded decisions (%s):\n" "$CONSENT_LOG_FILE"
if [ -f "$CONSENT_LOG_FILE" ]; then
  cat "$CONSENT_LOG_FILE"
else
  printf "  (none recorded yet)\n"
fi
