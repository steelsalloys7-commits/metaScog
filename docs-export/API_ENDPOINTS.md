# Full 22-Endpoint Curl Sheet

Every live MetaEye-Void endpoint grouped by layer (L0-L4) with copyable curl commands and confirmation gate notes.

- **PDF Sheet**: `pdf/api-endpoints-sheet.pdf`
- **Default Base URL**: `http://127.0.0.1:3000`
- **Sanitized Notice**: No secrets or credentials included; replace `$ACCESS_TOKEN`, `$REFRESH_TOKEN`, `$TOKEN_ID`, or `$DISCORD_WEBHOOK_URL` with local runtime values.

## Key Hints & Safeguards

- Confidence gate contract: below 0.10 suppressed, 0.10 to 0.74 requires Sovereign I confirmation, 0.75+ autonomous non-destructive only.
- GET /api/debug/scanlog returns summary counters while quiet; entries appear only after enabling SCANLOG_DEBUG=1 or calling POST /api/debug/scanlog/toggle.
- POST /api/discord/dispatch stays safely in dry-run preview mode unless DISCORD_WEBHOOK_URL is configured server-side.
- All token endpoints (/api/auth/*) operate with scoped PASETOv4-format bindings; expired tokens are pruned automatically by the background vacuum layer.

## Commands

### 01 · GET /healthz (L0 Open)

```bash
curl -s http://127.0.0.1:3000/healthz
```

*Service readiness, QSS-U State B, active Needle slice, Discord mode.*

### 02 · GET /metrics (L0 Open)

```bash
curl -s http://127.0.0.1:3000/metrics
```

*Prometheus exposition counters for turns, gated calls, suppressed calls, voice frames.*

### 03 · GET /api/integration/manifest (L0 Open)

```bash
curl -s http://127.0.0.1:3000/api/integration/manifest
```

*Combo-repo alignment manifest across 5 layers and 22 endpoints.*

### 04 · GET /api/integration/lex-forensica (L0 Open)

```bash
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=json'
```

*Supports format=json, format=yaml, or format=modelfile.*

### 05 · GET /api/debug/scanlog (L0 Open)

```bash
curl -s http://127.0.0.1:3000/api/debug/scanlog
```

*Vacuum pass counts and contract status; entries visible only when debug is enabled.*

### 06 · POST /api/debug/scanlog/toggle (L0 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/debug/scanlog/toggle -H 'Content-Type: application/json' -d '{"enabled":true,"run_vacuum":true}'
```

*Toggles SCANLOG_DEBUG at runtime and optionally triggers an immediate vacuum pass.*

### 07 · GET /api/tools (L1 Open)

```bash
curl -s http://127.0.0.1:3000/api/tools
```

*Lists registered Needle tool schemas, regex triggers, and embedding dim (3,072).*

### 08 · POST /api/embed (L1 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/embed -H 'Content-Type: application/json' -d '{"text":"Lex Forensica provenance","compare_text":"chain of custody"}'
```

*Returns 3,072-d vector, pairwise cosine similarity, and ranked tool matches.*

### 09 · POST /api/model/hotswap (L1 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/model/hotswap -H 'Content-Type: application/json' -d '{"generation":3,"layers":16}'
```

*Switches between Needle 3 (2/4/8/16/20L) and Needle 2 (14MB Core).*

### 10 · POST /api/metacog/turn (L2 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/metacog/turn -H 'Content-Type: application/json' -d '{"session_id":"cli-1","utterance":"Inspect amnesic blockade","language":"EN","explicit_confirmation":false}'
```

*Dual-channel EN/CZ turn; set explicit_confirmation=true only after human approval.*

### 11 · POST /api/macros/verify (L2 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/macros/verify -H 'Content-Type: application/json' -d '{"macro_trigger":"glass-lock","formal_expansion":"Audit transparent prior","approved_by_sovereign_i":false}'
```

*Scores macro warrant and enforces Sovereign I confirmation gate.*

### 12 · GET /api/sessions (L2 Open)

```bash
curl -s http://127.0.0.1:3000/api/sessions
```

*Lists active in-memory sessions and audit log count.*

### 13 · GET /api/sessions/:id (L2 Open)

```bash
curl -s http://127.0.0.1:3000/api/sessions/cli-1
```

*Fetches Channel 2 scratchpad state for a session ID.*

### 14 · POST /api/voice/vad (L3 Open)

```bash
curl -s -X POST http://127.0.0.1:3000/api/voice/vad -H 'Content-Type: application/json' -d '{"session_id":"voice-1","pcm_16khz_mono":[0.01,0.02,-0.01],"has_hesitation_marker":true}'
```

*Evaluates precision-aware VAD and hesitation pause holds over PCM samples.*

### 15 · POST /api/voice/utterance (L3 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/voice/utterance -H 'Content-Type: application/json' -d '{"session_id":"voice-1","transcript":"inspect locked door","language":"EN"}'
```

*Runs Bayesian phonetic STT repair and dispatches completed voice turn.*

### 16 · POST /api/auth/authenticate (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/authenticate -H 'Content-Type: application/json' -d '{"user_id":"local-user","session_id":"cli-1","role":"CoExplorer","label":"cli"}'
```

*Issues scoped PASETOv4-format access and refresh token pair.*

### 17 · POST /api/auth/validate (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/validate -H 'Content-Type: application/json' -d '{"paseto_access_token":"$ACCESS_TOKEN","expected_user_id":"local-user","expected_session_id":"cli-1"}'
```

*Validates token binding against expected user and session IDs.*

### 18 · POST /api/auth/rotate (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/rotate -H 'Content-Type: application/json' -d '{"refresh_token":"$REFRESH_TOKEN"}'
```

*Issues a new token pair and revokes the previous refresh token.*

### 19 · POST /api/auth/revoke (L4 Token Scoped)

```bash
curl -s -X POST http://127.0.0.1:3000/api/auth/revoke -H 'Content-Type: application/json' -d '{"token_id":"$TOKEN_ID"}'
```

*Revokes a token immediately by token_id.*

### 20 · GET /api/discord/status (L4 Open)

```bash
curl -s http://127.0.0.1:3000/api/discord/status
```

*Reports live webhook vs dry-run preview mode.*

### 21 · POST /api/discord/turn (L4 Sovereign Gate)

```bash
curl -s -X POST http://127.0.0.1:3000/api/discord/turn -H 'Content-Type: application/json' -d '{"discord_user_id":"user-1","channel_id":"ch-1","utterance":"Audit autopilot rule","language":"EN","explicit_confirmation":false}'
```

*Executes metacog turn framed for Discord bot context.*

### 22 · POST /api/discord/dispatch (L4 Webhook Guard)

```bash
curl -s -X POST http://127.0.0.1:3000/api/discord/dispatch -H 'Content-Type: application/json' -d '{"session_id":"cli-1","channel_1_vocal":"Grounded summary.","language":"EN","confidence":0.82,"explicit_confirmation":true}'
```

*Sends SSRF-guarded embed when DISCORD_WEBHOOK_URL is set, or returns dry-run preview.*
