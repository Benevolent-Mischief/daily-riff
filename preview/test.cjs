'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { after, test } = require('node:test');
const { build } = require('./build.cjs');

const ASSETS = ['index.html', 'deck.js', 'made-by.svg', 'manifest.webmanifest'];
const PRODUCTION_KEY = 'the-daily-riff.snapshot.v1';
const PREVIEW_KEY = 'the-daily-riff.preview.snapshot.v1';
const temporary = [];

after(() => {
  for (const directory of temporary) fs.rmSync(directory, { recursive: true, force: true });
});

function tempDir() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-riff-preview-'));
  temporary.push(directory);
  return directory;
}

function makeRoots(directory) {
  const docs = path.join(__dirname, '..', 'docs');
  const roots = [path.join(directory, 'main'), path.join(directory, 'develop')];
  for (const [index, root] of roots.entries()) {
    const marker = index === 0 ? 'trusted-main-fixture' : 'trusted-develop-fixture';
    fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
    for (const name of ASSETS) {
      let contents = fs.readFileSync(path.join(docs, name), 'utf8');
      if (name === 'manifest.webmanifest') {
        const manifest = JSON.parse(contents);
        manifest.fixture_marker = marker;
        contents = JSON.stringify(manifest, null, 2) + '\n';
      } else if (name === 'deck.js') {
        contents += `\n// ${marker}\n`;
      } else if (name === 'index.html') {
        assert.match(contents, /<\/body\s*>/i);
        contents = contents.replace(/<\/body\s*>/i, `<template id="fixture-asset-links"><a href="./deck.js">deck</a><a href="./made-by.svg">image</a><a href="./manifest.webmanifest">manifest</a></template>\n<!-- ${marker} -->\n</body>`);
      } else {
        contents += `\n<!-- ${marker} -->\n`;
      }
      fs.writeFileSync(path.join(root, 'docs', name), contents);
    }
  }
  return roots;
}

function listFiles(directory) {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(file).map((child) => `${entry.name}/${child}`));
    else found.push(entry.name);
  }
  return found.sort();
}

test('assembles only the four app assets and simulates both Pages paths', async (t) => {
  const directory = tempDir();
  const [main, develop] = makeRoots(directory);
  const output = path.join(directory, 'site');
  fs.mkdirSync(output);
  build(main, develop, output);

  assert.deepEqual(listFiles(output), [...ASSETS, ...ASSETS.map((name) => `preview/${name}`)].sort());
  for (const name of ASSETS) {
    assert.deepEqual(fs.readFileSync(path.join(output, name)), fs.readFileSync(path.join(main, 'docs', name)));
    if (name !== 'deck.js' && name !== 'manifest.webmanifest') {
      assert.deepEqual(fs.readFileSync(path.join(output, 'preview', name)), fs.readFileSync(path.join(develop, 'docs', name)));
    }
  }
  for (const name of ASSETS) {
    assert.ok(fs.readFileSync(path.join(output, name), 'utf8').includes('trusted-main-fixture'));
    assert.ok(fs.readFileSync(path.join(output, 'preview', name), 'utf8').includes('trusted-develop-fixture'));
  }
  const productionDeck = fs.readFileSync(path.join(output, 'deck.js'), 'utf8');
  const previewDeck = fs.readFileSync(path.join(output, 'preview', 'deck.js'), 'utf8');
  assert.equal((productionDeck.match(new RegExp(PRODUCTION_KEY, 'g')) || []).length, 1);
  assert.equal(previewDeck.includes(`var key = '${PREVIEW_KEY}';`), true);
  assert.equal(previewDeck.includes(`var key = '${PRODUCTION_KEY}';`), false);
  assert.equal(previewDeck, fs.readFileSync(path.join(develop, 'docs', 'deck.js'), 'utf8')
    .replace(`var key = '${PRODUCTION_KEY}';`, `var key = '${PREVIEW_KEY}';`));
  const productionManifest = JSON.parse(fs.readFileSync(path.join(output, 'manifest.webmanifest'), 'utf8'));
  const previewManifest = JSON.parse(fs.readFileSync(path.join(output, 'preview', 'manifest.webmanifest'), 'utf8'));
  assert.deepEqual(productionManifest, JSON.parse(fs.readFileSync(path.join(main, 'docs', 'manifest.webmanifest'), 'utf8')));
  assert.equal(previewManifest.id, '/daily-riff/preview/');
  assert.equal(previewManifest.start_url, './');
  assert.equal(previewManifest.scope, './');
  const identity = (manifest, manifestUrl, documentUrl) => {
    let start;
    try {
      start = new URL(manifest.start_url || documentUrl, manifestUrl);
      if (start.origin !== new URL(documentUrl).origin) start = new URL(documentUrl);
    } catch {
      start = new URL(documentUrl);
    }
    let id = start;
    if (typeof manifest.id === 'string') {
      try {
        const candidate = new URL(manifest.id, `${start.origin}/`);
        if (candidate.origin === start.origin) id = candidate;
      } catch {}
    }
    id.hash = '';
    return id.href;
  };
  const productionIdentity = identity(productionManifest, 'https://example.test/daily-riff/manifest.webmanifest', 'https://example.test/daily-riff/');
  const previewIdentity = identity(previewManifest, 'https://example.test/daily-riff/preview/manifest.webmanifest', 'https://example.test/daily-riff/preview/');
  assert.equal(previewIdentity, 'https://example.test/daily-riff/preview/');
  assert.notEqual(previewIdentity, productionIdentity);

  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/daily-riff' || pathname === '/daily-riff/preview') {
      response.writeHead(301, { location: `${pathname}/` }).end();
      return;
    }
    const relative = pathname.startsWith('/daily-riff/') ? pathname.slice('/daily-riff/'.length) : null;
    if (relative === null) {
      response.writeHead(404).end();
      return;
    }
    const target = path.join(output, relative);
    const file = pathname.endsWith('/') ? path.join(target, 'index.html') : target;
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200).end(fs.readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const base = `http://127.0.0.1:${server.address().port}`;
  const production = await fetch(`${base}/daily-riff/`);
  assert.equal(production.status, 200);
  const productionDeckResponse = await fetch(new URL('./deck.js', production.url));
  assert.equal((await productionDeckResponse.text()).includes(`var key = '${PRODUCTION_KEY}';`), true);
  const noSlash = await fetch(`${base}/daily-riff/preview`, { redirect: 'manual' });
  assert.equal(noSlash.status, 301);
  assert.equal(noSlash.headers.get('location'), '/daily-riff/preview/');
  const preview = await fetch(`${base}/daily-riff/preview`);
  assert.equal(preview.status, 200);
  assert.equal(new URL(preview.url).pathname, '/daily-riff/preview/');
  const previewDeckResponse = await fetch(new URL('./deck.js', preview.url));
  assert.equal((await previewDeckResponse.text()).includes(`var key = '${PREVIEW_KEY}';`), true);

  for (const [page, prefix] of [[production, ''], [preview, 'preview/']]) {
    const html = await page.text();
    const links = [...html.matchAll(/(?:href|src)\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
    const seen = new Set();
    for (const link of links) {
      const url = new URL(link, page.url);
      const name = url.pathname.split('/').pop();
      if (!ASSETS.includes(name) || name === 'index.html') continue;
      assert.equal(url.origin, new URL(page.url).origin);
      assert.equal(url.pathname, `/daily-riff/${prefix}${name}`);
      const response = await fetch(url);
      assert.equal(response.status, 200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), fs.readFileSync(path.join(output, prefix, name)));
      seen.add(name);
    }
    assert.deepEqual([...seen].sort(), ['deck.js', 'made-by.svg', 'manifest.webmanifest'].sort());
  }
});

test('assembled trusted fixtures isolate storage, recovery, and reset in both directions', () => {
  const directory = tempDir();
  const [main, develop] = makeRoots(directory);
  const output = path.join(directory, 'site');
  build(main, develop, output);
  const trustedDeck = fs.readFileSync(path.join(output, 'deck.js'), 'utf8');
  const previewSource = fs.readFileSync(path.join(output, 'preview', 'deck.js'), 'utf8');
  assert.ok(trustedDeck.includes('trusted-main-fixture'));
  assert.ok(previewSource.includes('trusted-develop-fixture'));
  const load = (source, storage, warnings) => {
    const sandbox = {};
    vm.runInNewContext(source, sandbox, { timeout: 1000 });
    return sandbox.DailyRiffDeck.create({ storage, random: () => 0, warn: (warning) => warnings.push(warning) });
  };
  const values = new Map([
    [PRODUCTION_KEY, '{bad production data'],
    [PREVIEW_KEY, JSON.stringify({ version: 1, cycle: 0, history: [], pending: null })]
  ]);
  const storage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value)
  };
  const warnings = [];
  const previewBeforeProductionLoad = values.get(PREVIEW_KEY);
  const production = load(trustedDeck, storage, warnings);
  assert.equal(values.get(PREVIEW_KEY), previewBeforeProductionLoad);
  const preview = load(previewSource, storage, warnings);
  assert.equal(values.get(PRODUCTION_KEY), '{bad production data');
  assert.equal(preview.snapshot().history.length, 0);
  assert.ok(warnings.length > 0);
  const productionRecovery = values.get(PRODUCTION_KEY);
  preview.draw();
  assert.equal(values.get(PRODUCTION_KEY), productionRecovery);
  const previewBeforeProductionReset = values.get(PREVIEW_KEY);
  production.reset();
  assert.equal(values.get(PREVIEW_KEY), previewBeforeProductionReset);

  values.set(PREVIEW_KEY, '{bad preview data');
  values.set(PRODUCTION_KEY, JSON.stringify({ version: 1, cycle: 0, history: [], pending: null }));
  const productionAgain = load(trustedDeck, storage, []);
  const productionBeforePreviewLoad = values.get(PRODUCTION_KEY);
  const previewWarnings = [];
  const previewAgain = load(previewSource, storage, previewWarnings);
  assert.ok(previewWarnings.length > 0);
  assert.equal(values.get(PRODUCTION_KEY), productionBeforePreviewLoad);
  assert.equal(values.get(PREVIEW_KEY), '{bad preview data');
  const productionBeforePreviewReset = values.get(PRODUCTION_KEY);
  previewAgain.reset();
  assert.equal(values.get(PRODUCTION_KEY), productionBeforePreviewReset);
  const previewRecovery = values.get(PREVIEW_KEY);
  productionAgain.draw();
  assert.equal(values.get(PREVIEW_KEY), previewRecovery);
});

test('rejects symlinked app assets and non-empty output', () => {
  const directory = tempDir();
  const [main, develop] = makeRoots(directory);
  const output = path.join(directory, 'site');
  fs.mkdirSync(output);
  fs.writeFileSync(path.join(output, 'unexpected'), 'no');
  assert.throws(() => build(main, develop, output), /Output directory must be empty/);
  fs.unlinkSync(path.join(output, 'unexpected'));
  const asset = path.join(develop, 'docs', 'made-by.svg');
  const replacement = `${asset}.link`;
  fs.renameSync(asset, replacement);
  fs.symlinkSync(replacement, asset);
  assert.throws(() => build(main, develop, output), /regular file/);
});
