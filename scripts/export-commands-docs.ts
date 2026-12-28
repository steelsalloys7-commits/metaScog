// Generates a self-contained, ready-to-push standalone commands documentation bundle in ./docs-export/.
// Reuses src/lib/guideCatalog.ts and src/lib/pdfGenerator.ts so docs, UI, and PDFs stay 100% aligned.
// Usage: npm run export:docs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GUIDE_SHEETS,
  type GuideSheetId,
  buildCompleteHandbookPdfInput,
  buildGuideCommands,
  buildGuideHints,
  buildPdfInputForSheet,
} from '../src/lib/guideCatalog.ts';
import { buildGuidePdfBytes } from '../src/lib/pdfGenerator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outDir = path.join(projectRoot, 'docs-export');
const pdfDir = path.join(outDir, 'pdf');

const BASE_URL = 'http://127.0.0.1:3000';

const SHEET_MD_FILES: Record<GuideSheetId, string> = {
  termux: 'TERMUX_COMMANDS.md',
  endpoints: 'API_ENDPOINTS.md',
  lex_forensica: 'LEX_FORENSICA_LOCAL_AI.md',
  deploy: 'DEPLOY_AND_VERIFY.md',
};

function renderSheetMarkdown(sheetId: GuideSheetId): string {
  const meta = GUIDE_SHEETS.find((s) => s.id === sheetId)!;
  const hints = buildGuideHints().filter((h) => h.sheet === sheetId);
  const commands = buildGuideCommands(BASE_URL).filter((c) => c.sheet === sheetId);

  const lines: string[] = [
    `# ${meta.title}`,
    '',
    meta.description,
    '',
    `- **PDF Sheet**: \`pdf/${meta.filename}\``,
    `- **Default Base URL**: \`${BASE_URL}\``,
    `- **Sanitized Notice**: No secrets or credentials included; replace \`$ACCESS_TOKEN\`, \`$REFRESH_TOKEN\`, \`$TOKEN_ID\`, or \`$DISCORD_WEBHOOK_URL\` with local runtime values.`,
    '',
    '## Key Hints & Safeguards',
    '',
    ...hints.map((h) => `- ${h.text}`),
    '',
    '## Commands',
    '',
  ];

  for (const cmd of commands) {
    lines.push(`### ${cmd.label}`);
    lines.push('');
    lines.push('```bash');
    lines.push(cmd.command);
    lines.push('```');
    lines.push('');
    lines.push(`*${cmd.note}*`);
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

function renderCompleteHandbook(): string {
  const lines: string[] = [
    '# MetaEye-Void (Needle Metacog v3.1.0) — Complete Commands Handbook',
    '',
    'Standalone, offline-first command documentation synthesized from the live MetaEye-Void guide catalog.',
    'All values are sanitized defaults (`HOST=127.0.0.1`, `PORT=3000`, `SCANLOG_DEBUG=0`, `NEEDLE_TELEMETRY=0`).',
    '',
    '## Table of Contents',
    '',
    '1. [Termux Setup & Consent Flags](#termux-setup--consent-flags)',
    '2. [Full 22-Endpoint Curl Sheet](#full-22-endpoint-curl-sheet)',
    '3. [Lex Forensica Axioms & Local AI](#lex-forensica-axioms--local-ai)',
    '4. [Docker, Fly.io & Verification](#docker-flyio--verification)',
    '',
    '---',
    '',
  ];

  for (const sheet of GUIDE_SHEETS) {
    const hints = buildGuideHints().filter((h) => h.sheet === sheet.id);
    const commands = buildGuideCommands(BASE_URL).filter((c) => c.sheet === sheet.id);

    lines.push(`## ${sheet.title}`);
    lines.push('');
    lines.push(sheet.description);
    lines.push('');
    lines.push('### Hints & Safeguards');
    lines.push('');
    for (const h of hints) {
      lines.push(`- ${h.text}`);
    }
    lines.push('');
    lines.push('### Commands');
    lines.push('');
    for (const cmd of commands) {
      lines.push(`#### ${cmd.label}`);
      lines.push('');
      lines.push('```bash');
      lines.push(cmd.command);
      lines.push('```');
      lines.push('');
      lines.push(`*${cmd.note}*`);
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  }

  lines.push('## Consent & Agreement IDs Quick Reference');
  lines.push('');
  lines.push('| ID | Script | Purpose | Rule |');
  lines.push('|---|---|---|---|');
  lines.push('| `AG-01` | `termux-bootstrap.sh` | `$HOME` storage, zero telemetry, local build | Exact `I AGREE` (cached) |');
  lines.push('| `AG-02` | `termux-bootstrap.sh` | Offline `localStorage` & Sovereign `I` gate (`LF-09`) | Exact `I AGREE` (cached) |');
  lines.push('| `AG-03` | `termux-start.sh` | Local loopback bind (`127.0.0.1:3000`) | Exact `I AGREE` (cached) |');
  lines.push('| `AG-03-LAN` | `termux-start.sh` | Non-loopback bind warning (`HOST=0.0.0.0`) | Always fresh `I AGREE` |');
  lines.push('| `ST-00` | `bootstrap` / `start` | Optional `SCANLOG_DEBUG` mode toggle | `y/N` prompt |');
  lines.push('| `ST-01` / `ST-01B` | `termux-bootstrap.sh` | Optional ARM64 `lightningcss` / `esbuild-wasm` | `y/N` (`--no-save`) |');
  lines.push('| `ST-02` | `termux-start.sh` | Optional Termux-API wake lock & notification | `y/N` (auto-released) |');
  lines.push('| `ST-03` | `termux-start.sh` | Optional local `.env` key export (names only) | `y/N` prompt |');
  lines.push('');

  lines.push('## Sanitized Environment Variables');
  lines.push('');
  lines.push('```bash');
  lines.push('HOST=127.0.0.1          # Use 0.0.0.0 only inside containers (Docker/Fly.io)');
  lines.push('PORT=3000               # Default local port (8080 inside container manifests)');
  lines.push('NODE_ENV=production     # Serves prebuilt dist/client + dist/server/server.js');
  lines.push('SCANLOG_DEBUG=0         # 1 enables redacted vacuum/contract scanlog entries');
  lines.push('NEEDLE_TELEMETRY=0      # Telemetry disabled');
  lines.push('DO_NOT_TRACK=1          # Tracking disabled');
  lines.push('DISCORD_WEBHOOK_URL=    # Optional server-side only; empty keeps dry-run preview');
  lines.push('```');
  lines.push('');

  return lines.join('\n').trimEnd() + '\n';
}

function renderStandaloneReadme(): string {
  return [
    '# MetaEye-Void Commands Documentation',
    '',
    'Standalone, zero-secret documentation bundle for **MetaEye-Void (Needle Metacog v3.1.0)** — ready to push as its own repository or attach alongside deployments.',
    '',
    '## Included Markdown Guides',
    '',
    '- [`COMMANDS_HANDBOOK.md`](./COMMANDS_HANDBOOK.md) — Complete single-file command reference (all 4 topics + consent IDs + sanitized env vars)',
    '- [`TERMUX_COMMANDS.md`](./TERMUX_COMMANDS.md) — Native Termux & PRoot setup, flags, ARM64 workarounds, and agreements log',
    '- [`API_ENDPOINTS.md`](./API_ENDPOINTS.md) — All 22 aligned HTTP endpoints (`L0`–`L4`) with copyable `curl` commands',
    '- [`LEX_FORENSICA_LOCAL_AI.md`](./LEX_FORENSICA_LOCAL_AI.md) — 10 Lex Forensica axioms (`LF-01`–`LF-10`) and Ollama / `llama.cpp` commands',
    '- [`DEPLOY_AND_VERIFY.md`](./DEPLOY_AND_VERIFY.md) — Inline contract scan, npm scripts, Docker Compose, Fly.io, and `verify:all`',
    '',
    '## Included Printable PDFs (`pdf/`)',
    '',
    '- [`pdf/metaeye-void-handbook.pdf`](./pdf/metaeye-void-handbook.pdf) — Complete combined multi-page handbook',
    '- [`pdf/termux-setup-guide.pdf`](./pdf/termux-setup-guide.pdf)',
    '- [`pdf/api-endpoints-sheet.pdf`](./pdf/api-endpoints-sheet.pdf)',
    '- [`pdf/lex-forensica-guide.pdf`](./pdf/lex-forensica-guide.pdf)',
    '- [`pdf/deploy-verify-guide.pdf`](./pdf/deploy-verify-guide.pdf)',
    '',
    '## Push This Bundle as a Separate Repository',
    '',
    '```bash',
    'cd docs-export',
    'git init -b main',
    'git add .',
    'git commit -m "docs: MetaEye-Void complete commands handbook and PDF guides"',
    'git remote add origin <YOUR_DOCS_REPO_URL>',
    'git push -u origin main',
    '```',
    '',
    '*All generated files are offline-safe, free of secrets, and regenerated anytime from the main repo with `npm run export:docs`.*',
    '',
  ].join('\n');
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(pdfDir, { recursive: true });

// 1. Write standalone Markdown bundle
fs.writeFileSync(path.join(outDir, 'README.md'), renderStandaloneReadme(), 'utf8');
fs.writeFileSync(path.join(outDir, 'COMMANDS_HANDBOOK.md'), renderCompleteHandbook(), 'utf8');
for (const sheet of GUIDE_SHEETS) {
  fs.writeFileSync(path.join(outDir, SHEET_MD_FILES[sheet.id]), renderSheetMarkdown(sheet.id), 'utf8');
}

// 2. Write pre-generated offline PDF sheets + complete handbook
const generatedPdfs: Array<{ filename: string; bytes: number; pages: number }> = [];
for (const sheet of GUIDE_SHEETS) {
  const { bytes, pageCount } = buildGuidePdfBytes(buildPdfInputForSheet(sheet.id, BASE_URL));
  fs.writeFileSync(path.join(pdfDir, sheet.filename), bytes);
  generatedPdfs.push({ filename: sheet.filename, bytes: bytes.length, pages: pageCount });
}
const handbook = buildGuidePdfBytes(buildCompleteHandbookPdfInput(BASE_URL));
fs.writeFileSync(path.join(pdfDir, 'metaeye-void-handbook.pdf'), handbook.bytes);
generatedPdfs.push({
  filename: 'metaeye-void-handbook.pdf',
  bytes: handbook.bytes.length,
  pages: handbook.pageCount,
});

console.log(
  JSON.stringify(
    {
      exported_dir: 'docs-export',
      markdown_files: 6,
      pdf_files: generatedPdfs,
    },
    null,
    2,
  ),
);
