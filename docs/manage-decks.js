(function (root) {
  'use strict';
  function init(deck, changed) {
    var dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'manage-title');
    dialog.innerHTML = "<h2 id='manage-title'>Manage decks</h2>" +
      "<p>The Original Deck stays unchanged. Create a themed deck to add up to 25 prompts, including disabled prompts. Hints fit up to 10 characters on the board.</p>" +
      "<div class='manage-fields'><label>Current deck<select id='manage-select'></select></label>" +
      "<label>New deck name<input id='manage-name' maxlength='40'></label><button type='button' id='manage-create'>Create deck</button></div>" +
      "<h3>Prompts</h3><div id='manage-list' class='manage-list'></div>" +
      "<form id='manage-form' class='manage-fields'><input type='hidden' id='manage-id'>" +
      "<label>Category<input id='manage-category' maxlength='40' required></label>" +
      "<label>Prompt<input id='manage-prompt' maxlength='200' required></label>" +
      "<label>Board hint<input id='manage-hint' maxlength='10' required></label>" +
      "<button type='submit'>Save prompt</button><button type='button' id='manage-cancel'>Cancel editing</button></form>" +
      "<h3>Backup and restore</h3><p>Backups contain decks and draw history only, not profile or publication data. Import replaces all decks and history; it does not merge.</p>" +
      "<button type='button' id='manage-export'>Export backup</button>" +
      "<div class='manage-fields'><label>Choose a backup JSON file<input type='file' id='manage-file' accept='.json,application/json'></label></div>" +
      "<p id='manage-preview' role='status'></p><button type='button' id='manage-import' disabled>Confirm replacement</button>" +
      "<p id='manage-message' role='alert'></p><div class='dialog-actions'><button type='button' id='manage-close'>Close</button></div>";
    document.body.appendChild(dialog);
    function el(id) { return dialog.querySelector('#manage-' + id); }
    var importRaw = null;
    var fileVersion = 0;
    function message(value) { el('message').textContent = value; }
    function clearForm() { el('form').reset(); el('id').value = ''; }
    function showPreview() {
      if (!importRaw) return;
      var incoming = JSON.parse(importRaw);
      var current = deck.configuration();
      function summary(data) {
        return data.decks.length + ' decks (' + data.decks.map(function (item) { return item.name; }).join(', ') + '), ' +
          data.decks.reduce(function (sum, item) { return sum + item.prompts.length; }, 0) + ' prompts and ' +
          data.decks.reduce(function (sum, item) { return sum + item.history.length; }, 0) + ' draws';
      }
      el('preview').textContent = 'Current: ' + summary(current) + '. Replacement: ' + summary(incoming) + '.';
    }
    function action(label, item, callback) {
      var button = document.createElement('button');
      button.type = 'button'; button.textContent = label;
      button.setAttribute('aria-label', label + ': ' + item.prompt);
      button.addEventListener('click', callback);
      return button;
    }
    function render(focus) {
      var config = deck.configuration();
      var current = deck.snapshot();
      var select = el('select');
      select.textContent = '';
      config.decks.forEach(function (item) {
        var option = document.createElement('option');
        option.value = item.id; option.textContent = item.name; select.appendChild(option);
      });
      select.value = config.active;
      el('form').hidden = current.id === 'starter';
      var list = el('list');
      list.textContent = '';
      if (!current.prompts.length) list.textContent = 'This deck has no prompts. Add one to draw.';
      current.prompts.forEach(function (item, index) {
        var row = document.createElement('div');
        row.className = 'manage-item';
        var description = document.createElement('div');
        description.textContent = item.hint + ' · ' + item.category + ' · ' + item.prompt + (item.enabled ? '' : ' (disabled)');
        row.appendChild(description);
        if (current.id !== 'starter') {
          row.appendChild(action('Edit', item, function () {
            el('id').value = item.id; el('category').value = item.category;
            el('prompt').value = item.prompt; el('hint').value = item.hint; el('category').focus();
          }));
          row.appendChild(action(item.enabled ? 'Disable' : 'Re-enable', item, function () {
            deck.enablePrompt(item.id, !item.enabled); clearForm(); render({ index: index }); changed();
          }));
          row.appendChild(action('Remove', item, function () {
            if (!root.confirm('Remove this prompt? Past draws remain in history.')) return;
            deck.removePrompt(item.id); clearForm(); render({ index: index }); changed();
          }));
        }
        list.appendChild(row);
      });
      showPreview();
      changed();
      if (focus) {
        var rows = list.querySelectorAll('.manage-item');
        var row = rows[Math.min(focus.index, rows.length - 1)];
        (row ? row.querySelectorAll('button')[1] : el('category')).focus();
      }
    }
    document.getElementById('manage-open').addEventListener('click', function () {
      message(''); clearForm(); render(); dialog.showModal();
    });
    el('close').addEventListener('click', function () { dialog.close(); });
    el('select').addEventListener('change', function () {
      deck.switchDeck(this.value); clearForm(); message(''); render();
    });
    el('create').addEventListener('click', function () {
      if (!deck.createDeck(el('name').value.trim())) { message('Enter a deck name of 1–40 characters.'); return; }
      el('name').value = ''; clearForm(); message('Deck created. Add a prompt to begin.'); render();
    });
    el('form').addEventListener('submit', function (event) {
      event.preventDefault();
      var input = { category: el('category').value.trim(), prompt: el('prompt').value.trim(), hint: el('hint').value.trim() };
      if (!deck.savePrompt(el('id').value, input)) { message('Enter a category, prompt and hint. A deck can contain at most 25 prompts.'); return; }
      clearForm(); message('Prompt saved.'); render();
    });
    el('cancel').addEventListener('click', clearForm);
    el('export').addEventListener('click', function () {
      var url = URL.createObjectURL(new Blob([deck.exportJSON()], { type: 'application/json' }));
      var link = document.createElement('a');
      link.href = url; link.download = 'daily-riff-decks.json'; link.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    el('file').addEventListener('change', function () {
      var file = this.files[0];
      var version = ++fileVersion;
      importRaw = null; el('import').disabled = true; el('preview').textContent = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        if (version !== fileVersion) return;
        var preview = deck.previewImport(reader.result);
        if (!preview) { el('preview').textContent = 'Invalid backup. No data was changed.'; return; }
        importRaw = reader.result;
        showPreview();
        el('import').disabled = false;
      };
      reader.onerror = function () { if (version === fileVersion) el('preview').textContent = 'Could not read the file. No data was changed.'; };
      reader.readAsText(file);
    });
    el('import').addEventListener('click', function () {
      if (!importRaw || !root.confirm('Replace all current decks and draw history with this backup?')) return;
      if (!deck.importJSON(importRaw)) { message('Import failed. Existing data was not replaced.'); return; }
      importRaw = null; fileVersion += 1; el('file').value = ''; el('import').disabled = true; el('preview').textContent = '';
      clearForm(); dialog.close(); changed();
    });
  }
  root.DailyRiffManageDecks = { init: init };
}(window));
