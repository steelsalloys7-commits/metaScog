#!/usr/bin/env node
// Pure Node.js inline contract verifier & local vacuum hygiene pass.
// Runs at install (preinstall / bootstrap start), inside npm run build, and before server start.
// Zero third-party dependencies — safe on native Termux, PRoot, Linux, and CI.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
let phase = 'build';
let debug = process.env.SCANLOG_DEBUG === '1' || process.env.SCANLOG_DEBUG === 'true';

for (const arg of args) {
  if (arg.startsWith('--phase=')) {
    const val = arg.slice('--phase='.length).trim();
    if (['install', 'build', 'start'].includes(val)) phase = val;
  } else if (arg === '--debug' || arg === '--scanlog') {
    debug = true;
  } else if (arg === '--no-debug') {
    debug = false;
  }
}

const CONTRACT_CHECKS = [
  {
    file: 'contracts/openapi.yaml',
    required: [
      'openapi: 3.',
      '/api/embed',
      '/api/integration/manifest',
      '/api/integration/lex-forensica',
    ],
  },
  {
    file: 'contracts/schema.sql',
    required: [
      'CREATE TABLE IF NOT EXISTS users',
      'CREATE TABLE IF NOT EXISTS sessions',
      'CREATE TABLE IF NOT EXISTS shorthand_macros',
      'CREATE TABLE IF NOT EXISTS tool_embeddings',
      'CREATE TABLE IF NOT EXISTS audit_logs',
    ],
  },
  {
    file: 'proto/needle_discord_metacog.proto',
    required: ['syntax = "proto3";', 'service LiveVoiceService', 'service MetacogEngineService'],
  },
  {
    file: 'contracts/lex_forensica.llm.yaml',
    required: ['lex-forensica-axioms-v1', 'LF-01', 'LF-09', 'LF-10'],
  },
  {
    file: 'contracts/Modelfile.lex-forensica',
    required: ['FROM ', 'SYSTEM', 'LF-09'],
  },
];

const stateDir = path.join(projectRoot, '.termux-state');
const scanlogFile = path.join(stateDir, 'scanlog.log');
const MAX_SCANLOG_LINES = 500;

function runVacuum() {
  let removedTmp = 0;
  let trimmedLines = 0;

  if (!fs.existsSync(stateDir)) {
    return { removedTmp, trimmedLines };
  }

  for (const name of fs.readdirSync(stateDir)) {
    if (name.endsWith('.tmp') || name.endsWith('.bak')) {
      try {
        fs.unlinkSync(path.join(stateDir, name));
        removedTmp += 1;
      } catch {
        // Ignore transient lock/permission errors
      }
    }
  }

  if (fs.existsSync(scanlogFile)) {
    try {
      const content = fs.readFileSync(scanlogFile, 'utf8');
      const lines = content.split('\n').filter((line) => line.length > 0);
      if (lines.length > MAX_SCANLOG_LINES) {
        trimmedLines = lines.length - MAX_SCANLOG_LINES;
        const kept = lines.slice(-MAX_SCANLOG_LINES).join('\n') + '\n';
        fs.writeFileSync(scanlogFile, kept, { mode: 0o600 });
      }
    } catch {
      // Ignore non-fatal trim errors
    }
  }

  return { removedTmp, trimmedLines };
}

function appendScanlog(lines) {
  if (!debug || lines.length === 0) return;
  try {
    fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 });
    fs.appendFileSync(scanlogFile, lines.join('\n') + '\n', { mode: 0o600 });
  } catch {
    // Non-fatal in read-only containers
  }
}

const ts = new Date().toISOString();
const vacuum = runVacuum();
const failures = [];
const scanLines = [];

for (const check of CONTRACT_CHECKS) {
  const fullPath = path.join(projectRoot, check.file);
  if (!fs.existsSync(fullPath)) {
    failures.push(`${check.file}: missing`);
    scanLines.push(`${ts}\t${phase}\tFAIL\t${check.file}\tmissing`);
    continue;
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  const sha = crypto.createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 12);
  const missingTokens = check.required.filter((token) => !content.includes(token));
  if (missingTokens.length > 0) {
    failures.push(`${check.file}: missing [${missingTokens.join(', ')}]`);
    scanLines.push(`${ts}\t${phase}\tFAIL\t${check.file}\tsha=${sha}\tmissing=${missingTokens.length}`);
  } else {
    scanLines.push(`${ts}\t${phase}\tPASS\t${check.file}\tsha=${sha}`);
  }
}

scanLines.push(
  `${ts}\t${phase}\tVACUUM\tremoved_tmp=${vacuum.removedTmp}\ttrimmed_lines=${vacuum.trimmedLines}`,
);

appendScanlog(scanLines);

if (debug) {
  for (const line of scanLines) {
    console.log(`[scanlog] ${line}`);
  }
}

if (failures.length > 0) {
  console.error(
    `[contracts-inline:${phase}] FAIL (${failures.length}): ${failures.join(' | ')}`,
  );
  process.exit(1);
}

if (!debug) {
  console.log(
    `[contracts-inline:${phase}] OK (${CONTRACT_CHECKS.length}/${CONTRACT_CHECKS.length} contracts, vacuum tmp=${vacuum.removedTmp}, trimmed=${vacuum.trimmedLines})`,
  );
}
