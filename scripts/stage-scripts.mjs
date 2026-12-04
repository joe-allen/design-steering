// Prepares src-tauri/resources/scripts/ for bundling: the scripts plus a production-only
// node_modules holding `sharp` built for the target platform.
//
//   node scripts/stage-scripts.mjs [<os>-<cpu>]     e.g. darwin-arm64, darwin-x64, win32-x64
//
// Defaults to the host. Cross-staging works because npm picks sharp's native packages from the
// --os/--cpu flags instead of the machine running the install.
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGETS = ['darwin-arm64', 'darwin-x64', 'win32-x64'];
const SCRIPTS = [
  '_1-fetch-figma-comments.mjs',
  '_2-generate-design-critique.mjs',
  '_3-push-figma-comments.mjs',
  'design-md-starters.mjs',
];

export function verifyStage(stageDir, target) {
  const modules = join(stageDir, 'node_modules');
  const problems = [];
  for (const script of SCRIPTS) {
    const path = join(stageDir, script);
    if (!existsSync(path) || !lstatSync(path).isFile()) problems.push(`${script} is missing`);
  }
  const top = readdirSync(modules).filter((name) => !name.startsWith('.'));
  if (!top.includes('sharp')) problems.push('sharp is missing');
  if (!existsSync(join(modules, '@google', 'design.md', 'dist', 'index.js'))) {
    problems.push('@google/design.md is missing');
  }
  for (const name of top) {
    if (/openspec|fission-ai|tauri|svelte|vite/.test(name)) problems.push(`development package bundled: ${name}`);
  }

  const imgDir = join(modules, '@img');
  const native = existsSync(imgDir)
    ? readdirSync(imgDir).filter((name) => name.startsWith('sharp-') && name !== 'sharp-wasm32')
    : [];
  if (!native.includes(`sharp-${target}`)) problems.push(`@img/sharp-${target} is missing`);
  for (const name of native) {
    if (!name.endsWith(`-${target}`)) problems.push(`binaries for another platform: @img/${name}`);
  }
  return { problems, native };
}

function stage() {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
  const stageDir = join(repo, 'src-tauri', 'resources', 'scripts');
  const target = process.argv[2] ?? `${process.platform}-${process.arch}`;
  if (!TARGETS.includes(target)) {
    console.error(`Unsupported target "${target}". Use one of: ${TARGETS.join(', ')}`);
    process.exit(1);
  }
  const [os, cpu] = target.split('-');

  // Keeps .gitkeep so the resource folder always exists for `tauri dev`.
  mkdirSync(stageDir, { recursive: true });
  for (const entry of readdirSync(stageDir)) {
    if (entry !== '.gitkeep') rmSync(join(stageDir, entry), { recursive: true, force: true });
  }

  for (const script of SCRIPTS) copyFileSync(join(repo, script), join(stageDir, script));

  const rootPackage = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  writeFileSync(
    join(stageDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'design-steering-scripts',
        private: true,
        type: 'module',
        dependencies: {
          sharp: rootPackage.dependencies.sharp,
          '@google/design.md': rootPackage.dependencies['@google/design.md'],
        },
      },
      null,
      2,
    )}\n`,
  );

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(
    npm,
    ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', `--os=${os}`, `--cpu=${cpu}`],
    {
      cwd: stageDir,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    },
  );

  // The scripts never run bin shims, and symlinks are awkward to bundle.
  rmSync(join(stageDir, 'node_modules', '.bin'), { recursive: true, force: true });

  const { problems, native } = verifyStage(stageDir, target);
  if (problems.length) {
    console.error(`Staged scripts for ${target} are wrong:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Staged scripts for ${target}: ${native.map((name) => `@img/${name}`).join(', ')}`);
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  stage();
