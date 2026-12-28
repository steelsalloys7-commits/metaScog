import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface ScanlogEntry {
  timestamp: string;
  level: 'INFO' | 'VACUUM' | 'CONTRACT' | 'WARN';
  event: string;
  detail: string;
}

const MAX_IN_MEMORY_ENTRIES = 200;
const CONTRACT_FILES = [
  'contracts/openapi.yaml',
  'contracts/schema.sql',
  'proto/needle_discord_metacog.proto',
  'contracts/lex_forensica.llm.yaml',
  'contracts/Modelfile.lex-forensica',
] as const;

export class VacuumBackgroundLayer {
  private debugEnabled: boolean;
  private readonly projectRoot: string;
  private readonly pruneTokensFn: () => number;
  private readonly entries: ScanlogEntry[] = [];
  private passesCompleted = 0;
  private lastVacuumAt: string | null = null;
  private lastPrunedTokens = 0;
  private lastContractOk = true;
  private timer: NodeJS.Timeout | null = null;

  constructor(options: {
    projectRoot: string;
    initialDebug: boolean;
    pruneTokensFn: () => number;
  }) {
    this.projectRoot = options.projectRoot;
    this.debugEnabled = options.initialDebug;
    this.pruneTokensFn = options.pruneTokensFn;
  }

  private record(level: ScanlogEntry['level'], event: string, detail: string): void {
    const entry: ScanlogEntry = {
      timestamp: new Date().toISOString(),
      level,
      event,
      detail: detail.slice(0, 240),
    };
    this.entries.push(entry);
    if (this.entries.length > MAX_IN_MEMORY_ENTRIES) {
      this.entries.splice(0, this.entries.length - MAX_IN_MEMORY_ENTRIES);
    }
    if (this.debugEnabled) {
      console.log(`[scanlog:${level}] ${entry.event} — ${entry.detail}`);
    }
  }

  isDebugEnabled(): boolean {
    return this.debugEnabled;
  }

  setDebugMode(enabled: boolean): void {
    this.debugEnabled = enabled;
    this.record('INFO', 'scanlog_debug_toggled', `enabled=${enabled}`);
  }

  runVacuumPass(reason: string): {
    pruned_tokens: number;
    trimmed_entries: number;
    contracts_ok: boolean;
  } {
    const prunedTokens = this.pruneTokensFn();
    const beforeLen = this.entries.length;
    if (beforeLen > MAX_IN_MEMORY_ENTRIES) {
      this.entries.splice(0, beforeLen - MAX_IN_MEMORY_ENTRIES);
    }
    const trimmedEntries = Math.max(0, beforeLen - this.entries.length);

    let contractsOk = true;
    const fingerprints: string[] = [];
    for (const relPath of CONTRACT_FILES) {
      const fullPath = path.join(this.projectRoot, relPath);
      if (!fs.existsSync(fullPath)) {
        contractsOk = false;
        this.record('WARN', 'contract_missing', relPath);
        continue;
      }
      const data = fs.readFileSync(fullPath, 'utf8');
      const sha = crypto.createHash('sha256').update(data, 'utf8').digest('hex').slice(0, 8);
      fingerprints.push(`${path.basename(relPath)}=${sha}`);
    }

    this.passesCompleted += 1;
    this.lastVacuumAt = new Date().toISOString();
    this.lastPrunedTokens = prunedTokens;
    this.lastContractOk = contractsOk;

    this.record(
      'VACUUM',
      'vacuum_pass',
      `reason=${reason} pruned_tokens=${prunedTokens} contracts_ok=${contractsOk}`,
    );
    if (this.debugEnabled && fingerprints.length > 0) {
      this.record('CONTRACT', 'inline_fingerprints', fingerprints.join(' '));
    }

    return {
      pruned_tokens: prunedTokens,
      trimmed_entries: trimmedEntries,
      contracts_ok: contractsOk,
    };
  }

  startBackgroundLoop(intervalMs = 300_000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.runVacuumPass('scheduled');
    }, intervalMs);
    // Do not keep the process alive solely for background vacuum passes.
    this.timer.unref();
  }

  getSnapshot() {
    return {
      scanlog_debug: this.debugEnabled,
      passes_completed: this.passesCompleted,
      last_vacuum_at: this.lastVacuumAt,
      last_pruned_tokens: this.lastPrunedTokens,
      last_contract_ok: this.lastContractOk,
      entry_count: this.entries.length,
      entries: this.debugEnabled ? [...this.entries] : [],
    };
  }
}
