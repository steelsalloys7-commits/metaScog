# MetaEye-Void Commands Documentation

Standalone, zero-secret documentation bundle for **MetaEye-Void (Needle Metacog v3.1.0)** — ready to push as its own repository or attach alongside deployments.

## Included Markdown Guides

- [`COMMANDS_HANDBOOK.md`](./COMMANDS_HANDBOOK.md) — Complete single-file command reference (all 4 topics + consent IDs + sanitized env vars)
- [`TERMUX_COMMANDS.md`](./TERMUX_COMMANDS.md) — Native Termux & PRoot setup, flags, ARM64 workarounds, and agreements log
- [`API_ENDPOINTS.md`](./API_ENDPOINTS.md) — All 22 aligned HTTP endpoints (`L0`–`L4`) with copyable `curl` commands
- [`LEX_FORENSICA_LOCAL_AI.md`](./LEX_FORENSICA_LOCAL_AI.md) — 10 Lex Forensica axioms (`LF-01`–`LF-10`) and Ollama / `llama.cpp` commands
- [`DEPLOY_AND_VERIFY.md`](./DEPLOY_AND_VERIFY.md) — Inline contract scan, npm scripts, Docker Compose, Fly.io, and `verify:all`

## Included Printable PDFs (`pdf/`)

- [`pdf/metaeye-void-handbook.pdf`](./pdf/metaeye-void-handbook.pdf) — Complete combined multi-page handbook
- [`pdf/termux-setup-guide.pdf`](./pdf/termux-setup-guide.pdf)
- [`pdf/api-endpoints-sheet.pdf`](./pdf/api-endpoints-sheet.pdf)
- [`pdf/lex-forensica-guide.pdf`](./pdf/lex-forensica-guide.pdf)
- [`pdf/deploy-verify-guide.pdf`](./pdf/deploy-verify-guide.pdf)

## Push This Bundle as a Separate Repository

```bash
cd docs-export
git init -b main
git add .
git commit -m "docs: MetaEye-Void complete commands handbook and PDF guides"
git remote add origin <YOUR_DOCS_REPO_URL>
git push -u origin main
```

*All generated files are offline-safe, free of secrets, and regenerated anytime from the main repo with `npm run export:docs`.*
