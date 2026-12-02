// Starter DESIGN.md files for new projects.
//
//   node design-md-starters.mjs list        JSON catalog, no network
//   node design-md-starters.mjs get <id>    the starter's bytes on stdout
//
// The app's web view cannot make web requests and Rust has no HTTP client, so the app runs this
// script. Every starter is fetched at a pinned commit; `npm run starters:update` re-pins them.
// DESIGN_STEERING_STARTERS_BASE and DESIGN_STEERING_STARTERS_TIMEOUT_MS exist for tests.
import { fileURLToPath } from 'node:url';

// BEGIN GENERATED CATALOG
const SOURCES = {
  google: {
    repo: 'google-labs-code/design.md',
    dir: 'examples',
    license: 'Apache-2.0',
    inspired: false,
    sha: 'db977b3c1d1f309269f43d5d17ae828d54bd6ae3',
  },
  voltagent: {
    repo: 'VoltAgent/awesome-design-md',
    dir: 'design-md',
    license: 'MIT',
    inspired: true,
    sha: 'fcc70284932276d085f01ef9f83edde90b1258cb',
  },
};
const CATALOG = [
  ['google', 'atmospheric-glass'],
  ['google', 'paws-and-paths'],
  ['google', 'totality-festival'],
  ['voltagent', '1win'],
  ['voltagent', 'airbnb'],
  ['voltagent', 'airtable'],
  ['voltagent', 'aljazeera'],
  ['voltagent', 'apple'],
  ['voltagent', 'binance'],
  ['voltagent', 'bmw'],
  ['voltagent', 'bmw-m'],
  ['voltagent', 'bugatti'],
  ['voltagent', 'cal'],
  ['voltagent', 'claude'],
  ['voltagent', 'clay'],
  ['voltagent', 'clickhouse'],
  ['voltagent', 'cohere'],
  ['voltagent', 'coinbase'],
  ['voltagent', 'composio'],
  ['voltagent', 'cursor'],
  ['voltagent', 'dell-1996'],
  ['voltagent', 'dji'],
  ['voltagent', 'elevenlabs'],
  ['voltagent', 'expo'],
  ['voltagent', 'ferrari'],
  ['voltagent', 'figma'],
  ['voltagent', 'framer'],
  ['voltagent', 'hashicorp'],
  ['voltagent', 'hp'],
  ['voltagent', 'ibm'],
  ['voltagent', 'intercom'],
  ['voltagent', 'jobright'],
  ['voltagent', 'kraken'],
  ['voltagent', 'lamborghini'],
  ['voltagent', 'linear.app'],
  ['voltagent', 'lovable'],
  ['voltagent', 'mastercard'],
  ['voltagent', 'mercury'],
  ['voltagent', 'meta'],
  ['voltagent', 'minimax'],
  ['voltagent', 'mintlify'],
  ['voltagent', 'miro'],
  ['voltagent', 'mistral.ai'],
  ['voltagent', 'mongodb'],
  ['voltagent', 'mydealz'],
  ['voltagent', 'nerdwallet'],
  ['voltagent', 'nike'],
  ['voltagent', 'nintendo-2001'],
  ['voltagent', 'notion'],
  ['voltagent', 'nvidia'],
  ['voltagent', 'ollama'],
  ['voltagent', 'opencode.ai'],
  ['voltagent', 'oracle'],
  ['voltagent', 'oura'],
  ['voltagent', 'pinterest'],
  ['voltagent', 'playstation'],
  ['voltagent', 'posthog'],
  ['voltagent', 'raycast'],
  ['voltagent', 'renault'],
  ['voltagent', 'replicate'],
  ['voltagent', 'resend'],
  ['voltagent', 'revolut'],
  ['voltagent', 'runwayml'],
  ['voltagent', 'sanity'],
  ['voltagent', 'sap'],
  ['voltagent', 'sentry'],
  ['voltagent', 'shopify'],
  ['voltagent', 'slack'],
  ['voltagent', 'spacex'],
  ['voltagent', 'spotify'],
  ['voltagent', 'starbucks'],
  ['voltagent', 'stripe'],
  ['voltagent', 'supabase'],
  ['voltagent', 'superhuman'],
  ['voltagent', 'tesla'],
  ['voltagent', 'theverge'],
  ['voltagent', 'together.ai'],
  ['voltagent', 'uber'],
  ['voltagent', 'vercel'],
  ['voltagent', 'vodafone'],
  ['voltagent', 'voltagent'],
  ['voltagent', 'warp'],
  ['voltagent', 'webflow'],
  ['voltagent', 'wired'],
  ['voltagent', 'wise'],
  ['voltagent', 'x.ai'],
  ['voltagent', 'zapier'],
];
// END GENERATED CATALOG

const MAX_BYTES = 512 * 1024;
const BASE = process.env.DESIGN_STEERING_STARTERS_BASE || 'https://raw.githubusercontent.com';
const TIMEOUT_MS = Number(process.env.DESIGN_STEERING_STARTERS_TIMEOUT_MS) || 15_000;

export function brandName(slug) {
  return slug
    .split(/[-\s]/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

export function listStarters() {
  return CATALOG.map(([source, slug]) => {
    const info = SOURCES[source];
    const name = brandName(slug);
    return {
      id: `${source}/${slug}`,
      name,
      label: info.inspired ? `Inspired by ${name}` : name,
      source: info.repo,
      license: info.license,
      sha: info.sha,
    };
  });
}

export async function getStarter(id) {
  const [source, slug] = String(id).split('/');
  if (!CATALOG.some(([s, name]) => s === source && name === slug)) throw new Error(`Unknown starter "${id}".`);
  const info = SOURCES[source];
  const url = `${BASE}/${info.repo}/${info.sha}/${info.dir}/${slug}/DESIGN.md`;

  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    if (error.name === 'TimeoutError')
      throw new Error(`GitHub did not answer within ${TIMEOUT_MS / 1000} seconds.`, { cause: error });
    throw new Error(`Could not reach GitHub: ${error.cause?.message || error.message}`, { cause: error });
  }
  if (response.status !== 200) throw new Error(`GitHub answered ${response.status} for this starter.`);
  const declared = Number(response.headers.get('content-length'));
  if (declared > MAX_BYTES) throw new Error('The starter is larger than 512 KB.');

  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > MAX_BYTES) throw new Error('The starter is larger than 512 KB.');
      chunks.push(chunk);
    }
  } catch (error) {
    if (error.name === 'TimeoutError')
      throw new Error(`GitHub did not answer within ${TIMEOUT_MS / 1000} seconds.`, { cause: error });
    throw error;
  }
  const bytes = Buffer.concat(chunks);
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('The starter is not a text file.');
  }
  return bytes;
}

async function main() {
  const [command, id] = process.argv.slice(2);
  if (command === 'list') {
    process.stdout.write(JSON.stringify(listStarters()));
  } else if (command === 'get' && id) {
    process.stdout.write(await getStarter(id));
  } else {
    throw new Error('Usage: design-md-starters.mjs list | get <id>');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  });
}
