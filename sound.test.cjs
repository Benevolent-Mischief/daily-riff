'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const deckModule = require('./docs/deck.js');
const decksModule = require('./docs/decks.js');

const html = fs.readFileSync(require.resolve('./docs/index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
}

function app(options = {}) {
  const elements = {};
  const listeners = {};
  const timers = new Map();
  const notes = [];
  let time = 0;
  let nextTimer = 0;
  let contexts = 0;
  let context;
  const resumes = [];
  function element(id) {
    if (!elements[id]) {
      const classes = new Set();
      elements[id] = {
        id, dataset: {}, hidden: false, disabled: false, textContent: '', children: [],
        classList: {
          add(name) { classes.add(name); },
          remove(name) { classes.delete(name); },
          toggle(name, force) { if (force === undefined ? !classes.has(name) : force) classes.add(name); else classes.delete(name); }
        },
        setAttribute(name, value) { this[name] = value; },
        addEventListener(type, handler) { this[type] = handler; },
        appendChild(child) { this.children.push(child); },
        querySelector(selector) { return element(id + selector); },
        focus() {},
        showModal() { this.open = true; },
        close() { this.open = false; if (this.closeHandler) this.closeHandler(); }
      };
    }
    return elements[id];
  }
  class AudioContext {
    constructor() {
      contexts++;
      context = this;
      if (options.audioThrows) throw Error('unavailable');
      this.state = options.suspended ? 'suspended' : 'running';
      this.destination = {};
    }
    get currentTime() { return time / 1000; }
    resume() {
      if (!options.deferred) return Promise.reject(Error('blocked'));
      return new Promise((resolve, reject) => resumes.push({
        resolve: () => { this.state = 'running'; resolve(); },
        reject: () => reject(Error('blocked'))
      }));
    }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} };
    }
    createOscillator() {
      const note = { cancelled: false };
      notes.push(note);
      return {
        set type(value) { note.type = value; },
        frequency: { setValueAtTime(value) { note.frequency = value; } },
        connect() {}, disconnect() {},
        start(at) { note.start = at; },
        stop(at) { if (at === undefined) note.cancelled = true; else note.end = at; }
      };
    }
  }
  const store = options.storage || storage();
  const document = {
    documentElement: {}, fullscreenEnabled: false,
    getElementById: element,
    createElement() { return element('created-' + Object.keys(elements).length); },
    querySelectorAll() { return []; },
    addEventListener(type, handler) { listeners[type] = handler; }
  };
  const window = {
    DailyRiffDeck: options.deckApi || deckModule, DailyRiffDecks: decksModule,
    DailyRiffManageDecks: { init() {} }, localStorage: store,
    matchMedia(query) { return { matches: !!options.reduced && query.includes('reduced-motion') }; }
  };
  if (!options.noAudio) window.AudioContext = AudioContext;
  vm.runInNewContext(script, {
    document, window,
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { callback, at: time + delay + (delay === 1500 ? 0 : options.stepDelay || 0) }); return id; },
    clearTimeout(id) { timers.delete(id); }
  });
  function advance(ms) {
    const until = time + ms;
    while (true) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > until) break;
      timers.delete(next[0]);
      time = next[1].at;
      next[1].callback();
    }
    time = until;
  }
  return {
    element, listeners, notes, store, advance, resumes,
    now: () => time / 1000,
    suspend() { context.state = 'suspended'; },
    async settle(index, outcome = 'resolve') {
      resumes[index][outcome]();
      await new Promise(resolve => setImmediate(resolve));
    },
    frequencies: () => notes.map(note => note.frequency),
    contexts: () => contexts,
    click(id) { element(id).click({ detail: 1 }); }
  };
}

test('sound is opt-in, persisted separately and follows draw and replay highlights', () => {
  assert.match(html, /id='sound'[^>]*aria-label='Sound'[^>]*aria-pressed='false'/);
  const a = app();
  assert.equal(a.element('sound')['aria-pressed'], 'false');
  a.click('draw');
  a.advance(1500);
  assert.equal(a.contexts(), 0);
  assert.equal(a.notes.length, 0);
  a.click('back');
  a.click('sound');
  assert.equal(a.element('sound')['aria-pressed'], 'true');
  assert.equal(a.store.getItem(deckModule.key + '.sound.v1'), 'on');
  a.click('draw');
  assert.equal(a.notes.length, 1);
  assert.equal(a.notes[0].frequency, 680);
  a.advance(1500);
  assert.deepEqual(a.notes.slice(-5).map(note => note.frequency), [392, 523.25, 880, 1174.66, 1568]);
  assert.equal(a.frequencies().filter(frequency => frequency === 392).length, 1);
  assert.ok(a.notes.length > 3);
  const count = a.notes.length;
  a.click('back');
  a.click('replay');
  a.advance(1500);
  assert.deepEqual(a.notes.slice(count).map(note => note.frequency), a.notes.slice(0, count).map(note => note.frequency));
  assert.equal(a.frequencies().filter(frequency => frequency === 392).length, 2);
  const reloaded = app({ storage: a.store });
  assert.equal(reloaded.element('sound')['aria-pressed'], 'true');
  assert.equal(reloaded.contexts(), 0);
  assert.equal(reloaded.notes.length, 0);
  reloaded.click('back');
  reloaded.click('sound');
  assert.equal(a.store.getItem(deckModule.key + '.sound.v1'), 'off');
  assert.equal(JSON.stringify(decksModule.create({ storage: a.store }).configuration()).includes('sound'), false);
});

test('preview preference does not read or write the production preference', () => {
  const store = storage({ [deckModule.key + '.sound.v1']: 'on' });
  const previewKey = 'the-daily-riff.preview.snapshot.v1';
  const preview = app({ storage: store, deckApi: { key: previewKey } });
  assert.equal(preview.element('sound')['aria-pressed'], 'false');
  preview.click('sound');
  assert.equal(store.getItem(previewKey + '.sound.v1'), 'on');
  preview.click('sound');
  assert.equal(store.getItem(previewKey + '.sound.v1'), 'off');
  assert.equal(store.getItem(deckModule.key + '.sound.v1'), 'on');
});

test('draw and replay sparkle at reveal with a short ascending cluster', () => {
  for (const action of ['draw', 'replay']) {
    const a = app({ storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
    if (action === 'replay') {
      a.click('draw');
      a.advance(1500);
      a.click('back');
    }
    const start = a.now();
    a.click(action);
    a.advance(1500);
    const sparkle = a.notes.slice(-3);
    assert.deepEqual(sparkle.map(note => note.frequency), [880, 1174.66, 1568]);
    sparkle.forEach((note, index) => {
      assert.equal(note.start, start + 1.5 + index * 0.1);
      assert.ok(Math.abs(note.end - note.start - [0.16, 0.18, 0.2][index]) < 0.000001);
    });
    assert.ok(sparkle.every(note => note.type === 'sine'));
  }
});

test('cancel and reset silence pending cues', () => {
  for (const action of ['cancel', 'reset']) {
    const a = app({ storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
    a.click('draw');
    a.advance(100);
    if (action === 'cancel') a.listeners.keydown({ key: 'Escape', preventDefault() {} });
    else a.click('reset-confirm');
    const count = a.notes.length;
    assert.ok(a.notes.every(note => note.cancelled));
    a.advance(3000);
    assert.equal(a.notes.length, count);
  }
  const a = app({ storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
  a.click('draw');
  a.advance(1400);
  assert.deepEqual(a.notes.slice(-2).map(note => note.frequency), [392, 523.25]);
  a.listeners.keydown({ key: 'Escape', preventDefault() {} });
  assert.ok(a.notes.slice(-2).every(note => note.cancelled));
});

test('reduced motion, restoration and unavailable audio or storage fail quietly', () => {
  const store = storage({ [deckModule.key + '.sound.v1']: 'on' });
  const reduced = app({ storage: store, reduced: true });
  reduced.click('draw');
  assert.deepEqual(reduced.notes.map(note => note.frequency), [392, 523.25]);
  assert.equal(reduced.element('reveal').hidden, false);
  const restored = app({ storage: store });
  assert.equal(restored.contexts(), 0);
  assert.equal(restored.notes.length, 0);
  for (const options of [{ noAudio: true }, { audioThrows: true }, { suspended: true }]) {
    const a = app({ ...options, storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
    a.click('draw');
    a.advance(1500);
    assert.equal(a.element('reveal').hidden, false);
    assert.equal(a.notes.length, 0);
  }
  const a = app({ storage: { getItem() { throw Error('read'); }, setItem() { throw Error('write'); } } });
  a.click('sound');
  a.click('draw');
  a.advance(1500);
  assert.equal(a.element('reveal').hidden, false);
});

function deferred(options = {}) {
  return app({ suspended: true, deferred: true, storage: storage({ [deckModule.key + '.sound.v1']: 'on' }), ...options });
}

test('slow draw and replay land once when the reveal overtakes the animation', () => {
  const a = app({ stepDelay: 80, storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
  for (const action of ['draw', 'replay']) {
    const start = a.notes.length;
    a.click(action);
    a.advance(1499);
    assert.equal(a.element('reveal').hidden, true);
    assert.equal(a.frequencies().slice(start).includes(392), false);
    a.advance(1);
    assert.equal(a.element('reveal').hidden, false);
    assert.deepEqual(a.frequencies().slice(start).slice(-5), [392, 523.25, 880, 1174.66, 1568]);
    a.advance(3000);
    assert.equal(a.frequencies().slice(start).filter(frequency => frequency === 392).length, 1);
    a.click('back');
  }
});

test('slow draw and replay land after resume unless muted, dismissed, reset or rejected', async () => {
  for (const action of ['draw', 'replay']) {
    for (const outcome of ['resolve', 'back', 'sound', 'reset-confirm', 'reject']) {
      const a = deferred({ stepDelay: 80 });
      if (action === 'replay') {
        a.click('draw');
        a.advance(1500);
        a.click('back');
      }
      a.click(action);
      a.advance(1500);
      assert.equal(a.element('reveal').hidden, false);
      assert.equal(a.notes.length, 0);
      if (!['resolve', 'reject'].includes(outcome)) a.click(outcome);
      await a.settle(action === 'draw' ? 0 : 1, outcome === 'reject' ? 'reject' : 'resolve');
      const expected = outcome === 'resolve' ? [392, 523.25, 880, 1174.66, 1568] : [];
      assert.deepEqual(a.frequencies(), expected, `${action}: ${outcome}`);
      a.advance(3000);
      assert.deepEqual(a.frequencies(), expected, `${action}: ${outcome}`);
    }
  }
});

test('reduced motion chimes once after a deferred resume on draw and replay', async () => {
  const a = deferred({ reduced: true });
  a.click('draw');
  assert.equal(a.resumes.length, 1);
  assert.equal(a.element('reveal').hidden, false);
  assert.equal(a.notes.length, 0);
  await a.settle(0);
  assert.deepEqual(a.frequencies(), [392, 523.25]);
  a.click('back');
  a.suspend();
  a.click('replay');
  assert.equal(a.resumes.length, 2);
  assert.equal(a.notes.length, 2);
  await a.settle(1);
  assert.deepEqual(a.frequencies(), [392, 523.25, 392, 523.25]);
});

test('deferred resume plays only the latest cue without delaying the reveal', async () => {
  for (const delay of [0, 500]) {
    const a = deferred();
    a.click('draw');
    a.advance(delay);
    assert.equal(a.notes.length, 0);
    await a.settle(0);
    assert.deepEqual(a.frequencies(), [680]);
    a.advance(1500 - delay);
    assert.equal(a.element('reveal').hidden, false);
    assert.deepEqual(a.frequencies().slice(-5), [392, 523.25, 880, 1174.66, 1568]);
    assert.equal(a.frequencies().filter(frequency => frequency === 392).length, 1);
  }
  const late = deferred();
  late.click('draw');
  late.advance(1500);
  assert.equal(late.element('reveal').hidden, false);
  await late.settle(0);
  assert.deepEqual(late.frequencies(), [392, 523.25, 880, 1174.66, 1568]);
  assert.ok(late.notes.every(note => !note.cancelled));
  const justBeforeReveal = deferred();
  justBeforeReveal.click('draw');
  justBeforeReveal.advance(1400);
  await justBeforeReveal.settle(0);
  justBeforeReveal.advance(100);
  assert.deepEqual(justBeforeReveal.frequencies(), [392, 523.25, 880, 1174.66, 1568]);
  assert.ok(justBeforeReveal.notes.every(note => !note.cancelled));
  const expiredSparkle = deferred();
  expiredSparkle.click('draw');
  expiredSparkle.advance(1951);
  await expiredSparkle.settle(0);
  assert.deepEqual(expiredSparkle.frequencies(), [392, 523.25]);
});

test('dismissal cancels active and resume-pending sparkle cues', async () => {
  for (const action of ['back', 'reset-confirm', 'sound']) {
    const active = app({ storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
    active.click('draw');
    active.advance(1500);
    assert.deepEqual(active.frequencies().slice(-3), [880, 1174.66, 1568]);
    active.click(action);
    assert.ok(active.notes.every(note => note.cancelled), action);
    const count = active.notes.length;
    active.advance(1000);
    assert.equal(active.notes.length, count, action);
  }

  const replacement = app({ storage: storage({ [deckModule.key + '.sound.v1']: 'on' }) });
  replacement.click('draw');
  replacement.advance(1500);
  const originalCount = replacement.notes.length;
  replacement.click('back');
  replacement.click('draw');
  replacement.advance(1500);
  assert.ok(replacement.notes.slice(0, originalCount).every(note => note.cancelled));
  assert.deepEqual(replacement.frequencies().slice(-5), [392, 523.25, 880, 1174.66, 1568]);

  const pending = deferred();
  pending.click('draw');
  pending.advance(1500);
  pending.click('back');
  await pending.settle(0);
  assert.deepEqual(pending.frequencies(), []);
});

test('cancel, reset and mute drop cues waiting for audio to resume', async () => {
  const actions = {
    cancel: a => a.listeners.keydown({ key: 'Escape', preventDefault() {} }),
    reset: a => a.click('reset-confirm'),
    mute: a => a.click('sound'),
    muteThenUnmute: a => { a.click('sound'); a.click('sound'); }
  };
  for (const reduced of [false, true]) {
    for (const [name, action] of Object.entries(actions)) {
      const a = deferred({ reduced });
      a.click('draw');
      action(a);
      await a.settle(0);
      assert.equal(a.notes.length, 0, name);
    }
  }
});

test('a replacement presentation gets one cue when both resumes settle', async () => {
  const a = deferred({ reduced: true });
  a.click('draw');
  a.click('back');
  a.click('replay');
  await a.settle(0);
  await a.settle(1);
  assert.deepEqual(a.frequencies(), [392, 523.25]);
});

test('a rejected resume stays quiet and does not leave cues behind', async () => {
  const a = deferred({ reduced: true });
  a.click('draw');
  await a.settle(0, 'reject');
  assert.equal(a.element('reveal').hidden, false);
  assert.equal(a.notes.length, 0);
  a.click('back');
  a.click('replay');
  await a.settle(1);
  assert.deepEqual(a.frequencies(), [392, 523.25]);
});
