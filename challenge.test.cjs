'use strict';

const assert = require('node:assert/strict');
const deckModule = require('./docs/deck.js');
const challengeModule = require('./docs/challenge.js');

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, value); }
  };
}
function create(storage, warnings) {
  return challengeModule.create({ storage, deckKey: deckModule.key, warn: message => warnings && warnings.push(message) });
}

assert.equal(challengeModule.today(new Date('2026-12-31T15:59:59Z')), '2026-12-31');
assert.equal(challengeModule.today(new Date('2026-12-31T16:00:00Z')), '2027-01-01');
assert.equal(challengeModule.today(new Date('2027-12-31T15:59:59Z')), '2027-12-31');
assert.equal(challengeModule.today(new Date('2027-12-31T16:00:00Z')), '2028-01-01');
assert.equal(challengeModule.day('2027-01-01'), 1);
assert.equal(challengeModule.day('2027-12-31'), 365);
['2026-12-31', '2028-01-01', '2027-02-29', '2027-04-31', '2027-1-01', ''].forEach(date => {
  assert.equal(challengeModule.day(date), null);
});

const storage = memoryStorage();
let challenge = create(storage);
assert.deepEqual(challenge.snapshot(), { version: 1, name: '', title: '', showCounter: false, published: [] });
assert.equal(challenge.personalise('A name', 'A title', true), true);
assert.equal(challenge.mark('2027-01-01', true), true);
assert.equal(challenge.mark('2027-01-01', true), true);
assert.equal(challenge.mark('2027-12-31', true), true);
assert.equal(challenge.mark('2028-01-01', true), false);
assert.deepEqual(challenge.snapshot().published, ['2027-01-01', '2027-12-31']);
challenge = create(storage);
assert.equal(challenge.snapshot().name, 'A name');
assert.equal(challenge.snapshot().title, 'A title');
assert.equal(challenge.snapshot().showCounter, true);
assert.equal(challenge.mark('2027-01-01', false), true);
assert.equal(challenge.mark('2027-01-01', false), true);
assert.deepEqual(create(storage).snapshot().published, ['2027-12-31']);

const deck = deckModule.create({ storage, random: () => 0 });
const before = storage.getItem(deckModule.key + '.challenge.v1');
deck.draw();
deck.dismiss();
deck.replay();
deck.dismiss();
deck.reset();
assert.equal(storage.getItem(deckModule.key + '.challenge.v1'), before);
const deckBefore = storage.getItem(deckModule.key);
challenge.mark('2027-06-01', true);
challenge.personalise('', '', false);
assert.equal(storage.getItem(deckModule.key), deckBefore);

const warnings = [];
const unreadable = { getItem() { throw Error('read'); }, setItem() { throw Error('must not write'); } };
const transient = create(unreadable, warnings);
transient.mark('2027-01-01', true);
assert.equal(warnings.length, 1);
assert.deepEqual(transient.snapshot().published, ['2027-01-01']);
const failing = create({ getItem() { return null; }, setItem() { throw Error('write'); } }, warnings);
failing.mark('2027-01-01', true);
assert.match(warnings[1], /memory only/);
const invalidStorage = memoryStorage();
invalidStorage.setItem(deckModule.key + '.challenge.v1', '{invalid');
const invalidWarnings = [];
create(invalidStorage, invalidWarnings);
assert.equal(invalidStorage.getItem(deckModule.key + '.challenge.v1'), '{invalid');
assert.match(invalidWarnings[0], /left untouched/);

console.log('PASS: Perth dates, boundaries, publication corrections, persistence, deck independence and storage failures.');
