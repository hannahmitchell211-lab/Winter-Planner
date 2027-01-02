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
  var WOOD = 'border-bottom:10px solid #6b4a2f;box-shadow:inset 0 -3px 5px rgba(0,0,0,.35)';
  function book(x) {
    var n = 0, i; for (i = 0; i < x.id.length; i++) n = (n * 31 + x.id.charCodeAt(i)) >>> 0;
    var active = x.watching || x.later, colours = ['#6e2b2f', '#1f4e46', '#28446f', '#8a6a2f', '#4b3358', '#7a4526', '#33505c'];
    var label = x.title + (x.watching ? ', watching' : x.later ? ', on watch list' : ', watched');
    /* The spine grows wider for long titles so the whole title always fits. */
    var tall = Math.min(12.5, Math.max(8.5 + (n >> 6) % 4 * .5, x.title.length * .5 + 2.6));
    var lines = Math.ceil(x.title.length / Math.floor((tall - 2.6) / .46)), wide = Math.max(1.9 + (n >> 3) % 4 * .22, lines * .95 + .8);
    var band = function (pos) { return h('i', { key: pos, 'aria-hidden': 'true', style: 'position:absolute;left:0;right:0;' + pos + ':.6rem;height:.4rem;border-top:1px solid #e3c989;border-bottom:1px solid #e3c989;opacity:.8' }); };
    return h('div', { key: 'b-' + x.id, style: 'height:13.4rem;display:flex;align-items:flex-end;padding:0 1px;max-width:100%;' + WOOD },
      h('button', { type: 'button', title: label, 'aria-label': label + '. Edit', onclick: function () { edit(x); },
        style: 'position:relative;display:flex;align-items:center;justify-content:center;width:' + wide + 'rem;max-width:100%;height:' + tall + 'rem;padding:1.25rem 0;border-radius:.3rem .3rem .08rem .08rem;color:#f6ead0;' +
          'background:linear-gradient(90deg,rgba(0,0,0,.5),rgba(255,255,255,.16) 22%,rgba(255,255,255,.04) 55%,rgba(0,0,0,.45)),' + colours[n % colours.length] + ';' +
          'box-shadow:inset 0 3px 0 rgba(241,236,224,.55),3px 0 6px rgba(0,0,0,.45)' + (active ? ',0 0 .8rem rgba(242,184,102,.9)' : ';filter:brightness(.78) saturate(.7)') },
        band('top'), band('bottom'),
        h('span', { text: x.title, dir: 'auto', style: 'writing-mode:vertical-rl;max-height:' + (tall - 2.5) + 'rem;overflow-wrap:anywhere;line-height:1.15;text-align:center;font:600 .76rem/1.2 Georgia,serif' })));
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
            h('div', { key: 'shelf', style: 'display:flex;flex-wrap:wrap;align-items:flex-end;row-gap:.6rem;margin-bottom:.8rem' }, list.map(book), h('div', { key: 'end', style: 'flex:1;height:13.4rem;' + WOOD })),
            h('ul', { key: 'rows', style: 'list-style:none;padding-left:0' }, list.map(row))) : h('div.empty', null, h('p', { text: 'Nothing here yet.' })))));
    }
  };
})();
