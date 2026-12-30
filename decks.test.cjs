'use strict';

const assert = require('node:assert/strict');
const legacy = require('./docs/deck.js');
const managed = require('./docs/decks.js');

function storage(initial = {}) {
  const values = { ...initial };
  return {
    getItem(key) { return Object.hasOwn(values, key) ? values[key] : null; },
    setItem(key, value) { values[key] = value; },
    values
  };
}
function make(store) { return managed.create({ storage: store, random: () => 0 }); }

const old = { version: 1, cycle: 1, history: [{ id: 'p01', cycle: 0 }, { id: 'p02', cycle: 0 }, { id: 'p02', cycle: 1 }], pending: { index: 1, mode: 'replay' } };
const store = storage({ [legacy.key]: JSON.stringify(old) });
let deck = make(store);
assert.equal(deck.recordAt(1).prompt, legacy.prompts[1].prompt);
assert.equal(deck.view().remaining, 24);
assert.deepEqual(deck.snapshot().pending, old.pending);
assert.equal(store.getItem(managed.key), null);
deck.dismiss();
assert.equal(store.getItem(legacy.key), JSON.stringify(old));
assert.equal(make(store).snapshot().history.length, 3);

assert.ok(deck.createDeck('Music'));
assert.equal(deck.remaining(), 0);
assert.equal(deck.draw(), null);
assert.equal(deck.savePrompt('', { category: '', prompt: 'A', hint: 'A' }), false);
assert.equal(deck.savePrompt('', { category: 'Music', prompt: 'A', hint: '12345678901' }), false);
assert.ok(deck.savePrompt('', { category: 'Music', prompt: 'First prompt', hint: 'First' }));
assert.ok(deck.savePrompt('', { category: 'Music', prompt: 'Second prompt', hint: 'Second' }));
const firstId = deck.snapshot().prompts[0].id;
assert.equal(deck.draw().record.prompt, 'First prompt');
assert.equal(deck.switchDeck('starter'), false);
deck.dismiss();
assert.ok(deck.savePrompt(firstId, { category: 'New', prompt: 'Edited prompt', hint: 'Edit' }));
assert.equal(deck.draw().record.prompt, 'Second prompt');
deck.dismiss();
assert.equal(deck.remaining(), 0);
assert.equal(deck.draw(), null);
assert.ok(deck.removePrompt(firstId));
assert.equal(deck.replay(0).record.prompt, 'First prompt');
assert.equal(deck.recordAt(0).hint, 'First');
deck.dismiss();
deck.reset();
const secondId = deck.snapshot().prompts[0].id;
assert.ok(deck.enablePrompt(secondId, false));
assert.equal(deck.remaining(), 0);
assert.ok(deck.enablePrompt(secondId, true));
assert.equal(deck.remaining(), 1);
assert.ok(deck.switchDeck('starter'));
assert.equal(deck.remaining(), 24);
assert.equal(deck.savePrompt('p01', { category: 'x', prompt: 'x', hint: 'x' }), false);
assert.ok(deck.switchDeck('d1'));
assert.equal(deck.remaining(), 1);
for (let i = 0; i < 24; i += 1) assert.ok(deck.savePrompt('', { category: 'C', prompt: 'Prompt ' + i, hint: 'H' }));
assert.equal(deck.savePrompt('', { category: 'C', prompt: 'Too many', hint: 'H' }), false);

const backup = deck.exportJSON();
assert.deepEqual(deck.previewImport(backup), { decks: 2, prompts: 50, draws: 5 });
const destinationStore = storage();
const destination = make(destinationStore);
assert.ok(destination.importJSON(backup));
assert.deepEqual(destination.configuration(), deck.configuration());
assert.deepEqual(make(destinationStore).configuration(), deck.configuration());

const before = destination.exportJSON();
const invalid = [
  '{',
  JSON.stringify({ ...JSON.parse(backup), version: 2 }),
  JSON.stringify({ ...JSON.parse(backup), profile: 'private' }),
  JSON.stringify({ ...JSON.parse(backup), active: 'missing' })
];
const bad = JSON.parse(backup);
bad.decks[1].history[0].remainingBefore = -1;
invalid.push(JSON.stringify(bad));
const changedStarter = JSON.parse(backup);
changedStarter.decks[0].prompts[0].prompt = 'Modified starter';
invalid.push(JSON.stringify(changedStarter));
const inactivePending = JSON.parse(backup);
inactivePending.decks[0].pending = { index: 0, mode: 'replay' };
invalid.push(JSON.stringify(inactivePending));
const duplicateDraw = JSON.parse(backup);
duplicateDraw.decks[1].history.push({ ...duplicateDraw.decks[1].history[0] });
invalid.push(JSON.stringify(duplicateDraw));
invalid.forEach((value) => {
  assert.equal(destination.previewImport(value), null);
  assert.equal(destination.importJSON(value), false);
  assert.equal(destination.exportJSON(), before);
  assert.deepEqual(make(destinationStore).configuration(), JSON.parse(before));
});
const failingStore = storage();
const failing = make(failingStore);
failingStore.setItem = () => { throw new Error('denied'); };
assert.equal(failing.importJSON(backup), false);
assert.equal(failing.snapshot().id, 'starter');

const corruptStore = storage({ [managed.key]: '{bad', [legacy.key]: JSON.stringify(old) });
const warnings = [];
const corrupt = managed.create({ storage: corruptStore, warn: (warning) => warnings.push(warning) });
corrupt.draw();
assert.equal(corruptStore.getItem(managed.key), '{bad');
assert.ok(warnings.length);

console.log('PASS: migration, decks, prompt edits, replay, eligibility, backup and invalid data.');
