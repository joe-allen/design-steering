import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(repo, 'node_modules', '@google', 'design.md', 'dist', 'index.js');

// The same command line the app uses: `node <cli> lint DESIGN.md` run in the project folder.
export function lintDesign(content) {
  const dir = mkdtempSync(join(tmpdir(), 'design-lint-'));
  writeFileSync(join(dir, 'DESIGN.md'), content);
  const result = spawnSync(process.execPath, [cli, 'lint', 'DESIGN.md'], { cwd: dir, encoding: 'utf8' });
  assert.ok([0, 1].includes(result.status), `unexpected exit ${result.status}: ${result.stderr}`);
  rmSync(dir, { recursive: true, force: true });
  return JSON.parse(result.stdout);
}
