'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const deckModule = require('./docs/deck.js');
const managedDeckModule = require('./docs/decks.js');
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
storage.setItem(deckModule.key + '.challenge.v1', JSON.stringify(challenge.snapshot()));
assert.equal(challenge.mark('2027-01-01', false), true);
assert.equal(challenge.mark('2027-01-01', false), true);
assert.deepEqual(create(storage).snapshot().published, ['2027-12-31']);

const deck = deckModule.create({ storage, random: () => 0 });
const before = create(storage).snapshot();
assert.deepEqual(before, {
  version: 1, name: 'A name', title: 'A title', showCounter: true, published: ['2027-12-31']
});
['draw', 'dismiss', 'replay', 'dismiss', 'reset'].forEach(operation => {
  deck[operation]();
  assert.deepEqual(create(storage).snapshot(), before);
});
const deckBefore = storage.getItem(deckModule.key);
challenge.mark('2027-06-01', true);
challenge.personalise('', '', false);
assert.equal(storage.getItem(deckModule.key), deckBefore);

const integratedStorage = memoryStorage();
const integratedChallenge = create(integratedStorage);
integratedChallenge.personalise('Creator', 'Challenge', true);
integratedChallenge.mark('2027-01-01', true);
integratedChallenge.mark('2027-01-02', true);
integratedChallenge.mark('2027-01-01', false);
const expectedChallenge = create(integratedStorage).snapshot();
assert.deepEqual(expectedChallenge, {
  version: 1, name: 'Creator', title: 'Challenge', showCounter: true, published: ['2027-01-02']
});
const managedDeck = managedDeckModule.create({ storage: integratedStorage, random: () => 0 });
assert.ok(managedDeck.createDeck('Music'));
assert.ok(managedDeck.savePrompt('', { category: 'Music', prompt: 'A prompt', hint: 'Music' }));
['draw', 'dismiss', 'replay', 'dismiss', 'reset'].forEach(operation => {
  assert.ok(managedDeck[operation]());
  assert.deepEqual(create(integratedStorage).snapshot(), expectedChallenge);
});
const managedBackup = managedDeck.exportJSON();
assert.deepEqual(Object.keys(JSON.parse(managedBackup)), ['version', 'active', 'nextDeck', 'nextPrompt', 'decks']);
assert.ok(managedDeck.previewImport(managedBackup));
assert.ok(managedDeck.importJSON(managedBackup));
assert.deepEqual(create(integratedStorage).snapshot(), expectedChallenge);
assert.deepEqual(managedDeckModule.create({ storage: integratedStorage }).configuration(), JSON.parse(managedBackup));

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

const shared = memoryStorage();
const first = create(shared);
const second = create(shared);
first.mark('2027-01-02', true);
second.personalise('Second tab', '', true);
assert.deepEqual(create(shared).snapshot().published, ['2027-01-02']);
second.mark('2027-01-03', true);
first.mark('2027-01-02', false);
second.personalise('Updated', '', true);
assert.deepEqual(create(shared).snapshot().published, ['2027-01-03']);
first.refresh();
assert.equal(first.snapshot().name, 'Updated');
assert.deepEqual(first.snapshot().published, ['2027-01-03']);

const legacy = memoryStorage();
legacy.setItem(deckModule.key + '.challenge.v1', JSON.stringify({
  version: 1, name: 'Legacy', title: '', showCounter: false, published: ['2027-02-01']
}));
const legacyFirst = create(legacy);
const legacySecond = create(legacy);
legacyFirst.mark('2027-02-01', false);
legacySecond.personalise('New', '', false);
assert.deepEqual(create(legacy).snapshot().published, []);

const backing = memoryStorage();
let failRead = false;
let failWrite = false;
const unreliable = {
  getItem(key) { if (failRead) throw Error('read'); return backing.getItem(key); },
  setItem(key, value) { if (failWrite) throw Error('write'); backing.setItem(key, value); }
};
const offline = create(unreliable);
const online = create(backing);
online.mark('2027-03-01', true);
failWrite = true;
offline.mark('2027-03-01', false);
offline.mark('2027-03-02', true);
offline.personalise('Unsaved', '', true);
online.mark('2027-03-03', true);
offline.refresh();
assert.deepEqual(offline.snapshot().published, ['2027-03-02', '2027-03-03']);
assert.equal(offline.snapshot().name, 'Unsaved');
failWrite = false;
offline.refresh();
assert.deepEqual(create(backing).snapshot().published, ['2027-03-02', '2027-03-03']);
assert.equal(create(backing).snapshot().name, 'Unsaved');
failRead = true;
offline.mark('2027-03-04', true);
online.mark('2027-03-05', true);
failRead = false;
offline.refresh();
assert.deepEqual(create(backing).snapshot().published, ['2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05']);

const interleaved = memoryStorage();
const originalSet = interleaved.setItem;
const interleavedFirst = create(interleaved);
const interleavedSecond = create(interleaved);
let interrupt = true;
interleaved.setItem = function (key, value) {
  if (interrupt && key.endsWith('.date.2027-04-01')) {
    interrupt = false;
    interleavedSecond.mark('2027-04-02', true);
  }
  originalSet(key, value);
};
interleavedFirst.mark('2027-04-01', true);
assert.deepEqual(create(interleaved).snapshot().published, ['2027-04-01', '2027-04-02']);

const html = fs.readFileSync(require('node:path').join(__dirname, 'docs/index.html'), 'utf8');
assert.match(html, /<input id='challenge-date' form='challenge-date-form'[^>]*type='date'/);
assert.match(html, /<form id='challenge-date-form'><\/form>/);
assert.match(html, /<input id='challenge-name' maxlength='120'/);
assert.match(html, /<input id='challenge-title' maxlength='120'/);
assert.doesNotMatch(html, /<button[^>]*formnovalidate[^>]*>Save settings/);
assert.match(html, /<div id='challenge-summary' hidden><p id='challenge-count'><\/p><\/div>\s*<button id='challenge-today'/);
assert.match(html, /\.playing [^{]*\.challenge-board\s*\{\s*display:\s*none;/);

function challengeUI(storage, today) {
  const elements = {};
  const listeners = {};
  function element(id) {
    if (!elements[id]) {
      elements[id] = {
        hidden: false, disabled: false, checked: false, value: '', textContent: '',
        addEventListener(type, listener) { this[type] = listener; },
        showModal() {}, close() {}
      };
    }
    return elements[id];
  }
  const api = { ...challengeModule, today: () => today };
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, 'docs/challenge-ui.js'), 'utf8'), {
    window: {
      DailyRiffChallenge: api, DailyRiffDeck: deckModule, localStorage: storage,
      addEventListener(type, listener) { listeners[type] = listener; }
    },
    document: { getElementById: element, addEventListener() {} },
    setInterval() {}
  });
  return { element, listeners };
}
const uiStorage = memoryStorage();
const ui = challengeUI(uiStorage, '2027-06-01');
assert.equal(ui.element('challenge-summary').hidden, true);
assert.equal(ui.element('challenge-today').disabled, false);
ui.element('challenge-today').click();
assert.equal(ui.element('challenge-today').disabled, true);
assert.deepEqual(create(uiStorage).snapshot().published, ['2027-06-01']);
ui.element('challenge-show').checked = true;
ui.element('challenge-form').submit({ preventDefault() {} });
assert.equal(ui.element('challenge-summary').hidden, false);
assert.equal(ui.element('challenge-today').disabled, true);
const nextDay = challengeUI(uiStorage, '2027-06-02');
assert.equal(nextDay.element('challenge-summary').hidden, false);
assert.equal(nextDay.element('challenge-today').disabled, false);
nextDay.element('challenge-today').click();
assert.deepEqual(create(uiStorage).snapshot().published, ['2027-06-01', '2027-06-02']);
ui.listeners.storage({ storageArea: uiStorage, key: deckModule.key + '.challenge.v1.date.2027-06-02' });
assert.match(ui.element('challenge-count').textContent, /2 days published/);
assert.equal(challengeUI(uiStorage, '2028-01-01').element('challenge-today').disabled, true);

console.log('PASS: Perth dates, boundaries, publication corrections, persistence, deck independence and storage failures.');
