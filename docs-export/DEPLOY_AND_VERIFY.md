# Docker, Fly.io & Verification

Non-root container builds, sanitized environment defaults, inline contract checks, and Step 2 completeness verification.

- **PDF Sheet**: `pdf/deploy-verify-guide.pdf`
- **Default Base URL**: `http://127.0.0.1:3000`
- **Sanitized Notice**: No secrets or credentials included; replace `$ACCESS_TOKEN`, `$REFRESH_TOKEN`, `$TOKEN_ID`, or `$DISCORD_WEBHOOK_URL` with local runtime values.

## Key Hints & Safeguards

- The Docker runtime uses a minimal non-root Node.js 22 Alpine image running plain node dist/server/server.js with zero build tools at runtime.
- Keep .env local and uncommitted; .env.example contains sanitized defaults (HOST=127.0.0.1, SCANLOG_DEBUG=0, empty webhook placeholders).
- Run npm run verify:all before deploying to confirm all 5 contracts, zero stale references, zero unfinished stubs, 22 mounted endpoints, and a live smoke check.

## Commands

### Standalone inline contracts & vacuum check

```bash
npm run scan:contracts
node scripts/inline-scan-contracts.mjs --phase=build --debug
```

*Verifies all 5 contract files, cleans .tmp/.bak files, trims scanlog.log.*

### Full production build (inline + client + server)

```bash
npm run build
```

*Runs inline-scan-contracts, Vite build (-> dist/client), and tsc (-> dist/server).*

### Step 2 full completeness & smoke check

```bash
npm run verify:all
```

*Validates sanitized manifests, zero stubs, 22 mounted endpoints, shell syntax, and live server smoke test.*

### TypeScript & Firestore rules lint

```bash
npm run lint && npm run lint:rules
```

*Runs tsc --noEmit and eslint firestore.rules.*

### Initialize sanitized local .env

```bash
cp .env.example .env
```

*Never commit .env; omit completely for offline dry-run operation.*

### Build & start non-root Docker Compose stack

```bash
docker compose up --build -d && docker compose ps
```

*Publishes 127.0.0.1:8080, read-only rootfs, 256M cap, and /healthz check.*

### Check container health & stop cleanly

```bash
docker compose logs --tail=40 metaeye-void
docker compose down
```

*Use down without deleting local workspace docs.*

### Deploy to Fly.io using fly.toml

```bash
flyctl deploy --config fly.toml
```

*Uses PORT=8080, HOST=0.0.0.0, SCANLOG_DEBUG=0, HTTPS redirect, and /healthz check.*
