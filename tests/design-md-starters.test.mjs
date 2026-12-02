import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const helper = join(dirname(fileURLToPath(import.meta.url)), '..', 'design-md-starters.mjs');
const GOOD = Buffer.from('---\nname: "Café"\n---\n\n## Overview\n\nHello\r\n');
let requests = 0;
let server;
let base;

before(async () => {
  server = createServer((req, res) => {
    requests += 1;
    const path = req.url;
    if (path.includes('/atmospheric-glass/')) {
      res.writeHead(200).end(GOOD);
    } else if (path.includes('/paws-and-paths/')) {
      res.writeHead(404).end('nope');
    } else if (path.includes('/totality-festival/')) {
      res.writeHead(200).end(Buffer.alloc(512 * 1024 + 1, 97));
    } else if (path.includes('/airbnb/')) {
      res.writeHead(200).end(Buffer.from([0x23, 0xff, 0xfe, 0x00, 0x80]));
    } else if (path.includes('/airtable/')) {
      res.writeHead(200);
      res.write('start');
    } else {
      res.writeHead(500).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.closeAllConnections();
  server.close();
});

function run(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [helper, ...args], {
      env: { ...process.env, DESIGN_STEERING_STARTERS_BASE: base, ...env },
    });
    const out = [];
    let err = '';
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => (err += chunk));
    child.on('close', (code) => resolve({ code, out: Buffer.concat(out), err }));
  });
}

test('list prints the pinned catalog without any network request', async () => {
  const before = requests;
  const { code, out } = await run(['list'], { DESIGN_STEERING_STARTERS_BASE: 'http://127.0.0.1:9' });
  assert.equal(code, 0);
  assert.equal(requests, before);
  const list = JSON.parse(out.toString());
  const google = list.find((item) => item.id === 'google/atmospheric-glass');
  assert.equal(google.license, 'Apache-2.0');
  assert.match(google.sha, /^[0-9a-f]{40}$/);
  const volt = list.find((item) => item.id === 'voltagent/airbnb');
  assert.equal(volt.label, 'Inspired by Airbnb');
  assert.equal(volt.license, 'MIT');
  assert.equal(new Set(list.map((item) => item.id)).size, list.length);
});

test('get prints the starter bytes unchanged from the pinned commit', async () => {
  const { code, out } = await run(['get', 'google/atmospheric-glass']);
  assert.equal(code, 0);
  assert.deepEqual(out, GOOD);
});

test('get fails on a 404', async () => {
  const { code, out, err } = await run(['get', 'google/paws-and-paths']);
  assert.equal(code, 1);
  assert.equal(out.length, 0);
  assert.match(err, /404/);
});

test('get rejects a starter over 512 KB', async () => {
  const { code, out, err } = await run(['get', 'google/totality-festival']);
  assert.equal(code, 1);
  assert.equal(out.length, 0);
  assert.match(err, /512 KB/);
});

test('get rejects content that is not UTF-8 text', async () => {
  const { code, out, err } = await run(['get', 'voltagent/airbnb']);
  assert.equal(code, 1);
  assert.equal(out.length, 0);
  assert.match(err, /not a text file/);
});

test('get gives up when GitHub stalls', async () => {
  const { code, out, err } = await run(['get', 'voltagent/airtable'], {
    DESIGN_STEERING_STARTERS_TIMEOUT_MS: '300',
  });
  assert.equal(code, 1);
  assert.equal(out.length, 0);
  assert.match(err, /did not answer/);
});

test('get refuses an id that is not in the catalog without a request', async () => {
  const before = requests;
  const { code, err } = await run(['get', 'google/../../etc/passwd']);
  assert.equal(code, 1);
  assert.match(err, /Unknown starter/);
  assert.equal(requests, before);
});
