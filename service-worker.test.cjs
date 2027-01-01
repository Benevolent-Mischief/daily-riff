'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('./docs/service-worker.js'), 'utf8');

function createRuntime(scope, cacheData, fetchRequest) {
  const listeners = {};
  const cachesByName = cacheData || new Map();
  const caches = {
    open(name) {
      if (!cachesByName.has(name)) {
        const entries = new Map();
        cachesByName.set(name, {
          addAll(urls) {
            urls.forEach(function (url) { entries.set(url, new Response('asset')); });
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
  const self = {
    registration: { scope },
    clients: { claim() { return Promise.resolve(); } },
    skipWaiting() { return Promise.resolve(); },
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
  return { listeners, caches, cachesByName };
}

function waitFor(eventName, listeners, event) {
  let pending;
  event.waitUntil = function (promise) { pending = promise; };
  listeners[eventName](event);
  return pending;
}

async function main() {
  const productionRoot = 'https://example.test/daily-riff/';
  const productionCache = 'daily-riff-shell:%2Fdaily-riff%2F:v1';
  const cacheData = new Map();
  const runtime = createRuntime(productionRoot, cacheData, function () {
    return Promise.resolve(new Response('online'));
  });

  await waitFor('install', runtime.listeners, {});
  assert.deepEqual(Array.from(cacheData.keys()), [productionCache]);
  const precached = cacheData.get(productionCache);
  for (const asset of [
    productionRoot,
    productionRoot + 'deck.js',
    productionRoot + 'offline.js',
    productionRoot + 'made-by.svg',
    productionRoot + 'manifest.webmanifest'
  ]) {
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

  cacheData.delete('daily-riff-shell:%2Fdaily-riff-preview%2F:v1');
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

  for (const root of [productionRoot, previewRoot]) {
    const otherRoot = root === productionRoot ? previewRoot : productionRoot;
    const aliases = ['', 'index.html', '?launch', 'index.html?launch'];
    const data = new Map();
    let online = true;
    let revision = '';
    const worker = createRuntime(root, data, function () {
      return online ? Promise.resolve(new Response(revision)) : Promise.reject(new Error('offline'));
    });
    await waitFor('install', worker.listeners, {});
    const cache = await worker.caches.open('daily-riff-shell:' + encodeURIComponent(new URL(root).pathname) + ':v1');
    await cache.put(root + 'index.html', new Response('stale alias'));
    const otherWorker = createRuntime(otherRoot, data, function () {
      return Promise.reject(new Error('offline'));
    });
    await waitFor('install', otherWorker.listeners, {});
    const otherCache = await otherWorker.caches.open('daily-riff-shell:' + encodeURIComponent(new URL(otherRoot).pathname) + ':v1');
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
  console.log('PASS: scoped app-shell install, version cleanup, online refresh, offline root, and preview isolation.');
}).catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
