(function (root) {
  'use strict';

  var base = root.DailyRiffDeck || (typeof require === 'function' && require('./deck.js'));
  var key = base.key + '.decks.v1';
  var hints = 'Find Shift Dare Hill Win Build Advice Doubt Myth Hero Flop Habit Oops Why Later Hype Who Joy Pride Dive Basics Learn Ready Gift Buy'.split(' ');
  var starter = base.prompts.map(function (item, index) {
    return { id: item.id, category: item.category, prompt: item.prompt, hint: hints[index], enabled: true };
  });
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function integer(value) { return Number.isSafeInteger(value) && value >= 0; }
  function text(value, max) { return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max; }
  function keys(value, expected) {
    return value && typeof value === 'object' && !Array.isArray(value) &&
      Object.keys(value).length === expected.length && expected.every(function (key) { return Object.prototype.hasOwnProperty.call(value, key); });
  }
  function blank() {
    return { version: 1, active: 'starter', nextDeck: 1, nextPrompt: 1, decks: [
      { id: 'starter', name: 'The Original Deck', prompts: copy(starter), cycle: 0, history: [], pending: null }
    ] };
  }
  function valid(data) {
    if (!keys(data, ['version', 'active', 'nextDeck', 'nextPrompt', 'decks']) || data.version !== 1 || !integer(data.nextDeck) || data.nextDeck < 1 || !integer(data.nextPrompt) || data.nextPrompt < 1 ||
        !Array.isArray(data.decks) || !data.decks.length || typeof data.active !== 'string') return false;
    var deckIds = Object.create(null);
    var foundStarter = false;
    for (var d = 0; d < data.decks.length; d += 1) {
      var deck = data.decks[d];
      if (!keys(deck, ['id', 'name', 'prompts', 'cycle', 'history', 'pending']) || typeof deck.id !== 'string' || deckIds[deck.id] || !text(deck.name, 40) ||
          !integer(deck.cycle) || !Array.isArray(deck.prompts) || deck.prompts.length > 25 ||
          !Array.isArray(deck.history)) return false;
      if (deck.id === 'starter') {
        foundStarter = true;
        if (deck.name !== 'The Original Deck' || deck.prompts.length !== starter.length ||
            deck.prompts.some(function (item, index) {
              return !item || Object.keys(starter[index]).some(function (key) { return item[key] !== starter[index][key]; });
            })) return false;
      } else if (!/^d[1-9]\d*$/.test(deck.id) || Number(deck.id.slice(1)) >= data.nextDeck) return false;
      deckIds[deck.id] = true;
      var promptIds = Object.create(null);
      for (var p = 0; p < deck.prompts.length; p += 1) {
        var item = deck.prompts[p];
        if (!keys(item, ['id', 'category', 'prompt', 'hint', 'enabled']) || typeof item.id !== 'string' || promptIds[item.id] || !text(item.category, 40) ||
            !text(item.prompt, 200) || !text(item.hint, 10) || typeof item.enabled !== 'boolean') return false;
        if (deck.id !== 'starter' && (!/^c[1-9]\d*$/.test(item.id) || Number(item.id.slice(1)) >= data.nextPrompt)) return false;
        promptIds[item.id] = true;
      }
      var seen = Object.create(null);
      var lastCycle = 0;
      var cycleDraws = 0;
      for (var h = 0; h < deck.history.length; h += 1) {
        var entry = deck.history[h];
        var entryKeys = ['id', 'category', 'prompt', 'hint', 'cycle', 'remainingBefore'];
        if (entry && Object.prototype.hasOwnProperty.call(entry, 'board')) entryKeys.push('board');
        if (!keys(entry, entryKeys) || typeof entry.id !== 'string' || !text(entry.category, 40) || !text(entry.prompt, 200) ||
            !text(entry.hint, 10) || !integer(entry.cycle) || entry.cycle < lastCycle || entry.cycle > deck.cycle ||
            !integer(entry.remainingBefore) || entry.remainingBefore < 1 || entry.remainingBefore > 25 ||
            seen[entry.cycle + ':' + entry.id]) return false;
        if (deck.id === 'starter' ? !starter.some(function (item) { return item.id === entry.id; }) :
            (!/^c[1-9]\d*$/.test(entry.id) || Number(entry.id.slice(1)) >= data.nextPrompt)) return false;
        if (entry.cycle !== lastCycle) cycleDraws = 0;
        if (deck.id === 'starter' ? entry.remainingBefore !== starter.length - cycleDraws :
            entry.remainingBefore > data.nextPrompt - 1 - cycleDraws) return false;
        if (entry.board !== undefined) {
          if (!Array.isArray(entry.board) || !entry.board.length || entry.board.length > 25) return false;
          var boardIds = Object.create(null);
          for (var b = 0; b < entry.board.length; b += 1) {
            var tile = entry.board[b];
            if (!keys(tile, ['id', 'hint', 'used']) || typeof tile.id !== 'string' || boardIds[tile.id] ||
                !text(tile.hint, 10) || typeof tile.used !== 'boolean' || tile.used !== !!seen[entry.cycle + ':' + tile.id]) return false;
            if (deck.id === 'starter' ? !starter.some(function (item) { return item.id === tile.id; }) :
                (!/^c[1-9]\d*$/.test(tile.id) || Number(tile.id.slice(1)) >= data.nextPrompt)) return false;
            boardIds[tile.id] = true;
          }
          var winner = entry.board.filter(function (tile) { return tile.id === entry.id; })[0];
          if (!winner || winner.used || winner.hint !== entry.hint ||
              entry.board.filter(function (tile) { return !tile.used; }).length !== entry.remainingBefore) return false;
        }
        seen[entry.cycle + ':' + entry.id] = true;
        cycleDraws += 1;
        lastCycle = entry.cycle;
      }
      if (deck.pending !== null) {
        var pending = deck.pending;
        if (deck.id !== data.active || !keys(pending, ['index', 'mode']) || !integer(pending.index) || pending.index >= deck.history.length ||
            (pending.mode !== 'draw' && pending.mode !== 'replay') ||
            (pending.mode === 'draw' && (pending.index !== deck.history.length - 1 || deck.history[pending.index].cycle !== deck.cycle))) return false;
      }
    }
    return foundStarter && !!deckIds[data.active];
  }
  function create(options) {
    options = options || {};
    var storage = options.storage || null;
    var warn = options.warn || function () {};
    var recovered = options.recovered || function () {};
    var random = options.random || Math.random;
    var state = blank();
    var writable = !!storage;
    function load() {
      if (!storage) { warn('Browser storage is unavailable. Reloading may lose changes.'); return; }
      try {
        var raw = storage.getItem(key);
        if (raw !== null) {
          var parsed = JSON.parse(raw);
          if (!valid(parsed)) throw new Error('invalid managed data');
          state = parsed;
          return;
        }
        raw = storage.getItem(base.key);
        if (raw === null) return;
        var legacy = JSON.parse(raw);
        if (!base.validate(legacy)) throw new Error('invalid legacy data');
        var migrated = blank();
        var target = migrated.decks[0];
        target.cycle = legacy.cycle;
        target.pending = legacy.pending;
        target.history = legacy.history.map(function (entry, index) {
          var item = starter.filter(function (prompt) { return prompt.id === entry.id; })[0];
          return { id: item.id, category: item.category, prompt: item.prompt, hint: item.hint, cycle: entry.cycle,
            remainingBefore: 25 - legacy.history.slice(0, index).filter(function (previous) { return previous.cycle === entry.cycle; }).length };
        });
        if (!valid(migrated)) throw new Error('invalid migrated data');
        state = migrated;
      } catch (error) {
        writable = false;
        warn('Saved deck data could not be read or is invalid and was left untouched. Changes are in memory only.');
      }
    }
    function save(next) {
      state = next;
      if (!writable) return;
      try { storage.setItem(key, JSON.stringify(state)); }
      catch (error) { warn('Storage failed. Changes are in memory only and reloading may lose them.'); }
    }
    function active(data) { return data.decks.filter(function (item) { return item.id === data.active; })[0]; }
    function used(deck, index) {
      var entry = index === undefined ? null : deck.history[index];
      var cycle = entry ? entry.cycle : deck.cycle;
      return deck.history.slice(0, entry ? index : deck.history.length).filter(function (item) { return item.cycle === cycle; }).map(function (item) { return item.id; });
    }
    function eligible(deck) {
      var ids = used(deck);
      return deck.prompts.filter(function (item) { return item.enabled && ids.indexOf(item.id) === -1; });
    }
    function record(entry) { return entry && { id: entry.id, category: entry.category, prompt: entry.prompt, hint: entry.hint, cycle: entry.cycle }; }
    function result(deck, index) { return { index: index, record: record(deck.history[index]), remainingBefore: deck.history[index].remainingBefore }; }
    function fields(input) {
      return input && text(input.category, 40) && text(input.prompt, 200) && text(input.hint, 10);
    }
    load();
    return {
      snapshot: function () { return copy(active(state)); },
      configuration: function () { return copy(state); },
      remaining: function () { return eligible(active(state)).length; },
      view: function () {
        var deck = active(state);
        var entry = deck.pending && deck.history[deck.pending.index];
        return { used: entry && entry.board ? entry.board.filter(function (tile) { return tile.used; }).map(function (tile) { return tile.id; }) :
            used(deck, deck.pending ? deck.pending.index : undefined),
          remaining: deck.pending ? deck.history[deck.pending.index].remainingBefore : eligible(deck).length };
      },
      boardAt: function (index) {
        var entry = active(state).history[index];
        return entry && entry.board ? copy(entry.board) : null;
      },
      recordAt: function (index) { return record(active(state).history[index]) || null; },
      draw: function () {
        var current = active(state);
        var choices = eligible(current);
        if (current.pending || !choices.length) return null;
        var sample = Number(random());
        if (!Number.isFinite(sample)) sample = 0;
        var item = choices[Math.min(choices.length - 1, Math.max(0, Math.floor(sample * choices.length)))];
        var next = copy(state);
        var deck = active(next);
        var usedIds = used(deck);
        var board = deck.prompts.filter(function (prompt) { return prompt.enabled; }).map(function (prompt) {
          return { id: prompt.id, hint: prompt.hint, used: usedIds.indexOf(prompt.id) !== -1 };
        });
        deck.history.push({ id: item.id, category: item.category, prompt: item.prompt, hint: item.hint, cycle: deck.cycle, remainingBefore: choices.length, board: board });
        deck.pending = { index: deck.history.length - 1, mode: 'draw' };
        save(next);
        return result(deck, deck.pending.index);
      },
      replay: function (index) {
        var deck = active(state);
        if (deck.pending || !deck.history.length) return null;
        if (index === undefined || index === null) index = deck.history.length - 1;
        if (!integer(index) || index >= deck.history.length) return null;
        var next = copy(state);
        deck = active(next);
        deck.pending = { index: index, mode: 'replay' };
        save(next);
        return result(deck, index);
      },
      dismiss: function () {
        if (!active(state).pending) return false;
        var next = copy(state); active(next).pending = null; save(next); return true;
      },
      reset: function () {
        if (!integer(active(state).cycle + 1)) {
          warn('The cycle limit has been reached. Reset was not applied; export a backup to preserve your history.');
          return false;
        }
        var next = copy(state); active(next).cycle += 1; active(next).pending = null; save(next);
        return true;
      },
      createDeck: function (name) {
        if (active(state).pending || !text(name, 40) || !Number.isSafeInteger(state.nextDeck + 1)) return false;
        var next = copy(state);
        var id = 'd' + next.nextDeck++;
        next.decks.push({ id: id, name: name, prompts: [], cycle: 0, history: [], pending: null });
        next.active = id; save(next); return true;
      },
      switchDeck: function (id) {
        if (active(state).pending || !state.decks.some(function (item) { return item.id === id; })) return false;
        var next = copy(state); next.active = id; save(next); return true;
      },
      savePrompt: function (id, input) {
        var current = active(state);
        if (current.id === 'starter' || current.pending || !fields(input)) return false;
        var existing = current.prompts.filter(function (item) { return item.id === id; })[0];
        if ((id && !existing) || (!id && (current.prompts.length >= 25 || !Number.isSafeInteger(state.nextPrompt + 1)))) return false;
        var next = copy(state); var deck = active(next);
        var item = id ? deck.prompts.filter(function (prompt) { return prompt.id === id; })[0] :
          { id: 'c' + next.nextPrompt++, enabled: true };
        item.category = input.category; item.prompt = input.prompt; item.hint = input.hint;
        if (!id) deck.prompts.push(item);
        save(next); return true;
      },
      enablePrompt: function (id, enabled) {
        var next = copy(state); var deck = active(next);
        var item = deck.prompts.filter(function (prompt) { return prompt.id === id; })[0];
        if (deck.id === 'starter' || deck.pending || !item || typeof enabled !== 'boolean') return false;
        item.enabled = enabled; save(next); return true;
      },
      removePrompt: function (id) {
        var next = copy(state); var deck = active(next);
        var index = deck.prompts.findIndex(function (item) { return item.id === id; });
        if (deck.id === 'starter' || deck.pending || index < 0) return false;
        deck.prompts.splice(index, 1); save(next); return true;
      },
      exportJSON: function () { return JSON.stringify(state, null, 2); },
      previewImport: function (raw) {
        try {
          var parsed = JSON.parse(raw);
          if (!valid(parsed)) return null;
          return { decks: parsed.decks.length, prompts: parsed.decks.reduce(function (sum, deck) { return sum + deck.prompts.length; }, 0),
            draws: parsed.decks.reduce(function (sum, deck) { return sum + deck.history.length; }, 0) };
        } catch (error) { return null; }
      },
      importJSON: function (raw) {
        if (!storage || !this.previewImport(raw)) return false;
        var next = JSON.parse(raw);
        try { storage.setItem(key, JSON.stringify(next)); }
        catch (error) { warn('Import failed: saved data was not replaced.'); return false; }
        state = next; writable = true; recovered(); return true;
      }
    };
  }
  var api = { key: key, create: create, validate: valid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DailyRiffDecks = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
