'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { after, test } = require('node:test');
const { build } = require('./build.cjs');

const LEGACY_SHA = '8118fcab3f9ae5e8c284c0fd89d0bfa64bb5f79a';
const INTEGRATED_SHA = 'd0fadbdecf79f9da7ad1274449ef079f58cdd866';
const LEGACY_FILES = ['index.html', 'deck.js', 'made-by.svg', 'manifest.webmanifest'];
const INTEGRATED_FILES = [
  ...LEGACY_FILES,
  'decks.js',
  'manage-decks.js',
  'challenge.js',
  'challenge-ui.js',
  'offline.js',
  'service-worker.js'
];
const CANDIDATE_FILES = [...new Set([...LEGACY_FILES, ...INTEGRATED_FILES])];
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

function gitFile(revision, name) {
  return execFileSync('git', ['show', `${revision}:docs/${name}`], {
    cwd: path.join(__dirname, '..'),
    maxBuffer: 1024 * 1024
  });
}

function sourceRoot(directory, revision, profile) {
  const root = path.join(directory, `${profile}-${revision.slice(0, 7)}`);
  const docs = path.join(root, 'docs');
  fs.mkdirSync(docs, { recursive: true });
  for (const name of CANDIDATE_FILES) {
    const result = spawnSync('git', ['cat-file', '-e', `${revision}:docs/${name}`], {
      cwd: path.join(__dirname, '..')
    });
    if (result.status === 0) fs.writeFileSync(path.join(docs, name), gitFile(revision, name));
  }
  fs.writeFileSync(path.join(docs, 'checks.html'), 'non-app document must not be published');
  return root;
}

function listFiles(directory, prefix = '') {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...listFiles(file, relative));
    else found.push(relative);
  }
  return found.sort();
}

function buildPair(mainRevision, previewRevision) {
  const directory = tempDir();
  const main = sourceRoot(directory, mainRevision, 'main');
  const develop = sourceRoot(directory, previewRevision, 'preview');
  const output = path.join(directory, 'site');
  fs.mkdirSync(output);
  build(main, develop, output);
  return { directory, main, develop, output };
}

function expectedFiles(mainRevision, previewRevision) {
  const mainFiles = mainRevision === LEGACY_SHA ? LEGACY_FILES : INTEGRATED_FILES;
  const previewFiles = previewRevision === LEGACY_SHA ? LEGACY_FILES : INTEGRATED_FILES;
  return [
    ...mainFiles,
    ...previewFiles.map((name) => `preview/${name}`)
  ].sort();
}

function checkPackagedFiles(result, mainRevision, previewRevision) {
  assert.deepEqual(listFiles(result.output), expectedFiles(mainRevision, previewRevision));
  for (const [revision, destination, preview] of [
    [mainRevision, result.output, false],
    [previewRevision, path.join(result.output, 'preview'), true]
  ]) {
    const names = revision === LEGACY_SHA ? LEGACY_FILES : INTEGRATED_FILES;
    for (const name of names) {
      const original = gitFile(revision, name);
      const actual = fs.readFileSync(path.join(destination, name));
      if (preview && name === 'deck.js') {
        assert.deepEqual(actual, Buffer.from(original.toString('utf8')
          .replace("var key = 'the-daily-riff.snapshot.v1';", "var key = 'the-daily-riff.preview.snapshot.v1';")));
      } else if (preview && name === 'manifest.webmanifest') {
        const manifest = JSON.parse(actual.toString('utf8'));
        const sourceManifest = JSON.parse(original.toString('utf8'));
        sourceManifest.id = '/daily-riff/preview/';
        sourceManifest.start_url = './';
        sourceManifest.scope = './';
        assert.deepEqual(manifest, sourceManifest);
      } else {
        assert.deepEqual(actual, original, `${preview ? 'preview/' : ''}${name} stays revision-specific`);
      }
    }
  }
  assert.equal(fs.existsSync(path.join(result.output, 'checks.html')), false);
  assert.equal(fs.existsSync(path.join(result.output, 'preview', 'checks.html')), false);
}

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const reads = [];
  const writes = [];
  return {
    values,
    reads,
    writes,
    getItem(key) {
      reads.push(key);
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      writes.push(key);
      values.set(key, String(value));
    }
  };
}

function loadScope(directory, store, warnings = []) {
  const context = {};
  const read = (name) => fs.readFileSync(path.join(directory, name), 'utf8');
  vm.runInNewContext(read('deck.js'), context, { timeout: 1000 });
  if (fs.existsSync(path.join(directory, 'decks.js'))) {
    vm.runInNewContext(read('decks.js'), context, { timeout: 1000 });
    vm.runInNewContext(read('challenge.js'), context, { timeout: 1000 });
    const deck = context.DailyRiffDecks.create({
      storage: store,
      random: () => 0,
      warn: (warning) => warnings.push(warning)
    });
    const challenge = context.DailyRiffChallenge.create({
      storage: store,
      deckKey: context.DailyRiffDeck.key,
      warn: (warning) => warnings.push(warning)
    });
    return {
      key: context.DailyRiffDeck.key,
      deckKey: context.DailyRiffDecks.key,
      deck,
      challenge
    };
  }
  return {
    key: context.DailyRiffDeck.key,
    deckKey: context.DailyRiffDeck.key,
    deck: context.DailyRiffDeck.create({
      storage: store,
      random: () => 0,
      warn: (warning) => warnings.push(warning)
    }),
    challenge: null
  };
}

async function serve(output, callback) {
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/daily-riff' || pathname === '/daily-riff/preview') {
      response.writeHead(301, { location: `${pathname}/` }).end();
      return;
    }
    if (!pathname.startsWith('/daily-riff/')) {
      response.writeHead(404).end();
      return;
    }
    const relative = pathname.slice('/daily-riff/'.length);
    const target = path.resolve(output, relative || '.');
    if (target !== output && !target.startsWith(`${output}${path.sep}`)) {
      response.writeHead(404).end();
      return;
    }
    const file = pathname.endsWith('/') ? path.join(target, 'index.html') : target;
    let stat;
    try {
      stat = fs.lstatSync(file);
    } catch (error) {
      response.writeHead(404).end();
      return;
    }
    if (!stat.isFile() || stat.isSymbolicLink()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200).end(fs.readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await callback(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('assembles the actual legacy main and integrated develop revisions', () => {
  const result = buildPair(LEGACY_SHA, INTEGRATED_SHA);
  checkPackagedFiles(result, LEGACY_SHA, INTEGRATED_SHA);
  assert.equal(fs.readFileSync(path.join(result.output, 'deck.js'), 'utf8').includes(PRODUCTION_KEY), true);
  assert.equal(fs.readFileSync(path.join(result.output, 'preview', 'deck.js'), 'utf8').includes(PREVIEW_KEY), true);
  const previewManifest = JSON.parse(fs.readFileSync(path.join(result.output, 'preview', 'manifest.webmanifest'), 'utf8'));
  assert.equal(previewManifest.id, '/daily-riff/preview/');
  assert.equal(previewManifest.start_url, './');
  assert.equal(previewManifest.scope, './');
});

test('selects allowlists independently for the reverse mismatch and two integrated trees', () => {
  checkPackagedFiles(buildPair(INTEGRATED_SHA, LEGACY_SHA), INTEGRATED_SHA, LEGACY_SHA);
  checkPackagedFiles(buildPair(INTEGRATED_SHA, INTEGRATED_SHA), INTEGRATED_SHA, INTEGRATED_SHA);
});

test('accepts supported quoted and unquoted dependency attributes in either input', () => {
  for (const revision of [LEGACY_SHA, INTEGRATED_SHA]) {
    for (const side of ['main', 'preview']) {
      const directory = tempDir();
      const main = sourceRoot(directory, revision, 'main');
      const preview = sourceRoot(directory, revision, 'preview');
      const index = path.join(side === 'main' ? main : preview, 'docs', 'index.html');
      const html = fs.readFileSync(index, 'utf8')
        .replace("href='manifest.webmanifest'", 'HREF = manifest.webmanifest')
        .replace("src='made-by.svg'", 'src="made-by.svg"')
        .replace("src='deck.js'", 'SRC=./deck.js');
      fs.writeFileSync(index, html);
      const output = path.join(directory, 'site');
      build(main, preview, output);
      assert.equal(fs.readFileSync(path.join(output, side === 'main' ? '' : 'preview', 'index.html'), 'utf8'), html);
    }
  }
});

test('rejects base elements and unsafe or unsupported dependency markup before writing either input', () => {
  const cases = [
    ["<base href='/daily-riff/'>", /Base elements/],
    ['<BASE target=_self>', /Base elements/],
    ['<script src=../deck.js></script>', /must stay relative/],
    ['<script src=/daily-riff/deck.js></script>', /must stay relative/],
    ['<script src=https://cdn.invalid/deck.js></script>', /External app dependencies/],
    ['<script src=unexpected.js></script>', /Unsupported or incomplete index.html dependencies/],
    ['<img srcset=unexpected.js>', /Unsupported srcset/],
    ['<iframe srcdoc="<script src=../deck.js></script>"></iframe>', /Unsupported srcdoc/],
    ['<link href=../manifest.webmanifest>', /must stay relative/],
    ['<img src=unexpected.svg>', /Unsupported or incomplete index.html dependencies/],
    ['<script src=&#46;&#46;/deck.js></script>', /Unsupported app dependency/],
    ['<script src=%2e%2e/deck.js></script>', /Unsupported app dependency/],
    ['<script src=..\\deck.js></script>', /Unsupported app dependency/],
    ['<script src></script>', /Unsupported app dependency/],
    ['<script src=deck.js />', /Unsupported script markup/],
    ["<script data-src='ignored'>fetch('unexpected.js')</script>", /Unexpected fetch dependencies/],
    ["<script src='deck.js' src=../deck.js></script>", /Duplicate attribute/],
    ['<script src="deck.js"src=../deck.js></script>', /Unsupported markup/],
    ["<script src='unterminated", /Unsupported markup/]
  ];
  for (const revision of [LEGACY_SHA, INTEGRATED_SHA]) {
    for (const side of ['main', 'preview']) {
      const directory = tempDir();
      const main = sourceRoot(directory, revision, 'main');
      const preview = sourceRoot(directory, revision, 'preview');
      const index = path.join(side === 'main' ? main : preview, 'docs', 'index.html');
      const original = fs.readFileSync(index, 'utf8');
      const output = path.join(directory, 'site');
      fs.mkdirSync(output);
      for (const [markup, error] of cases) {
        fs.writeFileSync(index, `${original}\n${markup}`);
        assert.throws(() => build(main, preview, output), error, `${side}: ${markup}`);
        assert.deepEqual(fs.readdirSync(output), [], `${side}: ${markup} must not publish files`);
      }
    }
  }
});

test('rejects inline SVG and namespaced dependency attributes before writing either input', () => {
  const cases = [
    ["<svg><script xlink:href='../deck.js'></script></svg>", /Inline SVG/],
    ['<SVG><use xlink:href=unexpected.svg#icon></use></SVG>', /Inline SVG/],
    ["<script xlink:href='../deck.js'></script>", /Unsupported namespaced attribute/],
    ['<script XLINK:HREF=../deck.js></script>', /Unsupported namespaced attribute/],
    ['<img other:src=unexpected.svg>', /Unsupported namespaced attribute/]
  ];
  for (const revision of [LEGACY_SHA, INTEGRATED_SHA]) {
    for (const side of ['main', 'preview']) {
      const directory = tempDir();
      const main = sourceRoot(directory, revision, 'main');
      const preview = sourceRoot(directory, revision, 'preview');
      const index = path.join(side === 'main' ? main : preview, 'docs', 'index.html');
      const original = fs.readFileSync(index, 'utf8');
      const output = path.join(directory, 'site');
      fs.mkdirSync(output);
      for (const [markup, error] of cases) {
        fs.writeFileSync(index, `${original}\n${markup}`);
        assert.throws(() => build(main, preview, output), error, `${side}: ${markup}`);
        assert.deepEqual(fs.readdirSync(output), [], `${side}: ${markup} must not publish files`);
      }
    }
  }
});

test('serves every packaged path from its own app root and redirects the preview path', async () => {
  const result = buildPair(LEGACY_SHA, INTEGRATED_SHA);
  checkPackagedFiles(result, LEGACY_SHA, INTEGRATED_SHA);
  await serve(result.output, async (base) => {
    const production = await fetch(`${base}/daily-riff/`);
    assert.equal(production.status, 200);
    const noSlash = await fetch(`${base}/daily-riff/preview`, { redirect: 'manual' });
    assert.equal(noSlash.status, 301);
    assert.equal(noSlash.headers.get('location'), '/daily-riff/preview/');
    const preview = await fetch(`${base}/daily-riff/preview`);
    assert.equal(preview.status, 200);
    assert.equal(new URL(preview.url).pathname, '/daily-riff/preview/');
    for (const [page, prefix, names] of [
      [production, '', LEGACY_FILES],
      [preview, 'preview/', INTEGRATED_FILES]
    ]) {
      const html = await page.text();
      const references = [...html.matchAll(/<(?:script|img|link)\b[^>]*>/gi)]
        .flatMap((tag) => [...tag[0].matchAll(/\b(?:src|href)\s*=\s*(['"])(.*?)\1/gi)].map((match) => match[2]))
        .filter((value) => !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value));
      for (const reference of references) {
        const url = new URL(reference, page.url);
        const response = await fetch(url);
        assert.equal(response.status, 200, reference);
        assert.equal(url.pathname.startsWith(`/daily-riff/${prefix}`), true);
        assert.ok(names.includes(url.pathname.split('/').pop()));
        assert.deepEqual(Buffer.from(await response.arrayBuffer()),
          fs.readFileSync(path.join(result.output, prefix, url.pathname.split('/').pop())));
      }
    }
  });
});

test('assembled app revisions isolate legacy and managed decks, backups, and tracker state', () => {
  for (const [mainRevision, previewRevision] of [
    [LEGACY_SHA, INTEGRATED_SHA],
    [INTEGRATED_SHA, LEGACY_SHA],
    [INTEGRATED_SHA, INTEGRATED_SHA]
  ]) {
    const result = buildPair(mainRevision, previewRevision);
    const mainDir = result.output;
    const previewDir = path.join(result.output, 'preview');
    const store = storage({
      [PRODUCTION_KEY]: JSON.stringify({ version: 1, cycle: 0, history: [], pending: null })
    });
    const mainWarnings = [];
    const previewWarnings = [];
    const main = loadScope(mainDir, store, mainWarnings);
    const preview = loadScope(previewDir, store, previewWarnings);
    const mainBase = main.key;
    const previewBase = preview.key;
    assert.equal(mainBase, PRODUCTION_KEY);
    assert.equal(previewBase, PREVIEW_KEY);
    assert.notEqual(main.deckKey, preview.deckKey);

    const mainDraw = main.deck.draw();
    assert.ok(mainDraw);
    assert.equal(main.deck.dismiss(), true);
    assert.ok(main.deck.replay());
    assert.equal(main.deck.dismiss(), true);
    let mainData = store.values.get(main.deckKey);
    assert.ok(mainData);
    if (main.challenge) {
      assert.equal(main.challenge.personalise('Production only', 'Test', true), true);
      assert.equal(main.challenge.mark('2027-01-02', true), true);
    }
    const mainTrackerSettings = main.challenge && store.values.get(`${mainBase}.challenge.v1.settings`);
    const mainTrackerDate = main.challenge && store.values.get(`${mainBase}.challenge.v1.date.2027-01-02`);

    const readsBeforePreview = store.reads.length;
    const writesBeforePreview = store.writes.length;
    const previewDraw = preview.deck.draw();
    assert.ok(previewDraw);
    assert.equal(preview.deck.dismiss(), true);
    assert.ok(preview.deck.replay());
    assert.equal(preview.deck.dismiss(), true);
    assert.equal(store.values.get(main.deckKey), mainData);
    const previewData = store.values.get(preview.deckKey);
    assert.ok(previewData);
    preview.deck.reset();
    assert.notEqual(store.values.get(preview.deckKey), previewData);
    assert.equal(store.values.get(main.deckKey), mainData);
    const previewAfterReset = store.values.get(preview.deckKey);

    if (preview.challenge) {
      assert.equal(preview.challenge.personalise('Preview only', 'Test', true), true);
      assert.equal(preview.challenge.mark('2027-01-01', true), true);
      assert.ok(store.values.has(`${previewBase}.challenge.v1.settings`));
      assert.equal(store.values.get(`${previewBase}.challenge.v1.date.2027-01-01`), '1');
      const backup = preview.deck.exportJSON();
      assert.equal(backup.includes('Preview only'), false);
      assert.deepEqual(JSON.parse(backup), JSON.parse(store.values.get(preview.deckKey)));
      assert.equal(preview.deck.importJSON(backup), true);
      assert.equal(store.values.get(main.deckKey), mainData);
      if (main.challenge) {
        assert.equal(store.values.get(`${mainBase}.challenge.v1.settings`), mainTrackerSettings);
        assert.equal(store.values.get(`${mainBase}.challenge.v1.date.2027-01-02`), mainTrackerDate);
      }
    }

    const mainPrefix = mainBase;
    const previewPrefix = previewBase;
    assert.ok(store.reads.slice(readsBeforePreview).every((key) => key.startsWith(previewPrefix)));
    assert.ok(store.writes.slice(writesBeforePreview).every((key) => key.startsWith(previewPrefix)));
    assert.ok(store.reads.every((key) => key.startsWith(mainPrefix) || key.startsWith(previewPrefix)));
    assert.ok(store.writes.every((key) => key.startsWith(mainPrefix) || key.startsWith(previewPrefix)));
    main.deck.reset();
    assert.notEqual(store.values.get(main.deckKey), mainData);
    assert.equal(store.values.get(preview.deckKey), previewAfterReset);
    if (main.challenge) assert.notEqual(main.deckKey, `${mainBase}.challenge.v1`);
    if (preview.challenge) assert.notEqual(preview.deckKey, `${previewBase}.challenge.v1`);
  }
});

test('rejects missing and unexpected dependencies, symlinks, and non-empty output', () => {
  const directory = tempDir();
  const integrated = sourceRoot(directory, INTEGRATED_SHA, 'integrated');
  const legacy = sourceRoot(directory, LEGACY_SHA, 'legacy');
  const output = path.join(directory, 'site');
  fs.mkdirSync(output);

  fs.unlinkSync(path.join(integrated, 'docs', 'challenge-ui.js'));
  assert.throws(() => build(legacy, integrated, output), /Missing required file/);
  fs.writeFileSync(path.join(integrated, 'docs', 'challenge-ui.js'), gitFile(INTEGRATED_SHA, 'challenge-ui.js'));
  fs.appendFileSync(path.join(integrated, 'docs', 'index.html'), "<script src='unexpected.js'></script>");
  assert.throws(() => build(legacy, integrated, output), /Unsupported or incomplete index.html dependencies/);
  fs.writeFileSync(path.join(integrated, 'docs', 'index.html'), gitFile(INTEGRATED_SHA, 'index.html'));
  fs.appendFileSync(path.join(integrated, 'docs', 'index.html'), "<script src='https://cdn.invalid/unexpected.js'></script>");
  assert.throws(() => build(legacy, integrated, output), /External app dependencies are not allowed/);
  fs.writeFileSync(path.join(integrated, 'docs', 'index.html'), gitFile(INTEGRATED_SHA, 'index.html'));
  fs.appendFileSync(path.join(integrated, 'docs', 'index.html'), "<script src='../deck.js'></script>");
  assert.throws(() => build(legacy, integrated, output), /must stay relative to the app root/);
  fs.writeFileSync(path.join(integrated, 'docs', 'index.html'), gitFile(INTEGRATED_SHA, 'index.html'));
  fs.appendFileSync(path.join(integrated, 'docs', 'service-worker.js'), "\nnew URL('unexpected.js', appRoot).href;\n");
  assert.throws(() => build(legacy, integrated, output), /Unexpected url dependencies/);
  fs.writeFileSync(path.join(integrated, 'docs', 'service-worker.js'), gitFile(INTEGRATED_SHA, 'service-worker.js'));
  const link = path.join(integrated, 'docs', 'unused-link');
  fs.symlinkSync(path.join(integrated, 'docs', 'checks.html'), link);
  assert.throws(() => build(legacy, integrated, output), /Symlinks are not allowed/);
  fs.unlinkSync(link);
  fs.writeFileSync(path.join(output, 'unexpected'), 'no');
  assert.throws(() => build(legacy, integrated, output), /Output directory must be empty/);
});

test('rejects malformed or mixed legacy storage without reading across app scopes', () => {
  const result = buildPair(LEGACY_SHA, INTEGRATED_SHA);
  const malformedPreview = '{bad preview data';
  const store = storage({
    [PRODUCTION_KEY]: JSON.stringify({ version: 1, cycle: 0, history: [], pending: null }),
    [PREVIEW_KEY]: malformedPreview
  });
  const warnings = [];
  const preview = loadScope(path.join(result.output, 'preview'), store, warnings);
  assert.ok(warnings.length > 0);
  assert.equal(store.values.get(PRODUCTION_KEY), JSON.stringify({ version: 1, cycle: 0, history: [], pending: null }));
  assert.equal(store.values.get(PREVIEW_KEY), malformedPreview);
  assert.ok(store.reads.every((key) => key.startsWith(PREVIEW_KEY)));
  const before = store.values.get(PRODUCTION_KEY);
  preview.deck.reset();
  assert.equal(store.values.get(PRODUCTION_KEY), before);
  assert.equal(store.values.get(PREVIEW_KEY), malformedPreview);
});
