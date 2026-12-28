#!/usr/bin/env bash
# Shared procedurality & explicit user confirmation library for MetaEye-Void Termux scripts.
# Aligned with Sovereign 'I' confirmation gates and Lex Forensica axioms (LF-08, LF-09, LF-10).
# Must be sourced by scripts/termux-bootstrap.sh, scripts/termux-start.sh, and scripts/termux-agreements.sh.

CONSENT_STATE_DIR="${APP_DIR:-.}/.termux-state"
CONSENT_LOG_FILE="$CONSENT_STATE_DIR/agreements.log"
CONSENT_ENV_MODE="${ENV_MODE:-unknown}"
CONSENT_DRY_RUN="${CONSENT_DRY_RUN:-0}"
CONSENT_ACCEPT_ALL="${CONSENT_ACCEPT_ALL:-0}"
CONSENT_NON_INTERACTIVE="${CONSENT_NON_INTERACTIVE:-0}"

init_consent_state() {
  if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
    return 0
  fi
  (
    umask 077
    mkdir -p "$CONSENT_STATE_DIR"
    if [ ! -f "$CONSENT_LOG_FILE" ]; then
      printf "timestamp_utc\tscript\tagreement_id\tdecision\tenv_mode\tnote\n" > "$CONSENT_LOG_FILE"
    fi
    chmod 600 "$CONSENT_LOG_FILE" 2>/dev/null || true
  )
}

record_agreement_event() {
  local script_name="$1"
  local agreement_id="$2"
  local decision="$3"
  local note="${4:-}"
  if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
    printf "  [dry-run] Would log: %s | %s | %s\n" "$agreement_id" "$decision" "$note"
    return 0
  fi
  init_consent_state
  local ts
  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  # Strip tabs and newlines from note to keep TSV audit log clean
  note="${note//$'\t'/ }"
  note="${note//$'\n'/ }"
  note="${note//$'\r'/ }"
  printf "%s\t%s\t%s\t%s\t%s\t%s\n" \
    "$ts" "$script_name" "$agreement_id" "$decision" "$CONSENT_ENV_MODE" "$note" >> "$CONSENT_LOG_FILE"
}

has_recorded_agreement() {
  local agreement_id="$1"
  [ -f "$CONSENT_LOG_FILE" ] || return 1
  awk -F'\t' -v id="$agreement_id" '$3 == id && $4 == "AGREED" { found=1 } END { exit !found }' "$CONSENT_LOG_FILE"
}

print_banner() {
  local title="$1"
  printf "\n================================================================\n"
  printf " %s\n" "$title"
  printf "================================================================\n"
}

# Sovereign / binding agreement prompt: requires exact phrase "I AGREE" (unless opted in via flag).
# Returns 0 on agreement, 1 on decline (caller decides whether to abort).
confirm_agreement() {
  local script_name="$1"
  local agreement_id="$2"
  local title="$3"
  local scope="$4"
  local impact="$5"
  local allow_cached="${6:-1}"

  if [ "$allow_cached" -eq 1 ] && [ "$CONSENT_DRY_RUN" -eq 0 ] && has_recorded_agreement "$agreement_id"; then
    printf "\n[%s] %s — previously agreed (see .termux-state/agreements.log).\n" "$agreement_id" "$title"
    return 0
  fi

  printf '\n%s\n' "----------------------------------------------------------------"
  printf " AGREEMENT [%s]: %s\n" "$agreement_id" "$title"
  printf " Scope : %s\n" "$scope"
  printf " Impact: %s\n" "$impact"
  printf '%s\n' "----------------------------------------------------------------"

  if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
    printf " [dry-run] Would require explicit confirmation: type 'I AGREE'\n"
    return 0
  fi

  if [ "$CONSENT_ACCEPT_ALL" -eq 1 ]; then
    printf " [auto-accepted via --accept-agreements]\n"
    record_agreement_event "$script_name" "$agreement_id" "AGREED" "flag:--accept-agreements"
    return 0
  fi

  if [ "$CONSENT_NON_INTERACTIVE" -eq 1 ] || [ ! -t 0 ]; then
    printf "ERROR: Non-interactive shell cannot confirm [%s].\n" "$agreement_id"
    printf "Run interactively in Termux, or pass --accept-agreements explicitly.\n"
    record_agreement_event "$script_name" "$agreement_id" "BLOCKED_NON_INTERACTIVE" "missing explicit flag"
    return 2
  fi

  local reply=""
  printf "Type exactly 'I AGREE' to proceed (anything else declines): "
  IFS= read -r reply || reply=""

  if [ "$reply" = "I AGREE" ]; then
    record_agreement_event "$script_name" "$agreement_id" "AGREED" "interactive:I_AGREE"
    printf "Recorded agreement [%s].\n" "$agreement_id"
    return 0
  else
    record_agreement_event "$script_name" "$agreement_id" "DECLINED" "interactive:declined"
    printf "Agreement [%s] declined. No changes made for this step.\n" "$agreement_id"
    return 1
  fi
}

# Standard operational step confirmation (y/N). Safe default is No.
# Returns 0 if approved, 1 if declined/skipped.
confirm_step() {
  local script_name="$1"
  local step_id="$2"
  local title="$3"
  local summary="$4"
  local default_yes="${5:-0}"

  printf "\n[%s] %s\n" "$step_id" "$title"
  printf "  %s\n" "$summary"

  if [ "$CONSENT_DRY_RUN" -eq 1 ]; then
    printf "  [dry-run] Would prompt user before executing.\n"
    return 0
  fi

  if [ "$CONSENT_ACCEPT_ALL" -eq 1 ]; then
    printf "  [auto-approved via --accept-agreements]\n"
    record_agreement_event "$script_name" "$step_id" "APPROVED" "flag:--accept-agreements"
    return 0
  fi

  if [ "$CONSENT_NON_INTERACTIVE" -eq 1 ] || [ ! -t 0 ]; then
    if [ "$default_yes" -eq 1 ]; then
      record_agreement_event "$script_name" "$step_id" "SKIPPED_NON_INTERACTIVE" "no interactive tty"
    else
      record_agreement_event "$script_name" "$step_id" "DECLINED_NON_INTERACTIVE" "no interactive tty"
    fi
    return 1
  fi

  local prompt_hint="[y/N]"
  [ "$default_yes" -eq 1 ] && prompt_hint="[Y/n]"
  local reply=""
  printf "  Proceed? %s: " "$prompt_hint"
  IFS= read -r reply || reply=""

  case "$reply" in
    y|Y|yes|YES)
      record_agreement_event "$script_name" "$step_id" "APPROVED" "interactive:yes"
      return 0
      ;;
    '')
      if [ "$default_yes" -eq 1 ]; then
        record_agreement_event "$script_name" "$step_id" "APPROVED" "interactive:default_yes"
        return 0
      fi
      record_agreement_event "$script_name" "$step_id" "SKIPPED" "interactive:default_no"
      return 1
      ;;
    *)
      record_agreement_event "$script_name" "$step_id" "SKIPPED" "interactive:no"
      return 1
      ;;
  esac
}
