(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var GROUPS = ['As soon as possible', 'Two weeks before', 'Moving week', 'Moving day', 'After moving'];
  var STARTER = [
    ['Read and sign the tenancy agreement', 'Check how your deposit is protected', 'Give notice on your current home', 'Book removals or a van', 'Get contents insurance quotes', 'Arrange broadband'],
    ['Start packing and declutter', 'Redirect your post', 'Tell your bank, employer and phone provider', 'Ask for the gas safety certificate and EPC'],
    ['Confirm removals and key collection', 'Pack an essentials box', 'Clean your old home and photograph it'],
    ['Collect keys', 'Photograph the new flat and check the inventory', 'Take meter readings at both homes', 'Test smoke and carbon monoxide alarms'],
    ['Set up council tax, energy and water', 'Update electoral roll, driving licence and GP', 'Update TV licence if you need one', 'Report any problems to the landlord in writing']];
  var draft = { title: '', group: GROUPS[0], due: '' };
  function change(fn) { S.change(function (s) { fn(s.move); }); A.render(); }
  function starter() {
    change(function (m) {
      STARTER.forEach(function (list, g) {
        list.forEach(function (t, i) {
          var id = 'mv-' + g + '-' + i;
          if (!m.tasks.some(function (x) { return x.id === id; })) m.tasks.push({ id: id, title: t, group: g, due: null, done: false });
        });
      });
    });
  }
  function row(x) {
    var late = x.due && !x.done && x.due < A.today();
    return h('li', { key: x.id + x.done, style: 'display:flex;gap:.6rem;align-items:center;padding:.45rem 0;border-bottom:1px solid var(--hair)' },
      h('input', { type: 'checkbox', checked: x.done, 'aria-label': x.title, style: 'width:1.3rem;height:1.3rem;flex:none;accent-color:var(--lamp)', onchange: function () {
        var v = this.checked; change(function (m) { m.tasks.forEach(function (t) { if (t.id === x.id) t.done = v; }); });
      } }),
      h('div', { style: 'flex:1;min-width:0;overflow-wrap:anywhere;' + (x.done ? 'opacity:.5;text-decoration:line-through' : '') }, h('div', { text: x.title, dir: 'auto' }),
        x.due ? h('small', { text: (late ? 'Overdue: ' : 'Due ') + D.label(x.due, A.today(), { long: true }), style: 'color:var(--' + (late ? 'lamp' : 'mist') + ')' }) : null),
      h('button.btn.small', { type: 'button', text: 'Delete', onclick: function () {
        change(function (m) { m.tasks = m.tasks.filter(function (t) { return t.id !== x.id; }); });
        A.toast('Removed', function () { change(function (m) { m.tasks.push(x); }); });
      } }));
  }
  A.views.move = {
    render: function (box) {
      var m = S.get().move, t = A.today(), done = m.tasks.filter(function (x) { return x.done; }).length;
      var left = m.date ? Math.round((new Date(m.date + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5) : null;
      A.patch(box, h('div.pageview.moveview', null, h('div.bar', null, h('h1.title', { text: 'Moving' })),
        h('section.panel.glass.lens.tall', { 'aria-label': 'Moving checklist', style: 'gap:.7rem;overflow:auto' },
          h('h2', { text: left === null ? 'When do you move?' : left > 0 ? left + ' days to go' : left === 0 ? 'Moving day' : 'Moved in' }),
          h('label', null, 'Moving date ', h('input.field', { type: 'date', value: m.date || '', 'data-fk': 'mv-date', onchange: function () { var v = this.value; change(function (o) { o.date = v; }); } })),
          m.tasks.length ? h('div', { key: 'prog' }, h('progress', { max: m.tasks.length, value: done, 'aria-label': 'Moving progress', style: 'width:100%;accent-color:var(--lamp)' }), h('small', { text: done + ' of ' + m.tasks.length + ' done' }))
            : h('button.btn.solid', { key: 'start', type: 'button', text: 'Add starter checklist', onclick: starter }),
          h('form', { style: 'display:flex;flex-wrap:wrap;gap:.5rem', onsubmit: function (e) {
            e.preventDefault(); var title = draft.title.trim(); if (!title) return;
            var x = { id: S.uid(), title: title, group: GROUPS.indexOf(draft.group), due: draft.due || null, done: false };
            draft.title = ''; draft.due = ''; change(function (o) { o.tasks.push(x); });
          } },
            h('input.field', { type: 'text', value: draft.title, placeholder: 'Add a task', 'aria-label': 'Task', maxlength: 200, 'data-fk': 'mv-title', style: 'flex:1 1 100%', oninput: function () { draft.title = this.value; } }),
            h('select.field', { 'aria-label': 'When', value: draft.group, onchange: function () { draft.group = this.value; } }, GROUPS.map(function (g) { return h('option', { value: g, text: g }); })),
            h('input.field', { type: 'date', value: draft.due, 'aria-label': 'Due date (optional)', 'data-fk': 'mv-due', oninput: function () { draft.due = this.value; } }),
            h('button.btn.solid', { type: 'submit', text: 'Add' })),
          GROUPS.map(function (g, i) {
            var list = m.tasks.filter(function (x) { return x.group === i; });
            return list.length ? h('div', { key: 'g' + i }, h('h3', { text: g }), h('ul', { style: 'list-style:none;padding:0;margin:0' }, list.map(row))) : null;
          }))));
    }
  };
})();
