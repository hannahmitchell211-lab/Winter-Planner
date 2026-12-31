(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var PER = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 };
  var bill = fresh('bills'), bet = fresh('bets'), sport = fresh('sports');
  function fresh(list) { return list === 'bills' ? { id: null, name: '', amount: '', every: 'monthly', due: '' } : { id: null, date: A.today(), name: '', amount: '' }; }
  function gbp(n) { return (n < 0 ? '−£' : '£') + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function nextDue(b) {
    if (b.every === 'weekly') return D.addDays(b.due, 7);
    var p = b.due.split('-').map(Number), m = p[1] - 1 + (b.every === 'yearly' ? 12 : 1), y = p[0] + Math.floor(m / 12); m %= 12;
    var day = Math.min(b.day || p[2], new Date(y, m + 1, 0).getDate());
    return y + '-' + ('0' + (m + 1)).slice(-2) + '-' + ('0' + day).slice(-2);
  }
  function put(list, x) {
    S.change(function (s) { var a = s.money[list], i = a.findIndex(function (o) { return o.id === x.id; }); if (i < 0) a.push(x); else a[i] = x; });
  }
  function remove(list, x) {
    S.change(function (s) { s.money[list] = s.money[list].filter(function (o) { return o.id !== x.id; }); });
    A.toast('Removed', function () { put(list, x); }); A.render();
  }
  function input(d, key, label, attrs) {
    return h('label', { style: 'flex:1 1 8rem' }, label, h('input.field', Object.assign({ value: d[key], 'data-fk': (d === bill ? 'bill-' : d === sport ? 'sport-' : 'bet-') + key, style: 'width:100%', oninput: function () { d[key] = this.value; } }, attrs)));
  }
  function reset(list) { if (list === 'bills') bill = fresh(list); else if (list === 'sports') sport = fresh(list); else bet = fresh(list); }
  function sportsPanel(all, t) {
    var list = all.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    var total = function (n) { return gbp(list.reduce(function (sum, x) { return x.date.indexOf(t.slice(0, n)) === 0 ? sum + x.amount : sum; }, 0)); };
    return panel('Matched betting · Sports log', 'This month ' + total(7) + ' · This year ' + total(4) + ' · All time ' + total(0),
      form('sports', sport, [input(sport, 'date', 'Date', { type: 'date' }), input(sport, 'name', 'Bookmaker or offer'), input(sport, 'amount', 'Profit £ (minus for a loss)', { type: 'text' })]),
      list.slice(0, 50).map(function (x) { return row('sports', x, D.label(x.date, t, { long: true })); }));
  }
  function save(list, d, e) {
    e.preventDefault();
    var amount = parseFloat(String(d.amount).replace(/[£,\s]/g, '').replace('−', '-'));
    if (!d.name.trim() || !isFinite(amount)) { A.toast('Add a name and an amount'); return; }
    var x = { id: d.id || S.uid(), name: d.name.trim(), amount: Math.round(amount * 100) / 100 };
    if (list === 'bills') { x.every = d.every; x.due = d.due || null; if (x.due) x.day = +x.due.slice(8); }
    else x.date = d.date || A.today();
    put(list, x);
    reset(list);
    A.render();
  }
  function row(list, x, meta, extra) {
    return h('li', { key: x.id, style: 'display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;padding:.5rem 0;border-bottom:1px solid var(--hair)' },
      h('div', { style: 'flex:1 1 10rem;overflow-wrap:anywhere' }, h('div', { text: x.name + ' · ' + gbp(x.amount), dir: 'auto' }), h('small', { text: meta, style: 'color:var(--mist)' })),
      extra,
      h('button.btn.small', { type: 'button', text: 'Edit', onclick: function () {
        var d = Object.assign({}, x, { amount: String(x.amount), due: x.due || '' });
        if (list === 'bills') bill = d; else if (list === 'sports') sport = d; else bet = d; A.render();
      } }),
      h('button.btn.small', { type: 'button', text: 'Delete', onclick: function () { remove(list, x); } }));
  }
  function panel(title, summary, form, rows) {
    return h('section.panel.glass.lens', { 'aria-label': title, style: 'display:flex;flex-direction:column;gap:.6rem;flex:1 1 18rem' },
      h('h2', { text: title }), h('p', { text: summary, style: 'margin:0' }), form,
      h('ul', { style: 'list-style:none;padding:0;margin:0' }, rows));
  }
  function form(list, d, fields) {
    return h('form', { onsubmit: function (e) { save(list, d, e); }, style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:flex-end' }, fields,
      h('button.btn.solid', { type: 'submit', text: d.id ? 'Save changes' : 'Add' }),
      d.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { reset(list); A.render(); } }) : null);
  }
  /* Spreadsheet import. Rows come in as arrays; dates are read day first. */
  function num(v) {
    if (typeof v === 'number') return v;
    var t = String(v == null ? '' : v).replace(/[£,\s]/g, '').replace('−', '-');
    return t && isFinite(t) ? +t : null;
  }
  function isoDate(v) {
    if (typeof v === 'number' && v > 30000) return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10);
    var m = String(v || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!m) return null;
    var s = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return D.isDateStr(s) ? s : null;
  }
  /* Only the date and the two running totals are kept: one entry per date. */
  function fromRows(rows) {
    var head = -1, col = {}, days = {}, last = null, tpl = 0, tev = 0;
    rows.some(function (r, i) {
      var names = Array.from(r, function (c) { return String(c || '').trim().toLowerCase(); });
      if (names.indexOf('date') < 0 || names.indexOf('total profit/loss') < 0 || names.indexOf('total ev') < 0) return false;
      names.forEach(function (n, j) { col[n] = j; }); head = i; return true;
    });
    if (head < 0) return null;
    rows.slice(head + 1).forEach(function (r) {
      last = isoDate(r[col.date]) || last;
      var p = num(r[col['total profit/loss']]), e = num(r[col['total ev']]);
      if (!last || (p === null && e === null) || (!days[last] && (p === null || p === tpl) && (e === null || e === tev))) return;
      var x = days[last] || (days[last] = { id: 'x-' + last, date: last, name: 'Sheet total', amount: 0, ev: 0 });
      if (p !== null) { x.amount = Math.round((x.amount + p - tpl) * 100) / 100; tpl = p; }
      if (e !== null) { x.ev = Math.round((x.ev + e - tev) * 100) / 100; tev = e; }
      x.tpl = tpl; x.tev = tev;
    });
    return Object.keys(days).map(function (d) { return days[d]; });
  }
  WP.betsFromRows = fromRows;
  var reading = false, picks = 0;
  function sheetLibrary() {
    if (window.XLSX) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
      s.onload = ok; s.onerror = function () { s.remove(); no(); };
      document.head.appendChild(s);
    });
  }
  function importFile() {
    var file = this.files[0]; if (!file || reading) return;
    reading = true; A.render();
    var csv = /\.csv$/i.test(file.name);
    sheetLibrary().then(function () { return csv ? file.text() : file.arrayBuffer(); }).then(function (data) {
      var X = window.XLSX, book = X.read(data, { type: csv ? 'string' : 'array', raw: true }), found = null;
      book.SheetNames.some(function (n) { found = fromRows(X.utils.sheet_to_json(book.Sheets[n], { header: 1, raw: true })); return found && found.length; });
      if (!found || !found.length) { A.toast('No Date, Total EV and Total Profit/Loss columns found'); return; }
      var before = S.get().money.bets.slice();
      S.change(function (s) { s.money.bets = s.money.bets.filter(function (x) { return x.id.indexOf('x-') !== 0; }).concat(found); });
      A.toast('Imported ' + found.length + ' entries', function () { S.change(function (s) { s.money.bets = before; }); });
    }).catch(function () { A.toast('Could not read that file. Check your connection.'); })
      .then(function () { reading = false; picks++; A.render(); });
  }
  /* A Google Sheet "published to the web" as CSV, checked automatically. */
  var fetching = false, checked = '', linkText = null;
  function sig(list) { return list.map(function (x) { return [x.id, x.date, x.amount, x.ev, x.tpl, x.tev].join('|'); }).sort().join('\n'); }
  function refresh() {
    var url = S.get().money.sheet;
    if (!url || fetching) return;
    fetching = true;
    fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (text) {
      return sheetLibrary().then(function () {
        var X = window.XLSX, book = X.read(text, { type: 'string', raw: true });
        var found = fromRows(X.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, raw: true }));
        if (!found || !found.length) throw 0;
        if (S.get().money.sheet !== url) return;
        if (sig(found) !== sig(S.get().money.bets.filter(function (x) { return x.id.indexOf('x-') === 0; }))) {
          S.change(function (s) { s.money.bets = s.money.bets.filter(function (x) { return x.id.indexOf('x-') !== 0; }).concat(found); });
        }
        checked = 'Sheet checked at ' + new Date().toLocaleTimeString();
      });
    }).catch(function () { checked = 'Could not read the sheet. Check the link and your connection.'; })
      .then(function () { fetching = false; if (!A.editing()) A.render(); });
  }
  function linkBox() {
    var saved = S.get().money.sheet;
    if (saved) return h('div', { key: 'linked', style: 'display:flex;flex-wrap:wrap;gap:.4rem;align-items:center' },
      h('small', { text: checked || 'Linked to your Google Sheet' }),
      h('button.btn.small', { type: 'button', text: 'Refresh', onclick: refresh }),
      h('button.btn.small', { type: 'button', text: 'Unlink', onclick: function () { S.change(function (s) { s.money.sheet = ''; }); checked = ''; A.render(); } }));
    return h('form', { key: 'link', style: 'display:flex;gap:.4rem;flex-wrap:wrap', onsubmit: function (e) {
      e.preventDefault(); var v = String(linkText || '').trim();
      if (v.indexOf('https://docs.google.com/spreadsheets/') !== 0 || v.indexOf('output=csv') < 0) { A.toast('Paste the published CSV link'); return; }
      S.change(function (s) { s.money.sheet = v; }); linkText = null; A.render(); refresh();
    } },
      h('input.field', { type: 'url', value: linkText || '', placeholder: 'Published CSV link', 'aria-label': 'Published CSV link', 'data-fk': 'sheet-url', style: 'flex:1 1 12rem', oninput: function () { linkText = this.value; } }),
      h('button.btn', { type: 'submit', text: 'Link sheet' }));
  }
  setTimeout(refresh, 3000);
  setInterval(function () { if (!document.hidden) refresh(); }, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  A.views.money = {
    render: function (box) {
      var t = A.today(), m = S.get().money;
      var bills = m.bills.slice().sort(function (a, b) { return (a.due || '9').localeCompare(b.due || '9'); });
      var bets = m.bets.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
      var total = function (n) { return gbp(bets.reduce(function (sum, x) { return x.date.indexOf(t.slice(0, n)) === 0 ? sum + x.amount : sum; }, 0)); };
      var monthly = bills.reduce(function (sum, x) { return sum + x.amount * PER[x.every]; }, 0);
      A.patch(box, h('div.pageview.moneyview', null, h('div.bar', null, h('h1.title', { text: 'Finances' })),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:1rem;align-items:flex-start;overflow:auto;min-height:0' },
          panel('Bills & subscriptions', gbp(monthly) + ' a month · ' + gbp(monthly * 12) + ' a year',
            form('bills', bill, [input(bill, 'name', 'Name'), input(bill, 'amount', 'Amount £', { inputmode: 'decimal' }),
              h('label', { style: 'flex:1 1 8rem' }, 'How often', h('select.field', { value: bill.every, style: 'width:100%', onchange: function () { bill.every = this.value; } },
                ['weekly', 'monthly', 'yearly'].map(function (v) { return h('option', { value: v, text: v, selected: bill.every === v }); }))),
              input(bill, 'due', 'Next due', { type: 'date' })]),
            bills.map(function (x) {
              var meta = x.every + (x.due ? ' · ' + (x.due < t ? 'overdue since ' : 'due ') + D.label(x.due, t, { long: true }) : '');
              return row('bills', x, meta, x.due ? h('button.btn.small', { type: 'button', text: 'Paid', onclick: function () {
                put('bills', Object.assign({}, x, { due: nextDue(x) })); A.toast('Marked as paid', function () { put('bills', x); }); A.render();
              } }) : null);
            })),
          panel('Matched betting · Casino log', 'This month ' + total(7) + ' · This year ' + total(4) + ' · All time ' + total(0) + ' · EV ' + gbp(bets.reduce(function (n, x) { return n + (x.ev || 0); }, 0)),
            h('div', null, bets.length || m.sheet ? h('button.btn.small', { key: 'clear', type: 'button', text: 'Clear log', onclick: function () {
              var old = m.bets.slice(), link = m.sheet;
              S.change(function (s) { s.money.bets = []; s.money.sheet = ''; }); checked = ''; A.render();
              A.toast('Casino log cleared', function () { S.change(function (s) { s.money.bets = old; s.money.sheet = link; }); });
            } }) : null, linkBox(), reading ? h('p', { key: 'r', text: 'Reading…' }) : h('label', { key: 'f-' + picks }, 'Import from Excel or CSV ', h('input', { type: 'file', accept: '.xlsx,.xls,.csv', onchange: importFile })),
            form('bets', bet, [input(bet, 'date', 'Date', { type: 'date' }), input(bet, 'name', 'Bookmaker or offer'), input(bet, 'amount', 'Profit £ (minus for a loss)', { type: 'text' })])),
            bets.slice(0, 50).map(function (x) {
              if (x.id.indexOf('x-') !== 0) return row('bets', x, D.label(x.date, t, { long: true }));
              return h('li', { key: x.id, style: 'padding:.5rem 0;border-bottom:1px solid var(--hair)' },
                h('div', { text: D.label(x.date, t, { long: true }) }),
                h('small', { text: 'Total profit/loss ' + gbp(x.tpl || 0) + ' · Total EV ' + gbp(x.tev || 0), style: 'color:var(--mist)' }));
            })),
          sportsPanel(m.sports, t))));
    }
  };
})();
