#!/usr/bin/env node
// Step 2 end-to-end completeness, sanitized-config, and interconnectivity verifier.
// Usage: npm run verify:all  (or: node scripts/verify-completeness.mjs)

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(projectRoot, rel), 'utf8');
}

function checkDeploymentSanitization() {
  const stalePatterns = ['Cargo.toml', 'sqlx-data.json', 'SQLX_OFFLINE', 'rust:1.82', 'build.rs', 'leapcell.yaml'];
  const files = ['Dockerfile', 'docker-compose.yml', 'fly.toml', '.env.example', 'README_DEPLOYMENT_CS.md'];

  for (const rel of files) {
    const content = read(rel);
    for (const bad of stalePatterns) {
      assert.ok(!content.includes(bad), `${rel} still contains stale reference: ${bad}`);
    }
  }

  const dockerfile = read('Dockerfile');
  assert.ok(dockerfile.includes('dist/server/server.js'), 'Dockerfile must run dist/server/server.js');
  assert.ok(dockerfile.includes('USER node'), 'Dockerfile must run as non-root node user');

  const compose = read('docker-compose.yml');
  assert.ok(compose.includes('127.0.0.1:8080:8080'), 'docker-compose.yml should publish loopback port');
  assert.ok(compose.includes('/healthz'), 'docker-compose.yml must include /healthz healthcheck');

  const envExample = read('.env.example');
  const webhookMatch = envExample.match(/^DISCORD_WEBHOOK_URL=(.*)$/m);
  assert.ok(webhookMatch && webhookMatch[1].trim() === '', '.env.example key DISCORD_WEBHOOK_URL must be empty (sanitized)');
  for (const rel of ['.env.example', 'docker-compose.yml', 'src/services/discordBridge.ts']) {
    assert.ok(!read(rel).includes('DISCORD_BOT_TOKEN'), `Obsolete secret DISCORD_BOT_TOKEN found in ${rel}`);
  }
  assert.ok(envExample.includes('SCANLOG_DEBUG=0'), '.env.example must include SCANLOG_DEBUG=0');
  assert.ok(envExample.includes('HOST=127.0.0.1'), '.env.example must include HOST=127.0.0.1');

  const gitignore = read('.gitignore');
  for (const entry of ['.env', '.termux-state/', 'node_modules/', 'dist/']) {
    assert.ok(gitignore.includes(entry), `.gitignore missing ${entry}`);
  }
}

function checkNoUnfinishedStubs() {
  const stubPattern = /\b(TODO|FIXME|UNIMPLEMENTED|PLACEHOLDER)\b/;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|mjs)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        const hit = text.match(stubPattern);
        assert.ok(!hit, `Found unfinished marker "${hit?.[0]}" in ${path.relative(projectRoot, full)}`);
      }
    }
  };
  walk(path.join(projectRoot, 'src'));
  const serverText = read('server.ts');
  assert.ok(!stubPattern.test(serverText), 'Found unfinished marker in server.ts');
}

function checkEndpointAlignment() {
  const manifestSrc = read('src/services/integrationManifest.ts');
  const serverSrc = read('server.ts');
  const matches = [...manifestSrc.matchAll(/method:\s*'(GET|POST)',\s*path:\s*'([^']+)'/g)];
  assert.ok(matches.length >= 22, `Expected >=22 endpoints in manifest, found ${matches.length}`);

  for (const [, method, routePath] of matches) {
    const expressCall = `app.${method.toLowerCase()}('${routePath}'`;
    assert.ok(
      serverSrc.includes(expressCall),
      `Manifest endpoint missing in server.ts: ${method} ${routePath}`,
    );
  }
  return matches.length;
}

function checkShellScripts() {
  const scripts = [
    'scripts/lib/termux-consent.sh',
    'scripts/termux-bootstrap.sh',
    'scripts/termux-start.sh',
    'scripts/termux-agreements.sh',
  ];
  for (const s of scripts) {
    assert.ok(fs.existsSync(path.join(projectRoot, s)), `Missing script: ${s}`);
  }
  execFileSync('bash', ['-n', ...scripts], { cwd: projectRoot, stdio: 'pipe' });
  return scripts.length;
}

async function checkCompiledServerSmoke() {
  assert.ok(fs.existsSync(path.join(projectRoot, 'dist/client/index.html')), 'Missing dist/client/index.html — run npm run build first');
  assert.ok(fs.existsSync(path.join(projectRoot, 'dist/server/server.js')), 'Missing dist/server/server.js — run npm run build first');

  const port = 3097;
  const child = spawn(process.execPath, ['dist/server/server.js'], {
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(port),
      SCANLOG_DEBUG: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    let healthy = false;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/healthz`);
        if (res.ok) {
          const body = await res.json();
          assert.equal(body.status, 'OK');
          assert.equal(body.qssu_state, 'STATE_B');
          healthy = true;
          break;
        }
      } catch {
        // Wait for startup
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(healthy, 'Production server failed /healthz check');

    const manifest = await (await fetch(`http://127.0.0.1:${port}/api/integration/manifest`)).json();
    assert.equal(manifest.core_concepts.length, 5);
    assert.equal(manifest.endpoints.length, 22);

    const lex = await (await fetch(`http://127.0.0.1:${port}/api/integration/lex-forensica?format=json`)).json();
    assert.equal(lex.axioms.length, 10);

    const scanlog0 = await (await fetch(`http://127.0.0.1:${port}/api/debug/scanlog`)).json();
    assert.equal(scanlog0.scanlog_debug, false);
    assert.equal(scanlog0.last_contract_ok, true);

    const embed = await (
      await fetch(`http://127.0.0.1:${port}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'MetaEye-Void completeness verification' }),
      })
    ).json();
    assert.equal(embed.dimension, 3072);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => child.once('exit', r));
  }
}

(async () => {
  execFileSync(process.execPath, ['scripts/inline-scan-contracts.mjs', '--phase=build'], {
    cwd: projectRoot,
    stdio: 'inherit',
  });
  checkDeploymentSanitization();
  checkNoUnfinishedStubs();
  const endpointCount = checkEndpointAlignment();
  const scriptCount = checkShellScripts();
  await checkCompiledServerSmoke();

  console.log(
    JSON.stringify({
      completeness: 'PASS',
      sanitized_manifests: true,
      unfinished_stubs: 0,
      aligned_endpoints: endpointCount,
      shell_scripts_checked: scriptCount,
      production_smoke: 'OK',
    }),
  );
})().catch((err) => {
  console.error('COMPLETENESS_CHECK_FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
