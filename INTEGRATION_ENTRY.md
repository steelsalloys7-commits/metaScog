# MetaEye-Void — Combo Repo Integration Entry & Lex Forensica Alignment

This document is the single entry point for connecting external repositories, local LLM runtimes (Ollama / `llama.cpp`), Termux deployments, or Discord bridges to **MetaEye-Void (Needle Metacog v3.1.0)**.

## Canonical Entry Endpoints

When the server is running (default `http://127.0.0.1:3000` on Termux via `scripts/termux-start.sh`, or port `3000` in cloud/container mode):

- **Terminal-only end-to-end guide**: `TERMINAL_ARCHITECTURE_GUIDE.md`
- **Machine-readable repo manifest**: `GET /api/integration/manifest`
- **Lex Forensica local AI spec (JSON)**: `GET /api/integration/lex-forensica?format=json`
- **Lex Forensica local AI spec (YAML)**: `GET /api/integration/lex-forensica?format=yaml`
- **Ollama Modelfile**: `GET /api/integration/lex-forensica?format=modelfile`
- **Vacuum & scanlog debug mode**: `GET /api/debug/scanlog`, `POST /api/debug/scanlog/toggle`
- **Health & contract state**: `GET /healthz`
- **Prometheus metrics**: `GET /metrics`

## Core Concept Alignment Matrix

| Layer | Core Concept | Source Anchor | Primary Endpoints |
|---|---|---|---|
| `L0_QSSU_ContractGuard` | Fail-closed contract verification (`openapi.yaml`, `schema.sql`, `needle_discord_metacog.proto`) | `src/engine.ts` (`verifyQssuContracts`) | `GET /healthz`, `GET /metrics`, `GET /api/integration/manifest` |
| `L1_Needle_Engine` | Cactus Needle 3 (2/4/8/16/20L) / Needle 2 (14MB Core) + 3,072-d FNV-1a deterministic embedder | `src/engine.ts` (`CactusNeedleEngine`) | `GET /api/tools`, `POST /api/embed`, `POST /api/model/hotswap` |
| `L2_Metacog_DualChannel` | Channel 1 vocal (`<= 60` words) + Channel 2 scratchpad, ACT-R gate, Terminology Firewall, Shorthand Macros | `src/engine.ts` (`MetacogAssistantEngine`) | `POST /api/metacog/turn`, `POST /api/macros/verify`, `GET /api/sessions`, `GET /api/sessions/:id` |
| `L3_LiveVoice_Interlock` | Precision-aware VAD, Parr POMDP hesitation pause holds, Bayesian phonetic STT repair | `src/engine.ts` (`LiveVoiceApiModule`) | `POST /api/voice/vad`, `POST /api/voice/utterance` |
| `L4_Discord_Auth_Bridge` | Scoped token lifecycle (`PASETOv4`-format) + SSRF-safe Discord webhook bridge (dry-run when unconfigured) | `src/services/tokenStore.ts`, `src/services/discordBridge.ts` | `POST /api/auth/*`, `GET /api/discord/status`, `POST /api/discord/turn`, `POST /api/discord/dispatch` |

## Confidence & Sovereign 'I' Confirmation Contract

Every combo-repo integration must respect the same three-tier decision gate enforced by MetaEye-Void and **Lex Forensica Axioms (`LF-03`, `LF-09`)**:

- `confidence < 0.10`: Suppress tool call and record in `suppressed_calls`.
- `0.10 <= confidence < 0.75` (or any metaprogram rewrite, shorthand macro commit, binding forensic classification, or external dispatch): Return `requires_human_confirmation: true` and wait for explicit Sovereign `'I'` approval.
- `confidence >= 0.75` (non-destructive read/classification only): Eligible for autonomous execution with audit log entry.

## Local AI Setup (Lex Forensica Axioms)

Canonical files live under `/contracts/`:

- `contracts/lex_forensica.llm.yaml` — Full LLM specification (10 Lex Forensica axioms `LF-01`..`LF-10`, runtime parameters, dual-channel JSON output schema, EN/CZ terminology firewall pairs, tool bindings).
- `contracts/Modelfile.lex-forensica` — Ready-to-load Ollama Modelfile.

```bash
# Build local Ollama model on desktop or PRoot Distro
ollama create lex-forensica -f contracts/Modelfile.lex-forensica
OLLAMA_HOST=127.0.0.1:11434 ollama run lex-forensica
```

For native Termux / low-RAM ARM64 devices, swap the `FROM` line in `contracts/Modelfile.lex-forensica` to a locally cached 1B–3B `Q4_K_M` instruct model (`llama3.2:1b` or `qwen2.5:1.5b-instruct`).

## Persistence Adapters (Dual-Mode)

- **Cloud Sync Mode**: Firebase Auth (Google Sign-In) + Cloud Firestore (`src/lib/firestoreService.ts`, rules in `firestore.rules`).
- **Offline Local Mode**: Browser `localStorage` adapter (`src/lib/localStore.ts`), activated via **Continue offline (local mode)** for air-gapped or Termux local usage.
