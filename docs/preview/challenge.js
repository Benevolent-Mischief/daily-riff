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
    var pendingSettings = null;
    var pendingDates = Object.create(null);
    var lastWarning = '';
    function copy() { return JSON.parse(JSON.stringify(state)); }
    function warning(message) {
      if (message !== lastWarning) warn(message);
      lastWarning = message;
    }
    function refresh() {
      if (!storage) return;
      try {
        var raw = storage.getItem(key);
        var invalid = false;
        var next = { version: 1, name: '', title: '', showCounter: false, published: [] };
        if (raw !== null) {
          var parsed;
          try { parsed = JSON.parse(raw); } catch (error) { parsed = null; }
          if (valid(parsed)) next = parsed;
          else {
            invalid = true;
            warning('Saved challenge data is invalid and was left untouched.');
          }
        }
        var settings = storage.getItem(key + '.settings');
        if (settings !== null) {
          try { settings = JSON.parse(settings); } catch (error) { settings = null; }
          if (settings && valid({ version: 1, name: settings.name, title: settings.title, showCounter: settings.showCounter, published: [] })) {
            next.name = settings.name;
            next.title = settings.title;
            next.showCounter = settings.showCounter;
          }
        }
        for (var time = start; time <= end; time += dayMs) {
          var date = new Date(time).toISOString().slice(0, 10);
          var value = storage.getItem(key + '.date.' + date);
          var index = next.published.indexOf(date);
          if (value === '1' && index === -1) next.published.push(date);
          if (value === '0' && index !== -1) next.published.splice(index, 1);
        }
        if (pendingSettings) {
          next.name = pendingSettings.name;
          next.title = pendingSettings.title;
          next.showCounter = pendingSettings.showCounter;
        }
        Object.keys(pendingDates).forEach(function (date) {
          var index = next.published.indexOf(date);
          if (pendingDates[date] && index === -1) next.published.push(date);
          if (!pendingDates[date] && index !== -1) next.published.splice(index, 1);
        });
        next.published.sort();
        state = next;
      } catch (error) {
        warning('Saved challenge data could not be read and was left untouched. Changes are in memory only.');
        return;
      }
      try {
        if (pendingSettings) {
          storage.setItem(key + '.settings', JSON.stringify(pendingSettings));
          pendingSettings = null;
        }
        Object.keys(pendingDates).forEach(function (date) {
          storage.setItem(key + '.date.' + date, pendingDates[date] ? '1' : '0');
          delete pendingDates[date];
        });
        if (!invalid) warning('');
      } catch (error) {
        warning('Challenge changes are in memory only. Reloading may lose them.');
      }
    }
    if (!storage) warning('Challenge storage is unavailable. Reloading may lose changes.');
    else refresh();
    return {
      snapshot: copy,
      refresh: refresh,
      personalise: function (name, title, showCounter) {
        if (typeof name !== 'string' || name.length > 120 || typeof title !== 'string' || title.length > 120 || typeof showCounter !== 'boolean') return false;
        state.name = name;
        state.title = title;
        state.showCounter = showCounter;
        pendingSettings = { name: name, title: title, showCounter: showCounter };
        refresh();
        return true;
      },
      mark: function (date, published) {
        if (day(date) === null || typeof published !== 'boolean') return false;
        var index = state.published.indexOf(date);
        if (published && index === -1) state.published.push(date);
        else if (!published && index !== -1) state.published.splice(index, 1);
        state.published.sort();
        pendingDates[date] = published;
        refresh();
        return true;
      }
    };
  }
  var api = { today: today, day: day, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.DailyRiffChallenge = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
