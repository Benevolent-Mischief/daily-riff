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

// Pending draws and replays must not move pending state onto an inactive deck.
for (const mode of ['draw', 'replay']) {
  const pendingStore = storage();
  const pendingDeck = make(pendingStore);
  pendingDeck.draw();
  if (mode === 'replay') { pendingDeck.dismiss(); pendingDeck.replay(); }
  const saved = pendingStore.getItem(managed.key);
  assert.equal(pendingDeck.createDeck('Blocked'), false);
  assert.equal(pendingStore.getItem(managed.key), saved);
  assert.deepEqual(make(pendingStore).configuration(), pendingDeck.configuration());
}

const savedBeforeInvalidCounters = destinationStore.getItem(managed.key);
for (const counter of ['nextDeck', 'nextPrompt']) {
  for (const value of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, null, '1']) {
    const invalidCounter = JSON.stringify({ ...JSON.parse(backup), [counter]: value });
    assert.equal(destination.previewImport(invalidCounter), null);
    assert.equal(destination.importJSON(invalidCounter), false);
    assert.equal(destinationStore.getItem(managed.key), savedBeforeInvalidCounters);
  }
}

// Explicit replacement recovers corrupt managed or legacy data, but failed writes preserve both.
for (const corruptKey of [managed.key, legacy.key]) {
  const target = storage({ [corruptKey]: '{bad', unrelated: 'untouched' });
  let recoveries = 0;
  const recovery = managed.create({ storage: target, recovered: () => { recoveries += 1; } });
  const originalSet = target.setItem;
  const beforeFailure = { ...target.values };
  target.setItem = () => { throw new Error('denied'); };
  assert.equal(recovery.importJSON(backup), false);
  assert.equal(recoveries, 0);
  assert.deepEqual(target.values, beforeFailure);
  target.setItem = originalSet;
  assert.ok(recovery.previewImport(backup));
  assert.ok(recovery.importJSON(backup));
  assert.equal(recoveries, 1);
  assert.deepEqual(make(target).configuration(), JSON.parse(backup));
  assert.equal(target.getItem('unrelated'), 'untouched');
  if (corruptKey === legacy.key) assert.equal(target.getItem(legacy.key), '{bad');
  recovery.reset();
  assert.deepEqual(make(target).configuration(), recovery.configuration());
}

// Board snapshots capture order, labels and used state, including prompts later changed or removed.
const boardStore = storage();
const boardDeck = make(boardStore);
boardDeck.createDeck('Board');
for (const hint of ['A', 'B', 'C']) boardDeck.savePrompt('', { category: 'Test', prompt: hint, hint });
boardDeck.draw();
boardDeck.dismiss();
boardDeck.draw();
const expectedBoard = [
  { id: 'c1', hint: 'A', used: true },
  { id: 'c2', hint: 'B', used: false },
  { id: 'c3', hint: 'C', used: false }
];
assert.deepEqual(boardDeck.boardAt(1), expectedBoard);
boardDeck.dismiss();
boardDeck.savePrompt('c1', { category: 'Edited', prompt: 'Changed', hint: 'New' });
boardDeck.enablePrompt('c2', false);
boardDeck.removePrompt('c3');
assert.ok(boardDeck.replay(1));
assert.deepEqual(boardDeck.view(), { used: ['c1'], remaining: 2 });
assert.deepEqual(make(boardStore).boardAt(1), expectedBoard);
assert.deepEqual(make(boardStore).view(), boardDeck.view());
const boardBackup = boardDeck.exportJSON();
assert.ok(make(storage()).importJSON(boardBackup));
for (const change of [
  (board) => board.pop(),
  (board) => { board[1].used = true; },
  (board) => { board[0].id = board[1].id; },
  (board) => { board[0].hint = ''; }
]) {
  const malformed = JSON.parse(boardBackup);
  change(malformed.decks[1].history[1].board);
  assert.equal(managed.validate(malformed), false);
}
const older = JSON.parse(boardBackup);
older.decks.forEach((item) => item.history.forEach((entry) => { delete entry.board; }));
assert.ok(managed.validate(older));
const oldBackupDeck = make(storage());
assert.ok(oldBackupDeck.importJSON(JSON.stringify(older)));
assert.equal(oldBackupDeck.boardAt(1), null);
assert.equal(oldBackupDeck.recordAt(1).prompt, 'B');

// Snapshot flags must agree with earlier draws, even when counts have been adjusted.
const integrityDeck = make(storage());
integrityDeck.createDeck('Integrity');
for (const hint of ['A', 'B', 'C', 'D']) integrityDeck.savePrompt('', { category: 'Test', prompt: hint, hint });
integrityDeck.draw();
integrityDeck.dismiss();
integrityDeck.savePrompt('c1', { category: 'Edited', prompt: 'Edited A', hint: 'New' });
integrityDeck.enablePrompt('c2', false);
integrityDeck.draw();
integrityDeck.dismiss();
integrityDeck.removePrompt('c1');
integrityDeck.enablePrompt('c2', true);
integrityDeck.draw();
integrityDeck.dismiss();
integrityDeck.reset();
integrityDeck.draw();
integrityDeck.dismiss();
const integrityBackup = JSON.parse(integrityDeck.exportJSON());
assert.ok(managed.validate(integrityBackup));
const integrityStore = storage();
const integrityDestination = make(integrityStore);
assert.ok(integrityDestination.importJSON(JSON.stringify(integrityBackup)));
const integritySaved = integrityStore.getItem(managed.key);
const integrityBefore = integrityDestination.exportJSON();
for (const [historyIndex, tileId, used, remainingChange] of [
  [0, 'c2', true, -1],
  [1, 'c1', false, 1],
  [1, 'c4', true, -1],
  [2, 'c3', false, 1],
  [3, 'c3', true, -1]
]) {
  const malformed = JSON.parse(JSON.stringify(integrityBackup));
  const entry = malformed.decks[1].history[historyIndex];
  entry.board.find((tile) => tile.id === tileId).used = used;
  entry.remainingBefore += remainingChange;
  const raw = JSON.stringify(malformed);
  assert.equal(integrityDestination.previewImport(raw), null);
  assert.equal(integrityDestination.importJSON(raw), false);
  assert.equal(integrityStore.getItem(managed.key), integritySaved);
  assert.equal(integrityDestination.exportJSON(), integrityBefore);
}
const mixedHistory = JSON.parse(JSON.stringify(integrityBackup));
delete mixedHistory.decks[1].history[0].board;
assert.ok(integrityDestination.previewImport(JSON.stringify(mixedHistory)));
assert.ok(integrityDestination.importJSON(JSON.stringify(mixedHistory)));
mixedHistory.decks[1].history[1].board.find((tile) => tile.id === 'c1').used = false;
mixedHistory.decks[1].history[1].remainingBefore += 1;
const mixedSaved = integrityStore.getItem(managed.key);
assert.equal(integrityDestination.previewImport(JSON.stringify(mixedHistory)), null);
assert.equal(integrityDestination.importJSON(JSON.stringify(mixedHistory)), false);
assert.equal(integrityStore.getItem(managed.key), mixedSaved);

// Unsafe cycles are rejected before preview/replacement, without touching any data.
const cycleStore = storage({ unrelated: 'preserved' });
const cycleDeck = make(cycleStore);
cycleDeck.draw();
const cycleBefore = cycleDeck.exportJSON();
const cycleSaved = { ...cycleStore.values };
for (const value of [Number.MAX_SAFE_INTEGER + 1, 1e100, -1, 0.5, null, '1']) {
  const malformed = JSON.parse(cycleBefore);
  malformed.decks[0].cycle = value;
  const raw = JSON.stringify(malformed);
  assert.equal(cycleDeck.previewImport(raw), null);
  assert.equal(cycleDeck.importJSON(raw), false);
  assert.equal(cycleDeck.exportJSON(), cycleBefore);
  assert.deepEqual(cycleStore.values, cycleSaved);
}
const unsafeHistory = JSON.parse(cycleBefore);
unsafeHistory.decks[0].history[0].cycle = Number.MAX_SAFE_INTEGER + 1;
assert.equal(cycleDeck.previewImport(JSON.stringify(unsafeHistory)), null);
assert.equal(cycleDeck.importJSON(JSON.stringify(unsafeHistory)), false);
assert.equal(cycleDeck.exportJSON(), cycleBefore);
assert.deepEqual(cycleStore.values, cycleSaved);

// Safe boundary imports, repeated resets, replay and reload retain history and pending state.
for (const source of ['managed', 'legacy']) {
  const boundaryStore = storage();
  const boundaryWarnings = [];
  const nearLimit = Number.MAX_SAFE_INTEGER - 1;
  if (source === 'legacy') {
    boundaryStore.setItem(legacy.key, JSON.stringify({
      version: 1, cycle: nearLimit, history: [{ id: 'p01', cycle: nearLimit }], pending: { index: 0, mode: 'replay' }
    }));
  }
  let boundary = managed.create({ storage: boundaryStore, random: () => 0, warn: (message) => boundaryWarnings.push(message) });
  if (source === 'managed') {
    const raw = JSON.parse(cycleBefore);
    raw.decks[0].cycle = nearLimit;
    raw.decks[0].history[0].cycle = nearLimit;
    assert.ok(boundary.previewImport(JSON.stringify(raw)));
    assert.ok(boundary.importJSON(JSON.stringify(raw)));
  }
  assert.equal(boundary.reset(), true);
  assert.equal(boundary.snapshot().cycle, Number.MAX_SAFE_INTEGER);
  assert.equal(boundary.snapshot().history.length, 1);
  assert.equal(boundary.snapshot().pending, null);
  assert.deepEqual(make(boundaryStore).configuration(), boundary.configuration());
  assert.ok(boundary.draw());
  boundary.dismiss();
  assert.ok(boundary.replay(0));
  const saved = { ...boundaryStore.values };
  const beforeReset = boundary.exportJSON();
  for (let i = 0; i < 3; i += 1) {
    assert.equal(boundary.reset(), false);
    assert.equal(boundary.exportJSON(), beforeReset);
    assert.deepEqual(boundaryStore.values, saved);
    assert.deepEqual(make(boundaryStore).configuration(), boundary.configuration());
  }
  assert.match(boundaryWarnings[0], /cycle limit/);
  const restored = make(storage());
  assert.ok(restored.previewImport(beforeReset));
  assert.ok(restored.importJSON(beforeReset));
  assert.equal(restored.reset(), false);
  assert.equal(restored.exportJSON(), beforeReset);
}

// The weaker legacy validator must not let unsafe cycles enter managed live state.
for (const cycle of [Number.MAX_SAFE_INTEGER + 1, 1e100]) {
  const raw = JSON.stringify({ version: 1, cycle, history: [{ id: 'p01', cycle }], pending: null });
  const unsafeStore = storage({ [legacy.key]: raw, unrelated: 'preserved' });
  const unsafe = make(unsafeStore);
  assert.equal(unsafe.snapshot().cycle, 0);
  assert.ok(managed.validate(unsafe.configuration()));
  unsafe.draw();
  unsafe.reset();
  assert.deepEqual(unsafeStore.values, { [legacy.key]: raw, unrelated: 'preserved' });
  assert.ok(unsafe.importJSON(cycleBefore));
  assert.deepEqual(make(unsafeStore).configuration(), JSON.parse(cycleBefore));
  assert.equal(unsafeStore.getItem(legacy.key), raw);
}

// Starter legacy counts are exact, including mixed snapshot histories and reset cycles.
const countSource = make(storage());
countSource.draw(); countSource.dismiss();
countSource.draw(); countSource.dismiss();
countSource.reset();
countSource.draw(); countSource.dismiss();
const countBackup = JSON.parse(countSource.exportJSON());
countBackup.decks[0].history.forEach((entry) => { delete entry.board; });
const countStore = storage();
const countDestination = make(countStore);
assert.ok(countDestination.previewImport(JSON.stringify(countBackup)));
assert.ok(countDestination.importJSON(JSON.stringify(countBackup)));
assert.deepEqual(make(countStore).configuration(), countBackup);
assert.equal(countDestination.replay(1).remainingBefore, 24);
countDestination.dismiss();
assert.equal(countDestination.replay(2).remainingBefore, 25);
countDestination.dismiss();
const countsBefore = countDestination.exportJSON();
const countsSaved = { ...countStore.values };
for (const [index, remainingBefore] of [[0, 2], [0, 24], [1, 25], [1, 23], [2, 24]]) {
  const malformed = JSON.parse(JSON.stringify(countBackup));
  malformed.decks[0].history[index].remainingBefore = remainingBefore;
  const raw = JSON.stringify(malformed);
  assert.equal(countDestination.previewImport(raw), null);
  assert.equal(countDestination.importJSON(raw), false);
  assert.equal(countDestination.exportJSON(), countsBefore);
  assert.deepEqual(countStore.values, countsSaved);
}
const mixedCounts = JSON.parse(countSource.exportJSON());
delete mixedCounts.decks[0].history[1].board;
mixedCounts.decks[0].history[1].remainingBefore = 25;
assert.equal(countDestination.previewImport(JSON.stringify(mixedCounts)), null);
assert.equal(countDestination.importJSON(JSON.stringify(mixedCounts)), false);
assert.deepEqual(countStore.values, countsSaved);
assert.ok(countDestination.reset());
assert.deepEqual(make(countStore).configuration(), countDestination.configuration());

// Custom counts cannot exceed allocated IDs less prior draws, but edits can increase counts.
const edited = make(storage());
edited.createDeck('Edited legacy');
edited.savePrompt('', { category: 'Test', prompt: 'A', hint: 'A' });
edited.draw(); edited.dismiss();
edited.removePrompt('c1');
for (const hint of ['B', 'C']) edited.savePrompt('', { category: 'Test', prompt: hint, hint });
edited.draw(); edited.dismiss();
edited.removePrompt('c3');
const editedBackup = JSON.parse(edited.exportJSON());
editedBackup.decks[1].history.forEach((entry) => { delete entry.board; });
assert.deepEqual(editedBackup.decks[1].history.map((entry) => entry.remainingBefore), [1, 2]);
assert.equal(editedBackup.decks[1].prompts.length, 1);
const editedStore = storage();
const editedDestination = make(editedStore);
assert.ok(editedDestination.previewImport(JSON.stringify(editedBackup)));
assert.ok(editedDestination.importJSON(JSON.stringify(editedBackup)));
assert.deepEqual(make(editedStore).configuration(), editedBackup);
const editedBefore = editedDestination.exportJSON();
const editedSaved = { ...editedStore.values };
for (const [index, remainingBefore] of [[0, 4], [1, 3]]) {
  const malformed = JSON.parse(JSON.stringify(editedBackup));
  malformed.decks[1].history[index].remainingBefore = remainingBefore;
  const raw = JSON.stringify(malformed);
  assert.equal(editedDestination.previewImport(raw), null);
  assert.equal(editedDestination.importJSON(raw), false);
  assert.equal(editedDestination.exportJSON(), editedBefore);
  assert.deepEqual(editedStore.values, editedSaved);
}
const replaced = make(storage());
replaced.createDeck('Replacement legacy');
for (let i = 0; i < 27; i += 1) {
  replaced.savePrompt('', { category: 'Test', prompt: 'Replacement ' + i, hint: 'R' });
  replaced.draw(); replaced.dismiss();
  replaced.removePrompt(replaced.snapshot().prompts[0].id);
}
const replacements = JSON.parse(replaced.exportJSON());
replacements.decks[1].history.forEach((entry) => { delete entry.board; });
assert.ok(managed.validate(replacements));
assert.ok(editedDestination.importJSON(JSON.stringify(replacements)));
assert.ok(editedDestination.reset());
assert.deepEqual(make(editedStore).configuration(), editedDestination.configuration());

console.log('PASS: migration, decks, prompt edits, replay, eligibility, backup, cycle boundaries and legacy counts.');
