(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var PER = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 };
  var bill = fresh('bills'), bet = fresh('bets');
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
    return h('label', { style: 'flex:1 1 8rem' }, label, h('input.field', Object.assign({ value: d[key], 'data-fk': (d === bill ? 'bill-' : 'bet-') + key, style: 'width:100%', oninput: function () { d[key] = this.value; } }, attrs)));
  }
  function save(list, d, e) {
    e.preventDefault();
    var amount = parseFloat(String(d.amount).replace(/[£,\s]/g, '').replace('−', '-'));
    if (!d.name.trim() || !isFinite(amount)) { A.toast('Add a name and an amount'); return; }
    var x = { id: d.id || S.uid(), name: d.name.trim(), amount: Math.round(amount * 100) / 100 };
    if (list === 'bills') { x.every = d.every; x.due = d.due || null; if (x.due) x.day = +x.due.slice(8); }
    else x.date = d.date || A.today();
    put(list, x);
    if (list === 'bills') bill = fresh(list); else bet = fresh(list);
    A.render();
  }
  function row(list, x, meta, extra) {
    return h('li', { key: x.id, style: 'display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;padding:.5rem 0;border-bottom:1px solid var(--hair)' },
      h('div', { style: 'flex:1 1 10rem;overflow-wrap:anywhere' }, h('div', { text: x.name + ' · ' + gbp(x.amount), dir: 'auto' }), h('small', { text: meta, style: 'color:var(--mist)' })),
      extra,
      h('button.btn.small', { type: 'button', text: 'Edit', onclick: function () {
        var d = Object.assign({}, x, { amount: String(x.amount), due: x.due || '' });
        if (list === 'bills') bill = d; else bet = d; A.render();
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
      d.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { if (list === 'bills') bill = fresh(list); else bet = fresh(list); A.render(); } }) : null);
  }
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
          panel('Matched betting', 'This month ' + total(7) + ' · This year ' + total(4) + ' · All time ' + total(0),
            form('bets', bet, [input(bet, 'date', 'Date', { type: 'date' }), input(bet, 'name', 'Bookmaker or offer'), input(bet, 'amount', 'Profit £ (minus for a loss)', { type: 'text' })]),
            bets.slice(0, 50).map(function (x) { return row('bets', x, D.label(x.date, t, { long: true })); })))));
    }
  };
})();
