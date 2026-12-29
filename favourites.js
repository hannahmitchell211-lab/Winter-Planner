(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  function fresh() { return { id: null, title: '', note: '', image: '', added: null }; }
  var f = fresh(), picks = 0;
  /* Shrink photos before saving so storage and sync stay small. */
  function choose() {
    var file = this.files[0]; if (!file) return;
    var img = new Image(), url = URL.createObjectURL(file), target = f;
    img.onload = function () {
      var k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      var g = c.getContext('2d'); g.fillStyle = '#0b1320'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      target.image = c.toDataURL('image/jpeg', 0.7); URL.revokeObjectURL(url); A.render();
    };
    img.onerror = function () { URL.revokeObjectURL(url); A.toast('That picture could not be read'); };
    img.src = url;
  }
  function field(key, label, max) {
    return h('input.field', { type: 'text', value: f[key], 'data-fk': 'fav-' + key, placeholder: label, 'aria-label': label, maxlength: max, style: 'flex:1 1 12rem', oninput: function () { f[key] = this.value; } });
  }
  function reset() { f = fresh(); picks++; }
  function save(e) {
    e.preventDefault();
    if (!f.title.trim()) { A.toast('Add a title first'); return; }
    var x = { id: f.id || S.uid(), title: f.title.trim(), note: f.note.trim(), image: f.image, added: f.added || A.today() };
    S.change(function (s) {
      var i = s.favourites.findIndex(function (o) { return o.id === x.id; });
      if (i < 0) s.favourites.push(x); else s.favourites[i] = x;
    });
    reset(); A.render();
  }
  function card(x) {
    return h('li.glass', { key: x.id, style: 'border-radius:1rem;padding:.6rem;display:flex;flex-direction:column;gap:.35rem;overflow-wrap:anywhere' },
      x.image ? h('img', { src: x.image, alt: x.title, style: 'width:100%;aspect-ratio:1;object-fit:cover;border-radius:.6rem' }) : null,
      h('strong', { text: x.title, dir: 'auto' }),
      x.note ? h('div', { text: x.note, dir: 'auto' }) : null,
      h('small', { text: 'Added ' + D.label(x.added, A.today(), { long: true }), style: 'color:var(--mist)' }),
      h('div', { style: 'display:flex;gap:.4rem;flex-wrap:wrap' },
        h('button.btn.small', { type: 'button', text: 'Edit', onclick: function () { f = Object.assign({}, x); picks++; A.render(); } }),
        h('button.btn.small', { type: 'button', text: 'Delete', onclick: function () {
          S.change(function (s) { s.favourites = s.favourites.filter(function (o) { return o.id !== x.id; }); });
          if (f.id === x.id) reset();
          A.toast('Removed', function () { S.change(function (s) { s.favourites.push(x); }); });
        } })));
  }
  A.views.favourites = {
    render: function (box) {
      var list = S.get().favourites.slice().reverse();
      A.patch(box, h('div.pageview.favouritesview', null, h('div.bar', null, h('h1.title', { text: 'Favourites' })),
        h('section.panel.glass.lens.tall', { 'aria-label': 'Currently enjoying', style: 'gap:.8rem' },
          h('form', { onsubmit: save, style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:center' },
            field('title', 'What are you enjoying?', 200), field('note', 'Note (optional)', 500),
            h('label', { key: 'pic-' + picks, style: 'flex:1 1 100%' }, 'Picture ', h('input', { type: 'file', accept: 'image/*', onchange: choose })),
            f.image ? h('img', { key: 'preview', src: f.image, alt: 'Selected picture', style: 'height:4rem;border-radius:.5rem' }) : null,
            f.image ? h('button.btn.small', { key: 'nopic', type: 'button', text: 'Remove picture', onclick: function () { f.image = ''; picks++; A.render(); } }) : null,
            h('button.btn.solid', { type: 'submit', text: f.id ? 'Save changes' : 'Add' }),
            f.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { reset(); A.render(); } }) : null),
          list.length ? h('div.scroll', null, h('ul', { style: 'list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem' }, list.map(card)))
            : h('div.empty', null, h('p', { text: 'Nothing here yet.' })))));
    }
  };
})();
