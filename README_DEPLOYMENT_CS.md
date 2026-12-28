# Nasazení: MetaEye-Void (Needle Metacog v3.1.0 — Node.js / TypeScript)

Původní Rust repozitář byl migrován na **Node.js / Express + React / TypeScript** se zachováním všech QSS-U kontraktů (`contracts/`, `proto/`), deterministického 3,072-d embedderu, dvoukanálového metacog enginu, LiveVoice VAD a Lex Forensica lokálního AI profilu.

## 1. Hlavní soubory pro nasazení
- `scripts/termux-bootstrap.sh`, `scripts/termux-start.sh`, `scripts/termux-agreements.sh`: Procedurální instalace, souhlasy uživatele (`AG-01`–`AG-03`), lokální build a spuštění na Android Termux / PRoot / Linux.
- `scripts/inline-scan-contracts.mjs` & `scripts/verify-completeness.mjs`: Inline kontrola kontraktů, vacuum úklid a end-to-end ověření připravenosti.
- `contracts/openapi.yaml`, `contracts/schema.sql`, `proto/needle_discord_metacog.proto`: Původní kontrakty ověřované při startu.
- `contracts/lex_forensica.llm.yaml` & `contracts/Modelfile.lex-forensica`: Specifikace a Ollama Modelfile pro lokální AI s 10 axiomy Lex Forensica.
- `Dockerfile`, `docker-compose.yml`, `fly.toml`: Minimalistický ne-root Node.js 22 kontejner (`PORT=8080`, `/healthz`).

## 2. Rychlé spuštění
### A) Lokálně / Android Termux (offline-first)
```bash
bash scripts/termux-bootstrap.sh
bash scripts/termux-start.sh
```
Podrobný terminálový postup: `TERMINAL_ARCHITECTURE_GUIDE.md` a `TERMUX_DEPLOY.md`.

### B) Docker Compose
```bash
docker compose up --build -d
```

### C) Kompletní kontrola (Step 2 audit)
```bash
npm run verify:all
```
