#!/usr/bin/env node
// PostToolUse hook: po vsakem urejanju datoteke .ts/.tsx/.js/.jsx zažene ESLint
// samo na tej datoteki. Če ESLint najde napake, vrne izhodno kodo 2,
// zato Claude Code izpis napak pokaže agentu, ki jih nato popravi.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const filePath = input.tool_input?.file_path;
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

// samo izvorna koda JavaScript/TypeScript
if (!filePath || !/\.(ts|tsx|js|jsx|mjs)$/.test(filePath)) process.exit(0);

const absolute = path.resolve(projectDir, filePath);
const relative = path.relative(projectDir, absolute);

// ESLint teče v paketu, kjer je datoteka (backend/, frontend/ ali mcp-server/), ker ima vsak svojo konfiguracijo
const pkg = relative.split(path.sep)[0];
if (!['backend', 'frontend', 'mcp-server'].includes(pkg)) process.exit(0);
const pkgDir = path.join(projectDir, pkg);

try {
  execFileSync('npx', ['eslint', '--no-warn-ignored', absolute], {
    cwd: pkgDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
} catch (error) {
  // izhodna koda 1 = ESLint je našel napake
  const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
  console.error(`ESLint je v ${relative} našel napake. Popravi jih:\n${output}`);
  process.exit(2);
}