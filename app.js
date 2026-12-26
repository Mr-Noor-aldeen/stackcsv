(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  var SAMPLE = [
    { name: 'january.csv', text: 'name,city,orders\nAna,Lisbon,12\nBen,Berlin,7' },
    { name: 'february.csv', text: 'city,name,orders\nMilan,Cara,19\nRome,Dan,4' },
    { name: 'march.csv', text: 'name,city,orders,note\nAna,Lisbon,3,returning' }
  ];

  var state = { files: [], output: null, name: 'stacked.csv' };

  function toCSV(rows) {
    return '\uFEFF' + rows.map(function (row) {
      return row.map(function (cell) {
        var s = String(cell == null ? '' : cell);
        return /[",\r\n]/.test(s) || /^[+=@]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n') + '\r\n';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function options() {
    return {
      mode: $('mode').value,
      sourceColumn: $('source').checked,
      sourceHeader: $('source-name').value || 'source_file'
    };
  }

  // Reads a file as text. UTF-8 first, and only when the bytes are not valid UTF-8 does it
  // fall back: Windows-1256 when the high bytes look Arabic, Windows-1252 otherwise.
  // Reads a file as text. The sniffing lives in core.js so it can be tested: UTF-8
  // first, then the UTF-16 byte order marks Excel writes, then the code-page guess.
  function readFileText(file, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var result = STACKCSV.decodeBytes(new Uint8Array(reader.result));
      done(result.text, result.encoding);
    };
    reader.readAsArrayBuffer(file);
  }

  function showEncoding(encoding) {
    var note = $('encoding-note');
    if (!note) return;
    if (encoding === 'utf-8') {
      note.textContent = '';
      note.classList.add('hidden');
      return;
    }
    note.textContent = 'Read as ' + encoding + '. If the text looks wrong, save the file as CSV UTF-8 and load it again.';
    note.classList.remove('hidden');
  }

  function addFiles(list) {
    Array.prototype.forEach.call(list, function (file) {
      readFileText(file, function (text, encoding) {
        showEncoding(encoding);
        state.files.push({ name: file.name, text: text });
        render();
      });
    });
    $('workspace').classList.remove('hidden');
    $('result').classList.remove('hidden');
  }

  function render() {
    if (!state.files.length) return;
    var out = STACKCSV.combine(state.files, options());
    $('filelist').innerHTML = state.files.map(function (file, index) {
      return '<li><span class="mono">' + escapeHtml(file.name) + '</span> ' +
        '<button class="linkish" data-remove="' + index + '">remove</button></li>';
    }).join('');

    if (out.reason) {
      $('summary').innerHTML = '<span class="warn">' + escapeHtml(out.reason) + '</span>';
      $('preview').innerHTML = '';
      $('detail').innerHTML = '';
      $('download').disabled = true;
      state.output = null;
      return;
    }

    var summary = '<span class="count">' + out.total + '</span> ' + (out.total === 1 ? 'row' : 'rows') +
      ' from <span class="count">' + out.perFile.length + '</span> ' + (out.perFile.length === 1 ? 'file' : 'files') +
      ', one header row and <span class="count">' + out.headers.length + '</span> ' +
      (out.headers.length === 1 ? 'column' : 'columns') + '.';
    if (out.added.length) {
      summary += ' New column' + (out.added.length === 1 ? '' : 's') + ' from later files: ' +
        out.added.map(function (item) { return escapeHtml(item.column) + ' (' + escapeHtml(item.file) + ')'; }).join(', ') + '.';
    }
    if (out.skipped.length) {
      summary += ' <span class="warn">Skipped ' + out.skipped.map(function (item) { return escapeHtml(item.name) + ' (' + escapeHtml(item.reason) + ')'; }).join(', ') + '.</span>';
    }
    $('summary').innerHTML = summary;

    var detail = '';
    if (out.missing.length) {
      detail += '<h3>Columns some files did not have</h3><ul class="list">' + out.missing.map(function (item) {
        return '<li><span class="mono">' + escapeHtml(item.column) + '</span> is missing from ' +
          item.files.map(escapeHtml).join(', ') + ', so those rows are blank there.</li>';
      }).join('') + '</ul>';
    }
    var rows = out.rows;
    var html = '<tr>' + (rows[0] || []).map(function (name) { return '<th>' + escapeHtml(name) + '</th>'; }).join('') + '</tr>';
    var limit = Math.min(rows.length, 12);
    for (var r = 1; r < limit; r++) {
      html += '<tr>' + rows[r].map(function (cell) { return '<td class="mono">' + escapeHtml(cell) + '</td>'; }).join('') + '</tr>';
    }
    $('preview').innerHTML = html;
    $('more').textContent = rows.length > limit ? 'Showing the first ' + (limit - 1) + ' rows. The download has all of them.' : '';
    $('detail').innerHTML = detail;

    state.output = toCSV(rows);
    $('download').disabled = false;
  }

  $('drop').addEventListener('click', function () { $('files').click(); });
  $('drop').addEventListener('dragover', function (e) { e.preventDefault(); $('drop').classList.add('hot'); });
  $('drop').addEventListener('dragleave', function () { $('drop').classList.remove('hot'); });
  $('drop').addEventListener('drop', function (e) {
    e.preventDefault();
    $('drop').classList.remove('hot');
    if (e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });
  $('files').addEventListener('change', function () {
    if (this.files && this.files.length) addFiles(this.files);
    this.value = '';
  });
  $('paste-toggle').addEventListener('click', function () {
    $('paste-box').classList.toggle('hidden');
    if (!$('paste-box').classList.contains('hidden')) $('paste').focus();
  });

  $('paste-go').addEventListener('click', function () {
    var text = $('paste').value;
    if (!text.trim()) { alert('Paste the CSV first.'); return; }
    state.files.push({ name: 'pasted-' + (state.files.length + 1) + '.csv', text: text });
    $('paste').value = '';
    $('workspace').classList.remove('hidden');
    $('result').classList.remove('hidden');
    render();
    $('workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('sample').addEventListener('click', function () {
    state.files = SAMPLE.slice();
    $('workspace').classList.remove('hidden');
    $('result').classList.remove('hidden');
    render();
    $('workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('filelist').addEventListener('click', function (e) {
    var index = e.target.getAttribute('data-remove');
    if (index === null) return;
    state.files.splice(Number(index), 1);
    if (!state.files.length) {
      $('summary').innerHTML = 'No files loaded.';
      $('preview').innerHTML = '';
      $('detail').innerHTML = '';
      $('download').disabled = true;
      state.output = null;
      return;
    }
    render();
  });
  ['mode', 'source', 'source-name'].forEach(function (id) {
    $(id).addEventListener('change', function () { if (state.files.length) render(); });
  });

  $('download').addEventListener('click', function () {
    if (!state.output) return;
    var blob = new Blob([state.output], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = state.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });

  $('reset').addEventListener('click', function () {
    state.files = [];
    state.output = null;
    $('workspace').classList.add('hidden');
    $('result').classList.add('hidden');
    $('files').value = '';
    $('paste').value = '';
    $('paste-box').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();
