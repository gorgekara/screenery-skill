import { test, after, before } from 'node:test';
import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = mkdtempSync(join(tmpdir(), 'screenery-test-'));
const cli = fileURLToPath(new URL('../bin/screenery.mjs', import.meta.url));
const template = {
  slug: 'accordion',
  kind: 'music',
  name: 'Fiatone',
  tone: 'dark',
  type: 'Shop',
  world: 'Folded paper',
};
const elements = ['components', 'animations', 'sections', 'backgrounds', 'graphics'].map((kind, i) => ({
  kind,
  slug: ['accordion', 'loop', 'pizza-party', 'dusk', 'orbit-svg'][i],
  name: 'A & B',
  group: 'Sample group',
  description: 'Try the live preview.',
  template: 'meridian',
  tech: 'CSS',
}));
const snippet =
  '<style>.sc { --ink: #232323; }</style><div><svg viewBox="0 0 1 1"><path fill="var(--ink)"/></svg></div>';
const resources = new Map([
  ['/assets/catalogue-slim.json', { templates: [template], kinds: [{ id: 'music', label: 'Music' }] }],
  ['/assets/elements/index.json', elements],
  ...elements.map((e) => ['/assets/elements/' + e.kind + '.json', { [e.slug]: snippet }]),
  ['/templates/accordion/index.html', '<main>Template</main><script src="../../shared/badge.js"></script>'],
  ['/templates/accordion/style.css', 'body{}'],
  ['/templates/accordion/script.js', 'console.log(1)'],
  ['/templates/accordion/assets/test.webp', 'art'],
]);
const requests = [];
const server = createServer((req, res) => {
  requests.push(req.url);
  const data = resources.get(req.url);
  if (!data) res.writeHead(404);
  res.end(typeof data === 'string' ? data : JSON.stringify(data));
});
let site;
before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  site = 'http://127.0.0.1:' + server.address().port;
  const root = site + '/templates/accordion/';
  resources.set('/registry.json', {
    templates: [
      {
        ...template,
        files: {
          html: { url: root + 'index.html' },
          css: { url: root + 'style.css' },
          js: { url: root + 'script.js' },
        },
        assets: [root + 'assets/test.webp'],
      },
    ],
  });
});
after(() => {
  server.close();
  rmSync(cwd, { recursive: true, force: true });
});
const run = (...args) =>
  promisify(execFile)(process.execPath, [cli, ...args], {
    cwd,
    env: { ...process.env, SCREENERY_URL: site + '/' },
  });
const read = (folder, file) => readFileSync(join(cwd, folder, file), 'utf8');

test('search and discovery use metadata without downloading code', async () => {
  requests.length = 0;
  assert.match((await run('categories')).stdout, /5 elements total/);
  assert.match((await run('search', 'accordion')).stdout, /2 matching items/);
  assert.match(
    (await run('search', '--kind=elements', 'live', '--limit=2')).stdout,
    /5 matching elements \(showing 2\)/,
  );
  assert.match((await run('search', '--kind', 'sections', 'sample')).stdout, /sections\/pizza-party\//);
  assert.match((await run('search', '--kind=music', '--tone=dark')).stdout, /Fiatone/);
  assert.ok(requests.every((path) => ['/assets/elements/index.json', '/assets/catalogue-slim.json'].includes(path)));
});

test('qualified and bare slugs select the right item', async () => {
  assert.match((await run('info', 'accordion')).stdout, /Fiatone/);
  assert.match((await run('info', 'accordion', '--kind=components')).stdout, /components\/accordion\//);
  assert.match((await run('info', 'PIZZA-PARTY')).stdout, /sections\/pizza-party\//);
  await assert.rejects(run('add', 'accordion', '--kind=sections'), /not found/);
  await assert.rejects(run('add', '..'), /valid slug/);
  await assert.rejects(run('info', 'loop', '--kind'), /Missing value/);
});

test('all five kinds export source, HTML and standalone graphics', async () => {
  for (const e of elements) {
    const args = ['add', e.slug, '--kind=' + e.kind];
    await run(...args);
    assert.equal(read(e.slug, 'snippet.html'), snippet);
    const page = read(e.slug, 'index.html');
    assert.ok(page.includes('<title>A &amp; B</title>') && page.includes(snippet));
    assert.equal((await run(...args, '--stdout')).stdout, snippet);
  }
  assert.equal(read('orbit-svg', 'orbit-svg.svg'), '<svg viewBox="0 0 1 1"><path fill="#232323"/></svg>');
});

test('stdout never writes, missing source and conflicts leave the destination alone', async () => {
  const before = readdirSync(cwd);
  assert.equal((await run('add', 'accordion', '--stdout')).stdout, snippet);
  await assert.rejects(run('add', 'loop', 'elsewhere', '--stdout'), /Unexpected argument/);
  resources.set('/assets/elements/animations.json', {});
  await assert.rejects(run('add', 'loop', 'missing'), /Missing source/);
  assert.deepEqual(readdirSync(cwd), before);
  mkdirSync(join(cwd, 'mine'));
  writeFileSync(join(cwd, 'mine', 'snippet.html'), 'my work');
  await assert.rejects(run('add', 'pizza-party', 'mine'), /already exists/);
  assert.deepEqual(readdirSync(join(cwd, 'mine')), ['snippet.html']);
  assert.equal(read('mine', 'snippet.html'), 'my work');
});

test('adding a full template still removes the badge and preserves nested assets', async () => {
  await run('add', 'accordion', 'shop');
  assert.equal(read('shop', 'index.html').trim(), '<main>Template</main>');
  assert.equal(read('shop', 'style.css'), 'body{}');
  assert.equal(read('shop', 'script.js'), 'console.log(1)');
  assert.equal(read('shop', 'assets/test.webp'), 'art');
});
