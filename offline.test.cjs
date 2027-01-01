'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('./docs/offline.js'), 'utf8');

test('offline status uses the unconditional playback hiding rule', function () {
  const page = fs.readFileSync(require.resolve('./docs/index.html'), 'utf8');
  const css = page.match(/<style>([\s\S]*?)<\/style>/)[1];
  const rules = Array.from(css.split('@media')[0].matchAll(/([^{}]+)\{([^{}]*)\}/g));
  const playback = rules.find(function (rule) {
    return rule[1].split(',').map(function (selector) { return selector.trim(); }).includes('.playing .offline-status');
  });
  assert.ok(playback, 'offline status must be hidden during both draw and replay, regardless of motion preference');
  assert.match(playback[2], /display:\s*none\s*;/);
  const normal = rules.find(function (rule) { return rule[1].trim() === '.offline-status'; });
  assert.ok(normal, 'normal board status styling is retained');
  assert.doesNotMatch(normal[2], /display:\s*none\b|visibility:\s*hidden\b/);
});

function events(target) {
  const listeners = new Map();
  target.addEventListener = function (name, callback) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(callback);
  };
  target.removeEventListener = function (name, callback) {
    if (listeners.has(name)) listeners.get(name).delete(callback);
  };
  target.emit = function (name) {
    for (const callback of Array.from(listeners.get(name) || [])) callback();
  };
  return target;
}

function setup(registration, registerError) {
  const status = {};
  let ready;
  let expire;
  const serviceWorker = {
    register() { return registerError ? Promise.reject(registerError) : Promise.resolve(registration); },
    ready: new Promise(function (resolve) { ready = resolve; })
  };
  vm.runInNewContext(source, {
    document: { getElementById() { return status; } },
    navigator: { serviceWorker },
    setTimeout(callback) { expire = callback; return 1; },
    clearTimeout() { expire = null; },
    Promise
  });
  return { status, ready, expire() { if (expire) expire(); } };
}

async function flush() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

const retry = 'Offline copy could not be prepared. Open this page online again to retry.';
const readyText = 'Offline copy ready on this device.';

test('reports registration rejection and a failed first install', async function () {
  const rejected = setup(null, new Error('registration failed'));
  await flush();
  assert.equal(rejected.status.textContent, retry);

  const worker = events({ state: 'installing' });
  const registration = events({ installing: worker, active: null, waiting: null });
  const result = setup(registration);
  await flush();
  worker.state = 'redundant';
  worker.emit('statechange');
  await flush();
  assert.equal(result.status.textContent, retry);
});

test('handles failures already complete before registration is observed', async function () {
  for (const worker of [null, events({ state: 'redundant' })]) {
    const result = setup(events({ installing: worker, active: null, waiting: null }));
    await flush();
    assert.equal(result.status.textContent, retry);
  }
});

test('successful first install and a failed update with an active worker remain ready', async function () {
  for (const active of [null, { state: 'activated' }]) {
    const worker = events({ state: 'installing' });
    const registration = events({ installing: worker, active, waiting: null });
    const result = setup(registration);
    await flush();
    if (active) {
      worker.state = 'redundant';
      worker.emit('statechange');
    } else {
      registration.active = worker;
    }
    result.ready(registration);
    await flush();
    assert.equal(result.status.textContent, readyText);
  }
});

test('observes a replacement worker and bounds a stalled installation', async function () {
  const first = events({ state: 'installing' });
  const replacement = events({ state: 'installing' });
  const registration = events({ installing: first, active: null, waiting: null });
  const result = setup(registration);
  await flush();
  registration.installing = replacement;
  first.state = 'redundant';
  first.emit('statechange');
  await flush();
  assert.notEqual(result.status.textContent, retry);
  replacement.state = 'redundant';
  replacement.emit('statechange');
  await flush();
  assert.equal(result.status.textContent, retry);

  const stalled = setup(events({ installing: events({ state: 'installing' }), active: null, waiting: null }));
  await flush();
  stalled.expire();
  await flush();
  assert.equal(stalled.status.textContent, retry);
});

test('follows updatefound and accepts a waiting worker becoming active', async function () {
  const first = events({ state: 'installing' });
  const replacement = events({ state: 'installing' });
  const registration = events({ installing: first, active: null, waiting: null });
  const result = setup(registration);
  await flush();
  registration.installing = replacement;
  registration.emit('updatefound');
  first.state = 'redundant';
  first.emit('statechange');
  registration.installing = null;
  registration.waiting = replacement;
  replacement.state = 'installed';
  replacement.emit('statechange');
  registration.waiting = null;
  registration.active = replacement;
  result.ready(registration);
  await flush();
  result.expire();
  await flush();
  assert.equal(result.status.textContent, readyText);
});
