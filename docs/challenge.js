(function (root) {
  'use strict';

  var start = Date.UTC(2027, 0, 1);
  var end = Date.UTC(2027, 11, 31);
  var dayMs = 86400000;
  var formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Perth', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function today(now) {
    var parts = formatter.formatToParts(now || new Date());
    function part(type) { return parts.filter(function (item) { return item.type === type; })[0].value; }
    return part('year') + '-' + part('month') + '-' + part('day');
  }
  function day(date) {
    if (typeof date !== 'string' || !/^2027-\d\d-\d\d$/.test(date)) return null;
    var time = Date.parse(date + 'T00:00:00Z');
    if (!Number.isFinite(time) || time < start || time > end || new Date(time).toISOString().slice(0, 10) !== date) return null;
    return (time - start) / dayMs + 1;
  }
  function valid(value) {
    return value && value.version === 1 && typeof value.name === 'string' && value.name.length <= 120 &&
      typeof value.title === 'string' && value.title.length <= 120 && typeof value.showCounter === 'boolean' &&
      Array.isArray(value.published) && value.published.every(function (date, index) {
        return day(date) !== null && value.published.indexOf(date) === index;
      });
  }
  function create(options) {
    var storage = options.storage;
    var key = options.deckKey + '.challenge.v1';
    var warn = options.warn || function () {};
    var state = { version: 1, name: '', title: '', showCounter: false, published: [] };
    function copy() { return JSON.parse(JSON.stringify(state)); }
    function save() {
      if (!storage) return;
      try { storage.setItem(key, JSON.stringify(state)); }
      catch (error) { warn('Challenge changes are in memory only. Reloading may lose them.'); }
    }
    if (!storage) {
      warn('Challenge storage is unavailable. Reloading may lose changes.');
    } else {
      try {
        var raw = storage.getItem(key);
        if (raw !== null) {
          var parsed;
          try { parsed = JSON.parse(raw); } catch (error) { parsed = null; }
          if (valid(parsed)) state = parsed;
          else warn('Saved challenge data is invalid and was left untouched. Saving a change will replace it.');
        }
      } catch (error) {
        storage = null;
        warn('Saved challenge data could not be read and was left untouched. Changes are in memory only.');
      }
    }
    return {
      snapshot: copy,
      personalise: function (name, title, showCounter) {
        if (typeof name !== 'string' || name.length > 120 || typeof title !== 'string' || title.length > 120 || typeof showCounter !== 'boolean') return false;
        state.name = name;
        state.title = title;
        state.showCounter = showCounter;
        save();
        return true;
      },
      mark: function (date, published) {
        if (day(date) === null || typeof published !== 'boolean') return false;
        var index = state.published.indexOf(date);
        if (published && index === -1) state.published.push(date);
        else if (!published && index !== -1) state.published.splice(index, 1);
        else return true;
        state.published.sort();
        save();
        return true;
      }
    };
  }
  var api = { today: today, day: day, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.DailyRiffChallenge = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
