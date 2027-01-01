(function (root) {
  'use strict';

  var prompts = Object.freeze([
    ['Curiosity', 'Something I recently discovered'],
    ['Reflection', 'Something I changed my mind about'],
    ['Courage', "Something I'm afraid to try"],
    ['Perspective', "A hill I'll die on"],
    ['Growth', 'A small victory'],
    ['Curiosity', "Something I'm building"],
    ['Reflection', 'Advice to my younger self'],
    ['Courage', 'Where I feel like an imposter'],
    ['Perspective', 'Something people misunderstand'],
    ['Connection', 'Someone worth celebrating'],
    ['Playfulness', "Something I'm hilariously bad at"],
    ['Growth', "A habit I'm trying to change"],
    ['Reflection', 'A mistake worth sharing'],
    ['Curiosity', "A question I can't answer yet"],
    ['Courage', "Something I've been putting off"],
    ['Perspective', 'An overrated piece of advice'],
    ['Connection', 'Someone who changed my perspective'],
    ['Playfulness', 'A completely irrational enthusiasm'],
    ['Growth', "Something I'm proud of"],
    ['Curiosity', 'A rabbit hole I fell into'],
    ['Perspective', 'Something we take for granted'],
    ['Reflection', 'A lesson learned the hard way'],
    ['Courage', "What I'd do if I felt ready"],
    ['Connection', "Something I'm grateful for"],
    ['Playfulness', 'My most unnecessary purchase']
  ].map(function (item, index) {
    return Object.freeze({ id: 'p' + String(index + 1).padStart(2, '0'), category: item[0], prompt: item[1] });
  }));
  var byId = Object.create(null);
  prompts.forEach(function (item) { byId[item.id] = item; });
  var key = 'the-daily-riff.preview.snapshot.v1';
  var writeWarning = 'Storage failed. Changes are in memory only and reloading may lose them.';

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function integer(value) {
    return Number.isInteger(value) && value >= 0;
  }
  function valid(snapshot) {
    if (!snapshot || snapshot.version !== 1 || !integer(snapshot.cycle) || !Array.isArray(snapshot.history)) return false;
    var lastCycle = 0;
    var seen = Object.create(null);
    for (var i = 0; i < snapshot.history.length; i += 1) {
      var entry = snapshot.history[i];
      if (!entry || typeof entry.id !== 'string' || !byId[entry.id] || !integer(entry.cycle) || entry.cycle > snapshot.cycle || entry.cycle < lastCycle) return false;
      var unique = entry.cycle + ':' + entry.id;
      if (seen[unique]) return false;
      seen[unique] = true;
      lastCycle = entry.cycle;
    }
    var pending = snapshot.pending;
    if (pending === null) return true;
    if (!pending || !integer(pending.index) || pending.index >= snapshot.history.length) return false;
    if (pending.mode === 'replay') return true;
    return pending.mode === 'draw' && pending.index === snapshot.history.length - 1 && snapshot.history[pending.index].cycle === snapshot.cycle;
  }

  function create(options) {
    options = options || {};
    var storage = options.storage || null;
    var warn = typeof options.warn === 'function' ? options.warn : function () {};
    var random = typeof options.random === 'function' ? options.random : Math.random;
    var state = { version: 1, cycle: 0, history: [], pending: null };

    function persist() {
      if (!storage) return;
      try {
        storage.setItem(key, JSON.stringify(state));
      } catch (error) {
        warn(writeWarning);
      }
    }
    function load() {
      if (!storage) {
        warn('Browser storage is unavailable. Reloading may lose changes.');
        return;
      }
      var raw;
      try {
        raw = storage.getItem(key);
      } catch (error) {
        // Never write over history that could not be read.
        storage = null;
        warn('Saved history could not be read and was left untouched. Reloading may lose new changes.');
        return;
      }
      if (raw === null) return;
      var stored = null;
      try {
        stored = JSON.parse(raw);
      } catch (error) {
        stored = null;
      }
      if (valid(stored)) {
        state = copy(stored);
        return;
      }
      warn('Saved history is invalid and was left untouched. The next draw or confirmed reset will replace it.');
    }
    function save(next) {
      state = next;
      persist();
    }
    function usedAt(index) {
      var target = index === undefined ? null : state.history[index];
      var cycle = target ? target.cycle : state.cycle;
      var end = target ? index : state.history.length;
      return state.history.slice(0, end).filter(function (entry) { return entry.cycle === cycle; }).map(function (entry) { return entry.id; });
    }
    function eligible(index) {
      if (index !== undefined && !state.history[index]) return [];
      var used = usedAt(index);
      return prompts.filter(function (item) { return used.indexOf(item.id) === -1; });
    }
    function recordAt(index) {
      var entry = state.history[index];
      if (!entry) return null;
      var item = byId[entry.id];
      return { id: item.id, category: item.category, prompt: item.prompt, cycle: entry.cycle };
    }
    function result(index) {
      return { index: index, record: recordAt(index), remainingBefore: 25 - usedAt(index).length };
    }

    load();

    return {
      snapshot: function () { return copy(state); },
      remaining: function () { return eligible().length; },
      eligible: function (index) { return eligible(index).map(copy); },
      remainingBefore: function (index) { return state.history[index] ? 25 - usedAt(index).length : 0; },
      view: function () {
        var used = usedAt(state.pending ? state.pending.index : undefined);
        return { used: used, remaining: 25 - used.length };
      },
      recordAt: recordAt,
      draw: function () {
        var choices = eligible();
        if (state.pending || choices.length === 0) return null;
        var sample = Number(random());
        if (!Number.isFinite(sample)) sample = 0;
        var chosen = choices[Math.min(choices.length - 1, Math.max(0, Math.floor(sample * choices.length)))];
        var next = copy(state);
        next.history.push({ id: chosen.id, cycle: state.cycle });
        next.pending = { index: next.history.length - 1, mode: 'draw' };
        save(next);
        return result(next.pending.index);
      },
      replay: function (index) {
        if (state.pending || state.history.length === 0) return null;
        if (index === undefined || index === null) index = state.history.length - 1;
        if (!integer(index) || index >= state.history.length) return null;
        var next = copy(state);
        next.pending = { index: index, mode: 'replay' };
        save(next);
        return result(index);
      },
      dismiss: function () {
        if (!state.pending) return false;
        var next = copy(state);
        next.pending = null;
        save(next);
        return true;
      },
      reset: function () {
        var next = copy(state);
        next.cycle += 1;
        next.pending = null;
        save(next);
        return copy(state);
      }
    };
  }

  var api = { prompts: prompts, key: key, create: create, validate: valid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.DailyRiffDeck = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
