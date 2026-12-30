'use strict';

const assert = require('node:assert/strict');
const deckModule = require('./docs/deck.js');

function memoryStorage(initial) {
  let value = initial === undefined ? null : initial;
  let writes = 0;
  return {
    getItem() { return value; },
    setItem(key, next) { writes += 1; value = next; },
    raw() { return value; },
    writes() { return writes; }
  };
}
function make(storage, random, warnings) {
  return deckModule.create({
    storage,
    random: random || function () { return 0; },
    warn: function (message) { if (warnings) warnings.push(message); }
  });
}

const expected = [
  ['Curiosity', 'Something I recently discovered'], ['Reflection', 'Something I changed my mind about'], ['Courage', "Something I'm afraid to try"], ['Perspective', "A hill I'll die on"], ['Growth', 'A small victory'],
  ['Curiosity', "Something I'm building"], ['Reflection', 'Advice to my younger self'], ['Courage', 'Where I feel like an imposter'], ['Perspective', 'Something people misunderstand'], ['Connection', 'Someone worth celebrating'],
  ['Playfulness', "Something I'm hilariously bad at"], ['Growth', "A habit I'm trying to change"], ['Reflection', 'A mistake worth sharing'], ['Curiosity', "A question I can't answer yet"], ['Courage', "Something I've been putting off"],
  ['Perspective', 'An overrated piece of advice'], ['Connection', 'Someone who changed my perspective'], ['Playfulness', 'A completely irrational enthusiasm'], ['Growth', "Something I'm proud of"], ['Curiosity', 'A rabbit hole I fell into'],
  ['Perspective', 'Something we take for granted'], ['Reflection', 'A lesson learned the hard way'], ['Courage', "What I'd do if I felt ready"], ['Connection', "Something I'm grateful for"], ['Playfulness', 'My most unnecessary purchase']
];
assert.deepEqual(deckModule.prompts.map(function (item) { return [item.category, item.prompt]; }), expected);
assert.deepEqual(deckModule.prompts.map(function (item) { return item.id; }), Array.from({ length: 25 }, function (_, i) { return 'p' + String(i + 1).padStart(2, '0'); }));

// Unique draws through exhaustion, with full records returned for the reveal.
const deck = make(memoryStorage());
assert.equal(deck.remaining(), 25);
assert.equal(deck.replay(), null);
const drawn = [];
for (let i = 0; i < 25; i += 1) {
  const entry = deck.draw();
  assert.equal(entry.remainingBefore, 25 - i);
  assert.equal(entry.record.category, expected[i][0]);
  assert.equal(entry.record.prompt, expected[i][1]);
  drawn.push(entry.record.id);
  assert.deepEqual(deck.snapshot().pending, { index: i, mode: 'draw' });
  assert.equal(deck.draw(), null);
  assert.equal(deck.replay(), null);
  assert.equal(deck.dismiss(), true);
}
assert.equal(new Set(drawn).size, 25);
assert.equal(deck.remaining(), 0);
assert.equal(deck.draw(), null);
assert.equal(deck.replay().record.prompt, expected[24][1]);
deck.dismiss();
assert.equal(deck.dismiss(), false);
const fullHistory = deck.snapshot().history;
assert.equal(deck.reset().cycle, 1);
assert.equal(deck.reset().cycle, 2);
assert.equal(deck.remaining(), 25);
assert.deepEqual(deck.snapshot().history, fullHistory);

// ADR regression: A then B, reset early, B again, then historical replay.
const store = memoryStorage();
let sample = 0;
let scenario = make(store, function () { return sample; });
assert.equal(scenario.draw().record.id, 'p01');
scenario.dismiss();
sample = 0.04;
assert.equal(scenario.draw().record.id, 'p02');
scenario.dismiss();
scenario.reset();
assert.equal(scenario.draw().record.id, 'p02');
scenario.dismiss();

const replay = scenario.replay(1);
assert.equal(replay.record.prompt, expected[1][1]);
assert.equal(replay.remainingBefore, 24);
assert.deepEqual(scenario.view(), { used: ['p01'], remaining: 24 });
assert.equal(scenario.remaining(), 24);
scenario = make(store);
assert.deepEqual(scenario.snapshot().pending, { index: 1, mode: 'replay' });
assert.deepEqual(scenario.view(), { used: ['p01'], remaining: 24 });
assert.equal(scenario.eligible(1).length, 24);
scenario.dismiss();
assert.deepEqual(scenario.view(), { used: ['p02'], remaining: 24 });
assert.equal(scenario.replay(2).remainingBefore, 25);
assert.deepEqual(scenario.view(), { used: [], remaining: 25 });

// Cancelling reset makes no call, so reload keeps the same replay.
scenario = make(store);
assert.deepEqual(scenario.snapshot().pending, { index: 2, mode: 'replay' });
// Confirming reset during replay clears it and retains history.
scenario.reset();
scenario = make(store);
assert.equal(scenario.snapshot().pending, null);
assert.equal(scenario.snapshot().history.length, 3);
assert.deepEqual(scenario.view(), { used: [], remaining: 25 });
assert.equal(scenario.replay().index, 2);
assert.equal(scenario.snapshot().history.length, 3);
assert.equal(scenario.remaining(), 25);
scenario.dismiss();
assert.equal(scenario.replay(999), null);
assert.equal(scenario.replay(-1), null);
assert.equal(scenario.replay(1.5), null);
assert.equal(scenario.snapshot().pending, null);

// A committed draw is stored before reveal, restored exactly and stays consumed if cancelled.
const pendingStore = memoryStorage();
const committed = make(pendingStore, function () { return 0.5; }).draw();
const restored = make(pendingStore);
assert.deepEqual(restored.snapshot().pending, { index: 0, mode: 'draw' });
assert.deepEqual(restored.recordAt(0), committed.record);
assert.equal(restored.remainingBefore(0), 25);
restored.dismiss();
assert.equal(restored.remaining(), 24);

// Schema, ordering, uniqueness, bounds and pending validation.
const good = { version: 1, cycle: 1, history: [{ id: 'p01', cycle: 0 }, { id: 'p02', cycle: 1 }], pending: { index: 1, mode: 'draw' } };
assert.equal(deckModule.validate(good), true);
assert.equal(deckModule.validate({ ...good, pending: { index: 0, mode: 'replay' } }), true);
const invalid = [
  null,
  { ...good, version: 2 },
  { ...good, cycle: -1 },
  { ...good, cycle: 1.5 },
  { ...good, history: {} },
  { ...good, pending: undefined },
  { ...good, pending: { index: 0, mode: 'draw' } },
  { ...good, pending: { index: 5, mode: 'replay' } },
  { ...good, pending: { index: 0.5, mode: 'replay' } },
  { ...good, pending: { index: 1, mode: 'other' } },
  { ...good, cycle: 2 },
  { ...good, pending: null, history: [{ id: 'p01', cycle: 1 }, { id: 'p02', cycle: 0 }] },
  { ...good, pending: null, history: [{ id: 'p01', cycle: 2 }] },
  { ...good, pending: null, history: [{ id: 'missing', cycle: 0 }] },
  { ...good, pending: null, history: [{ id: 'p01', cycle: 0 }, { id: 'p01', cycle: 0 }] }
];
invalid.forEach(function (snapshot) { assert.equal(deckModule.validate(snapshot), false); });

// Invalid data stays untouched on load until the next draw or reset replaces it.
invalid.map(function (snapshot) { return JSON.stringify(snapshot); }).concat('{not json').forEach(function (raw) {
  ['draw', 'reset'].forEach(function (action) {
    const target = memoryStorage(raw);
    const warnings = [];
    const recovered = make(target, null, warnings);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /next draw or confirmed reset will replace it/);
    assert.deepEqual(recovered.snapshot(), { version: 1, cycle: 0, history: [], pending: null });
    assert.equal(target.writes(), 0);
    assert.equal(target.raw(), raw);
    recovered[action]();
    assert.equal(target.writes(), 1);
    assert.deepEqual(JSON.parse(target.raw()), recovered.snapshot());
  });
});

// A failed write after a successful one keeps the commit in memory.
const flaky = memoryStorage();
const originalSet = flaky.setItem;
let fail = false;
flaky.setItem = function (key, value) { if (fail) throw new Error('write denied'); originalSet(key, value); };
const writeWarnings = [];
const resilient = make(flaky, null, writeWarnings);
resilient.draw();
resilient.dismiss();
const lastSaved = flaky.raw();
assert.equal(writeWarnings.length, 0);
fail = true;
assert.ok(resilient.draw());
assert.equal(resilient.snapshot().history.length, 2);
assert.ok(writeWarnings.length > 0);
assert.equal(flaky.raw(), lastSaved);

// A failed read never overwrites recoverable history.
const saved = JSON.stringify(good);
const unreadable = memoryStorage(saved);
unreadable.getItem = function () { throw new Error('read denied'); };
const readWarnings = [];
const memoryOnly = make(unreadable, null, readWarnings);
assert.ok(memoryOnly.draw());
memoryOnly.dismiss();
memoryOnly.reset();
assert.equal(unreadable.writes(), 0);
assert.equal(unreadable.raw(), saved);
assert.equal(readWarnings.length, 1);

const noStorageWarnings = [];
assert.ok(make(null, null, noStorageWarnings).draw());
assert.equal(noStorageWarnings.length, 1);

console.log('PASS: records, unique draws, cycles, replay views and recovery, validation, invalid data and storage failures.');
