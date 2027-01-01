(function () {
  'use strict';
  function byId(id) { return document.getElementById(id); }
  var api = window.DailyRiffChallenge;
  var dialog = byId('challenge-dialog');
  var warning = '';
  var storage;
  try { storage = window.localStorage; } catch (error) { storage = null; }
  var challenge = api.create({
    storage: storage,
    deckKey: window.DailyRiffDeck.key,
    warn: function (message) {
      warning = message;
      byId('challenge-warning').textContent = message;
      byId('challenge-dialog-warning').textContent = message;
    }
  });
  function paint() {
    var state = challenge.snapshot();
    var date = api.today();
    var number = api.day(date);
    var marked = state.published.indexOf(date) !== -1;
    byId('challenge-personal').textContent = [state.name, state.title].filter(Boolean).join(' · ');
    byId('challenge-summary').hidden = !state.showCounter;
    byId('challenge-count').textContent = (number === null ? 'Outside the 2027 challenge' : 'Challenge day ' + number + ' of 365') +
      ' · ' + state.published.length + (state.published.length === 1 ? ' day published' : ' days published');
    byId('challenge-dates').textContent = state.published.length ? state.published.join(', ') : 'None yet.';
    byId('challenge-today').disabled = number === null || marked;
    byId('challenge-today').textContent = marked ? 'Today marked published' : 'Mark today published';
    byId('challenge-warning').textContent = warning;
    byId('challenge-dialog-warning').textContent = warning;
  }
  byId('challenge-open').addEventListener('click', function () {
    var state = challenge.snapshot();
    byId('challenge-name').value = state.name;
    byId('challenge-title').value = state.title;
    byId('challenge-show').checked = state.showCounter;
    var date = api.today();
    byId('challenge-date').value = api.day(date) === null ? '' : date;
    byId('challenge-result').textContent = '';
    paint();
    dialog.showModal();
  });
  byId('challenge-form').addEventListener('submit', function (event) {
    event.preventDefault();
    challenge.personalise(byId('challenge-name').value, byId('challenge-title').value, byId('challenge-show').checked);
    paint();
    dialog.close();
  });
  byId('challenge-date-form').addEventListener('submit', function (event) { event.preventDefault(); });
  byId('challenge-close').addEventListener('click', function () { dialog.close(); });
  byId('challenge-today').addEventListener('click', function () {
    challenge.mark(api.today(), true);
    paint();
  });
  function correct(published) {
    var date = byId('challenge-date').value;
    if (!challenge.mark(date, published)) {
      byId('challenge-result').textContent = 'Choose a valid date in 2027.';
      return;
    }
    byId('challenge-result').textContent = date + (published ? ' marked published.' : ' removed from published days.');
    paint();
  }
  byId('challenge-mark').addEventListener('click', function () { correct(true); });
  byId('challenge-unmark').addEventListener('click', function () { correct(false); });
  function refresh() {
    challenge.refresh();
    paint();
  }
  window.addEventListener('storage', function (event) {
    if (event.storageArea === storage && (event.key === null || event.key.indexOf(window.DailyRiffDeck.key + '.challenge.v1') === 0)) refresh();
  });
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  setInterval(paint, 60000);
  paint();
}());
