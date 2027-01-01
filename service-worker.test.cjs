'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('./docs/service-worker.js'), 'utf8');
const page = fs.readFileSync(require.resolve('./docs/index.html'), 'utf8');
const pageAssets = Array.from(page.matchAll(/<(?:script|img|link)\b[^>]*(?:src|href)=['"]([^'"]+)['"]/g),
  match => match[1]);

function createRuntime(scope, cacheData, fetchRequest, installAsset) {
  const listeners = {};
  const cachesByName = cacheData || new Map();
  const caches = {
    open(name) {
      if (!cachesByName.has(name)) {
        const entries = new Map();
        cachesByName.set(name, {
          addAll(urls) {
            urls.forEach(function (url) { entries.set(url, new Response(installAsset ? installAsset(url) : 'asset')); });
            return Promise.resolve();
          },
          match(request) {
            const response = entries.get(typeof request === 'string' ? request : request.url);
            return Promise.resolve(response && response.clone());
          },
          put(request, response) {
            entries.set(typeof request === 'string' ? request : request.url, response);
            return Promise.resolve();
          }
        });
      }
      return Promise.resolve(cachesByName.get(name));
    },
    keys() { return Promise.resolve(Array.from(cachesByName.keys())); },
    delete(name) { return Promise.resolve(cachesByName.delete(name)); }
  };
  const lifecycle = { skipped: false, claimed: false };
  const self = {
    registration: { scope },
    clients: { claim() { lifecycle.claimed = true; return Promise.resolve(); } },
    skipWaiting() { lifecycle.skipped = true; return Promise.resolve(); },
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  vm.runInNewContext(source, {
    self,
    caches,
    fetch: fetchRequest,
    URL,
    Response,
    Promise,
    encodeURIComponent
  });
  return { listeners, caches, cachesByName, lifecycle };
}

function waitFor(eventName, listeners, event) {
  let pending;
  event.waitUntil = function (promise) { pending = promise; };
  listeners[eventName](event);
  return pending;
}

async function main() {
  const productionRoot = 'https://example.test/daily-riff/';
  const productionCache = 'daily-riff-shell:%2Fdaily-riff%2F:v2';
  const cacheData = new Map();
  const runtime = createRuntime(productionRoot, cacheData, function () {
    return Promise.resolve(new Response('online'));
  });

  await waitFor('install', runtime.listeners, {});
  assert.deepEqual(Array.from(cacheData.keys()), [productionCache]);
  const precached = cacheData.get(productionCache);
  for (const asset of [productionRoot, ...pageAssets.map(asset => new URL(asset, productionRoot).href)]) {
    assert.ok(await precached.match(asset), 'pre-cached app asset: ' + asset);
  }

  cacheData.set('daily-riff-shell:%2Fdaily-riff%2F:old', new Map());
  cacheData.set('daily-riff-shell:%2Fdaily-riff-preview%2F:v1', new Map());
  await waitFor('activate', runtime.listeners, {});
  assert.deepEqual(Array.from(cacheData.keys()).sort(), [
    productionCache,
    'daily-riff-shell:%2Fdaily-riff-preview%2F:v1'
  ].sort());

  let responsePromise;
  runtime.listeners.fetch({
    request: { url: productionRoot, method: 'GET', mode: 'navigate' },
    respondWith(promise) { responsePromise = promise; }
  });
  assert.equal(await (await responsePromise).text(), 'online');

  const offlineRuntime = createRuntime(productionRoot, cacheData, function () {
    return Promise.reject(new Error('offline'));
  });
  const offlineRoot = await new Promise(function (resolve) {
    offlineRuntime.listeners.fetch({
      request: { url: productionRoot + '?offline-launch', method: 'GET', mode: 'navigate' },
      respondWith(promise) { resolve(promise); }
    });
  });
  assert.equal(await offlineRoot.text(), 'online');

  const previewRoot = 'https://example.test/daily-riff-preview/';
  const previewRuntime = createRuntime(previewRoot, cacheData, function () {
    return Promise.reject(new Error('offline'));
  });
  let previewResponse;
  previewRuntime.listeners.fetch({
    request: { url: 'https://example.test/daily-riff-preview/', method: 'GET', mode: 'navigate' },
    respondWith(promise) { previewResponse = promise; }
  });
  await assert.rejects(previewResponse, /offline/);

  cacheData.delete('daily-riff-shell:%2Fdaily-riff-preview%2F:v2');
  await waitFor('install', previewRuntime.listeners, {});
  for (const [worker, root, expected] of [
    [offlineRuntime, productionRoot, 'online'],
    [previewRuntime, previewRoot, 'asset']
  ]) {
    for (const suffix of ['', 'index.html', '?launch', 'index.html?launch']) {
      let response;
      worker.listeners.fetch({
        request: { url: root + suffix, method: 'GET', mode: 'navigate' },
        respondWith(promise) { response = promise; }
      });
      assert.ok(response, root + suffix + ' is intercepted');
      assert.equal(await (await response).text(), expected);
    }
  }

  for (const [worker, otherRoot] of [
    [offlineRuntime, previewRoot],
    [previewRuntime, productionRoot]
  ]) {
    for (const suffix of ['', 'index.html']) {
      let intercepted = false;
      worker.listeners.fetch({
        request: { url: otherRoot + suffix, method: 'GET', mode: 'navigate' },
        respondWith() { intercepted = true; }
      });
      assert.equal(intercepted, false, 'does not cross scopes: ' + otherRoot + suffix);
    }
  }

  for (const root of [productionRoot, previewRoot, productionRoot + 'pr-preview/pr-16/']) {
    const otherRoot = root === productionRoot ? previewRoot : productionRoot;
    const aliases = ['', 'index.html', '?launch', 'index.html?launch'];
    const data = new Map();
    let online = true;
    let revision = '';
    const worker = createRuntime(root, data, function () {
      return online ? Promise.resolve(new Response(revision)) : Promise.reject(new Error('offline'));
    });
    await waitFor('install', worker.listeners, {});
    const cache = await worker.caches.open('daily-riff-shell:' + encodeURIComponent(new URL(root).pathname) + ':v2');
    await cache.put(root + 'index.html', new Response('stale alias'));
    const otherWorker = createRuntime(otherRoot, data, function () {
      return Promise.reject(new Error('offline'));
    });
    await waitFor('install', otherWorker.listeners, {});
    const otherCache = await otherWorker.caches.open('daily-riff-shell:' + encodeURIComponent(new URL(otherRoot).pathname) + ':v2');
    await otherCache.put(otherRoot, new Response('other scope'));

    for (const updateAlias of aliases) {
      online = true;
      revision = 'updated via ' + updateAlias;
      let updated;
      worker.listeners.fetch({
        request: { url: root + updateAlias, method: 'GET', mode: 'navigate' },
        respondWith(promise) { updated = promise; }
      });
      assert.equal(await (await updated).text(), revision);
      assert.equal(await (await cache.match(root)).text(), revision);

      online = false;
      for (const launchAlias of aliases) {
        let launched;
        worker.listeners.fetch({
          request: { url: root + launchAlias, method: 'GET', mode: 'navigate' },
          respondWith(promise) { launched = promise; }
        });
        assert.equal(await (await launched).text(), revision, root + updateAlias + ' -> ' + launchAlias);
      }
      assert.equal(await (await otherCache.match(otherRoot)).text(), 'other scope');
    }
  }

  for (const root of [productionRoot, previewRoot, productionRoot + 'pr-preview/pr-16/']) {
    const prefix = 'daily-riff-shell:' + encodeURIComponent(new URL(root).pathname) + ':';
    const data = new Map();
    const offline = () => Promise.reject(new Error('offline'));
    const worker = createRuntime(root, data, offline, url => {
      const file = url.slice(root.length) || 'index.html';
      return fs.readFileSync(require.resolve('./docs/' + file), 'utf8');
    });
    const oldCache = await worker.caches.open(prefix + 'v1');
    await oldCache.put(root, new Response('old shell'));
    const unrelated = await worker.caches.open('unrelated-cache');
    await unrelated.put(root, new Response('unrelated'));
    const otherRoot = root === productionRoot ? productionRoot + 'pr-preview/pr-16/' : productionRoot;
    const otherPrefix = 'daily-riff-shell:' + encodeURIComponent(new URL(otherRoot).pathname) + ':';
    await worker.caches.open(otherPrefix + 'v1');
    await worker.caches.open(otherPrefix + 'v2');

    const newCache = await worker.caches.open(prefix + 'v2');
    const addAll = newCache.addAll;
    newCache.addAll = () => Promise.reject(new Error('missing shell asset'));
    await assert.rejects(waitFor('install', worker.listeners, {}), /missing shell asset/);
    assert.equal(worker.lifecycle.skipped, false, 'failed upgrade does not replace the active worker');
    assert.equal(await (await oldCache.match(root)).text(), 'old shell');
    newCache.addAll = addAll;

    const values = new Map();
    const storage = {
      getItem(key) { return values.get(key) || null; },
      setItem(key, value) { values.set(key, value); }
    };
    const modules = {
      DailyRiffDeck: require('./docs/deck.js'),
      DailyRiffDecks: require('./docs/decks.js'),
      DailyRiffChallenge: require('./docs/challenge.js')
    };
    const deck = modules.DailyRiffDecks.create({ storage, random: () => 0 });
    assert.ok(deck.createDeck('Offline deck'));
    assert.ok(deck.savePrompt('', { category: 'Offline', prompt: 'Retained prompt', hint: 'Keep' }));
    const record = deck.draw().record;
    deck.dismiss();
    const challenge = modules.DailyRiffChallenge.create({ storage, deckKey: modules.DailyRiffDeck.key });
    assert.ok(challenge.personalise('Creator', 'Offline challenge', true));
    assert.ok(challenge.mark('2027-01-01', true));
    const saved = Array.from(values);

    await waitFor('install', worker.listeners, {});
    assert.equal(worker.lifecycle.skipped, true);
    assert.ok(data.has(prefix + 'v1'), 'old shell retained until activation');
    for (const asset of pageAssets) {
      let response;
      worker.listeners.fetch({
        request: { url: new URL(asset, root).href, method: 'GET', mode: 'cors' },
        respondWith(promise) { response = promise; }
      });
      assert.ok(response, 'page dependency intercepted: ' + root + asset);
      assert.equal(await (await response).text(), fs.readFileSync(require.resolve('./docs/' + asset), 'utf8'));
    }
    await waitFor('activate', worker.listeners, {});
    assert.equal(worker.lifecycle.claimed, true);
    assert.deepEqual(Array.from(data.keys()).sort(), [
      prefix + 'v2', otherPrefix + 'v1', otherPrefix + 'v2', 'unrelated-cache'
    ].sort(), 'upgrade cleanup stays within its scope');

    const context = { window: {} };
    context.window = context;
    for (const script of ['deck.js', 'decks.js', 'challenge.js']) {
      vm.runInNewContext(await (await newCache.match(root + script)).text(), context);
    }
    const restored = context.DailyRiffDecks.create({ storage, random: () => 0 });
    assert.equal(restored.snapshot().name, 'Offline deck');
    assert.equal(restored.snapshot().history.length, 1);
    assert.equal(restored.replay(0).record.prompt, record.prompt);
    restored.dismiss();
    const profile = context.DailyRiffChallenge.create({ storage, deckKey: context.DailyRiffDeck.key }).snapshot();
    assert.equal(profile.title, 'Offline challenge');
    assert.deepEqual(Array.from(profile.published), ['2027-01-01']);
    assert.deepEqual(Array.from(values), saved, 'offline replay and cache upgrade preserve stored data');

    const otherWorker = createRuntime(otherRoot, data, offline);
    for (const [instance, outside] of [[worker, otherRoot], [otherWorker, root]]) {
      for (const suffix of ['', 'index.html', '?launch', 'index.html?launch', ...pageAssets]) {
        let intercepted = false;
        instance.listeners.fetch({
          request: { url: outside + suffix, method: 'GET', mode: 'navigate' },
          respondWith() { intercepted = true; }
        });
        assert.equal(intercepted, false, 'does not handle another scope: ' + outside + suffix);
      }
    }
  }

  const cacheUnavailable = createRuntime('https://example.test/no-cache/', new Map(), function () {
    return Promise.resolve(new Response('online without cache'));
  });
  cacheUnavailable.caches.open = function () {
    return Promise.reject(new Error('cache unavailable'));
  };
  let uncachedResponse;
  cacheUnavailable.listeners.fetch({
    request: { url: 'https://example.test/no-cache/', method: 'GET', mode: 'navigate' },
    respondWith(promise) { uncachedResponse = promise; }
  });
  assert.equal(await (await uncachedResponse).text(), 'online without cache');

  let intercepted = false;
  runtime.listeners.fetch({
    request: { url: 'https://example.test/other-preview/', method: 'GET', mode: 'navigate' },
    respondWith() { intercepted = true; }
  });
  runtime.listeners.fetch({
    request: { url: productionRoot, method: 'POST', mode: 'navigate' },
    respondWith() { intercepted = true; }
  });
  assert.equal(intercepted, false);

  let routeIntercepted = false;
  offlineRuntime.listeners.fetch({
    request: { url: productionRoot + 'unknown/', method: 'GET', mode: 'navigate' },
    respondWith() { routeIntercepted = true; }
  });
  assert.equal(routeIntercepted, false);
}

main().then(function () {
  console.log('PASS: actual page dependencies, safe cache upgrades, canonical offline launches, scope isolation and data retention.');
}).catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
