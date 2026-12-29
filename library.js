(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var filter = 'all', query = '';
  function fresh(type) { return { id: null, type: type || 'tv', title: '', season: '1', episode: '1', date: A.today() }; }
  var f = null;
  function input(key, attrs) {
    return h('input.field', Object.assign({ value: f[key], 'data-fk': 'lib-' + key, oninput: function () { f[key] = this.value; } }, attrs));
  }
  function save(e) {
    e.preventDefault();
    var title = f.title.trim(); if (!title) { A.toast('Add a title first'); return; }
    var x = { id: f.id || S.uid(), type: f.type, title: title, date: f.date || null };
    if (f.type === 'tv') { x.season = Math.max(1, parseInt(f.season, 10) || 1); x.episode = Math.max(1, parseInt(f.episode, 10) || 1); }
    S.change(function (s) {
      var i = s.library.findIndex(function (o) { return o.id === x.id; });
      if (i < 0) s.library.push(x); else s.library[i] = x;
    });
    A.toast(f.id ? 'Saved' : 'Added to library');
    f = fresh(f.type); A.render();
  }
  function remove(x) {
    S.change(function (s) { s.library = s.library.filter(function (o) { return o.id !== x.id; }); });
    if (f.id === x.id) f = fresh();
    A.toast('Removed', function () { S.change(function (s) { s.library.push(x); }); });
  }
  function row(x) {
    var meta = [x.type === 'tv' ? 'Season ' + x.season + ', episode ' + x.episode : 'Movie',
      x.date ? 'Watched ' + D.label(x.date, A.today(), { long: true }) : 'No watched date'].join(' · ');
    return h('li', { key: x.id, style: 'display:flex;gap:.5rem;align-items:center;padding:.6rem 0;border-bottom:1px solid var(--hair)' },
      h('div', { style: 'flex:1;min-width:0;overflow-wrap:anywhere' }, h('div', { text: x.title, dir: 'auto' }), h('small', { text: meta, style: 'color:var(--mist)' })),
      h('button.btn.small', { type: 'button', text: 'Edit', onclick: function () {
        f = { id: x.id, type: x.type, title: x.title, season: String(x.season || 1), episode: String(x.episode || 1), date: x.date || '' }; A.render();
      } }),
      h('button.btn.small', { type: 'button', text: 'Delete', onclick: function () { remove(x); } }));
  }
  function seg(current, options, pick) {
    return h('div.seg', null, options.map(function (o) {
      return h('button', { type: 'button', text: o[1], 'aria-pressed': String(current === o[0]), onclick: function () { pick(o[0]); A.render(); } });
    }));
  }
  A.views.library = {
    render: function (box) {
      f = f || fresh();
      var q = query.trim().toLowerCase();
      var list = S.get().library.filter(function (x) { return (filter === 'all' || x.type === filter) && x.title.toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title); });
      var num = function (key, label) { return h('label', { key: 'l-' + key, style: 'flex:1' }, label, input(key, { type: 'number', min: 1, inputmode: 'numeric' })); };
      A.patch(box, h('div.pageview.libraryview', null, h('div.bar', null, h('h1.title', { text: 'Library' })),
        h('section.panel.glass.lens.tall', { 'aria-label': 'Watched', style: 'gap:.8rem' },
          h('form', { onsubmit: save, style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:flex-end' },
            seg(f.type, [['tv', 'TV show'], ['movie', 'Movie']], function (v) { f.type = v; }),
            input('title', { type: 'text', placeholder: 'Title', 'aria-label': 'Title', maxlength: 300, style: 'flex:1 1 12rem;width:auto' }),
            f.type === 'tv' ? h('div', { key: 'nums', style: 'display:flex;gap:.5rem;flex:1 1 100%' }, num('season', 'Season'), num('episode', 'Episode')) : null,
            h('label', { key: 'l-date', style: 'flex:1 1 10rem' }, 'Watched date', input('date', { type: 'date' })),
            h('button.btn.solid', { type: 'submit', text: f.id ? 'Save changes' : 'Add' }),
            f.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { f = fresh(); A.render(); } }) : null),
          seg(filter, [['all', 'All'], ['tv', 'TV'], ['movie', 'Movies']], function (v) { filter = v; }),
          h('input.field', { type: 'search', placeholder: 'Search titles', 'aria-label': 'Search titles', value: query, 'data-fk': 'lib-search', oninput: function () { query = this.value; A.render(); } }),
          list.length ? h('ul.scroll', { style: 'list-style:none;padding-left:0' }, list.map(row)) : h('div.empty', null, h('p', { text: 'Nothing here yet.' })))));
    }
  };
})();
