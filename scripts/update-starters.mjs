// Re-pins the starter catalog in design-md-starters.mjs to the latest commit of each source.
//
//   node scripts/update-starters.mjs
//
// Uses the GitHub tree API (set GITHUB_TOKEN to avoid the unauthenticated rate limit).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCES = {
  google: { repo: 'google-labs-code/design.md', dir: 'examples', license: 'Apache-2.0', inspired: false },
  voltagent: { repo: 'VoltAgent/awesome-design-md', dir: 'design-md', license: 'MIT', inspired: true },
};
const BEGIN = '// BEGIN GENERATED CATALOG';
const END = '// END GENERATED CATALOG';

async function github(path) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`https://api.github.com/${path}`, { headers });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`);
  return response.json();
}

const sources = {};
const catalog = [];
for (const [key, source] of Object.entries(SOURCES)) {
  const { sha } = await github(`repos/${source.repo}/commits/HEAD`);
  const { tree, truncated } = await github(`repos/${source.repo}/git/trees/${sha}?recursive=1`);
  if (truncated) throw new Error(`The tree for ${source.repo} was truncated`);
  const pattern = new RegExp(`^${source.dir}/([^/]+)/DESIGN\\.md$`);
  const slugs = tree
    .map((entry) => pattern.exec(entry.path)?.[1])
    .filter(Boolean)
    .sort();
  if (!slugs.length) throw new Error(`No DESIGN.md files found in ${source.repo}`);
  sources[key] = { ...source, sha };
  for (const slug of slugs) catalog.push([key, slug]);
}

const block = [
  BEGIN,
  `const SOURCES = ${JSON.stringify(sources, null, 2)};`,
  `const CATALOG = [\n${catalog.map((entry) => `  ${JSON.stringify(entry)},`).join('\n')}\n];`,
  END,
].join('\n');

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'design-md-starters.mjs');
const text = readFileSync(file, 'utf8');
const start = text.indexOf(BEGIN);
const end = text.indexOf(END);
if (start < 0 || end < 0) throw new Error('The catalog markers are missing from design-md-starters.mjs');
writeFileSync(file, text.slice(0, start) + block + text.slice(end + END.length));
console.log(`Pinned ${catalog.length} starters.`);
