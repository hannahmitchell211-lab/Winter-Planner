(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var filter = 'all', query = '';
  function fresh(type) { return { id: null, type: type || 'tv', title: '', season: '1', episode: '1', total: '', status: 'watched', date: A.today() }; }
  var f = null;
  function input(key, attrs) {
    return h('input.field', Object.assign({ value: f[key], 'data-fk': 'lib-' + key, oninput: function () { f[key] = this.value; } }, attrs));
  }
  function save(e) {
    e.preventDefault();
    var title = f.title.trim(); if (!title) { A.toast('Add a title first'); return; }
    var x = { id: f.id || S.uid(), type: f.type, title: title, date: f.status === 'later' ? null : f.date || null };
    if (f.status === 'later') x.later = true;
    if (f.type === 'tv') { x.season = Math.max(1, parseInt(f.season, 10) || 1); x.episode = Math.max(1, parseInt(f.episode, 10) || 1); x.watching = f.status === 'watching'; var t = parseInt(f.total, 10); if (t >= 1) { x.total = t; x.episode = Math.min(x.episode, t); } }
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
  function next(x) {
    S.change(function (s) {
      var o = s.library.find(function (i) { return i.id === x.id; }); if (!o) return;
      o.episode = o.total ? Math.min(o.total, o.episode + 1) : o.episode + 1; o.date = A.today();
      if (o.total && o.episode >= o.total) o.watching = false;
    });
    A.toast('Updated', function () { S.change(function (s) { var i = s.library.findIndex(function (o) { return o.id === x.id; }); if (i >= 0) s.library[i] = x; }); });
  }
  function bar(x) {
    return h('div', null,
      h('progress', { max: x.total, value: x.episode, 'aria-label': x.title + ' progress', style: 'width:100%;height:.6rem;accent-color:var(--lamp)' }),
      h('small', { text: x.episode + ' of ' + x.total + ' episodes', style: 'color:var(--mist)' }));
  }
  function row(x) {
    var meta = [x.watching ? 'Currently watching' : x.later ? 'On watch list' : null, x.type === 'tv' ? 'Season ' + x.season + ', episode ' + x.episode : 'Movie',
      x.date ? (x.watching ? 'Last watched ' : 'Watched ') + D.label(x.date, A.today(), { long: true }) : x.later ? null : 'No watched date'].filter(Boolean).join(' · ');
    return h('li', { key: x.id, style: 'display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;padding:.6rem 0;border-bottom:1px solid var(--hair)' },
      h('div', { style: 'flex:1 1 12rem;min-width:0;overflow-wrap:anywhere' }, h('div', { text: x.title, dir: 'auto' }), h('small', { text: meta, style: 'color:var(--mist)' }), x.type === 'tv' && x.total ? bar(x) : null),
      x.watching && !(x.total && x.episode >= x.total) ? h('button.btn.small.solid', { type: 'button', text: '+1 episode', onclick: function () { next(x); } }) : null,
      h('button.btn.small', { type: 'button', text: 'Edit', onclick: function () { edit(x); } }),
      h('button.btn.small', { type: 'button', text: 'Delete', onclick: function () { remove(x); } }));
  }
  function edit(x) {
    f = { id: x.id, type: x.type, title: x.title, season: String(x.season || 1), episode: String(x.episode || 1), total: String(x.total || ''), status: x.watching ? 'watching' : x.later ? 'later' : 'watched', date: x.date || '' };
    A.render();
  }
  /* Each title always gets the same size and colour, worked out from its id. */
  function book(x) {
    var n = 0, i; for (i = 0; i < x.id.length; i++) n = (n * 31 + x.id.charCodeAt(i)) >>> 0;
    var active = x.watching || x.later, hue = [210, 225, 195, 250, 28][n % 5];
    var label = x.title + (x.watching ? ', watching' : x.later ? ', on watch list' : ', watched');
    return h('div', { key: 'b-' + x.id, style: 'height:9.5rem;display:flex;align-items:flex-end;padding:0 1px;border-bottom:5px solid rgba(238,244,251,.28)' },
      h('button', { type: 'button', title: label, 'aria-label': label + '. Edit', onclick: function () { edit(x); },
        style: 'width:' + (1.7 + (n >> 3) % 4 * .28) + 'rem;height:' + (6.2 + (n >> 6) % 6 * .5) + 'rem;padding:.4rem 0;border-radius:.35rem .35rem .1rem .1rem;overflow:hidden;color:var(--ice);' +
          'background:linear-gradient(90deg,hsla(' + hue + ',42%,48%,.75),hsla(' + hue + ',42%,28%,.75));' +
          (active ? 'box-shadow:inset 0 0 0 1.5px var(--lamp),0 0 .6rem rgba(242,184,102,.45)' : 'box-shadow:inset 0 0 0 1px var(--hair);opacity:.4') },
        h('span', { text: x.title, style: 'writing-mode:vertical-rl;display:inline-block;max-height:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:.78rem' })));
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
      var list = S.get().library.filter(function (x) { return (filter === 'all' || (filter === 'watching' ? x.watching : filter === 'later' ? x.later : x.type === filter)) && x.title.toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title); });
      var num = function (key, label) { return h('label', { key: 'l-' + key, style: 'flex:1' }, label, input(key, { type: 'number', min: 1, inputmode: 'numeric' })); };
      A.patch(box, h('div.pageview.libraryview', null, h('div.bar', null, h('h1.title', { text: 'Library' })),
        h('section.panel.glass.lens.tall', { 'aria-label': 'Watched', style: 'gap:.8rem' },
          h('form', { onsubmit: save, style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:flex-end' },
            seg(f.type, [['tv', 'TV show'], ['movie', 'Movie']], function (v) { f.type = v; if (v === 'movie' && f.status === 'watching') f.status = 'watched'; }),
            input('title', { type: 'text', placeholder: 'Title', 'aria-label': 'Title', maxlength: 300, style: 'flex:1 1 12rem;width:auto' }),
            f.type === 'tv' ? h('div', { key: 'nums', style: 'display:flex;gap:.5rem;flex:1 1 100%' }, num('season', 'Season'), num('episode', 'Episode'), num('total', 'Episodes in season')) : null,
            h('div', { key: 'status', style: 'flex:1 1 100%' }, seg(f.status, (f.type === 'tv' ? [['watching', 'Watching']] : []).concat([['later', 'Watch list'], ['watched', 'Watched']]), function (v) { f.status = v; if (v === 'watched' && !f.date) f.date = A.today(); })),
            h('label', { key: 'l-date', style: 'flex:1 1 10rem' }, 'Watched date', input('date', { type: 'date' })),
            h('button.btn.solid', { type: 'submit', text: f.id ? 'Save changes' : 'Add' }),
            f.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { f = fresh(); A.render(); } }) : null),
          seg(filter, [['all', 'All'], ['tv', 'TV'], ['movie', 'Movies'], ['watching', 'Watching'], ['later', 'Watch list']], function (v) { filter = v; }),
          h('input.field', { type: 'search', placeholder: 'Search titles', 'aria-label': 'Search titles', value: query, 'data-fk': 'lib-search', oninput: function () { query = this.value; A.render(); } }),
          list.length ? h('div.scroll', null,
            h('div', { key: 'shelf', style: 'display:flex;flex-wrap:wrap;align-items:flex-end;row-gap:.6rem;margin-bottom:.8rem' }, list.map(book), h('div', { key: 'end', style: 'flex:1;height:9.5rem;border-bottom:5px solid rgba(238,244,251,.28)' })),
            h('ul', { key: 'rows', style: 'list-style:none;padding-left:0' }, list.map(row))) : h('div.empty', null, h('p', { text: 'Nothing here yet.' })))));
    }
  };
})();
