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
  function freshWish() { return { id: null, title: '', shop: '', link: '', image: '' }; }
  var w = freshWish(), wpicks = 0;
  function wishReset() { w = freshWish(); wpicks++; }
  function wfield(key, label, max) {
    return h('input.field', { type: 'text', value: w[key], 'data-fk': 'wish-' + key, placeholder: label, 'aria-label': label, maxlength: max, style: 'flex:1 1 12rem', oninput: function () { w[key] = this.value; } });
  }
  function wishPicture() {
    var file = this.files[0]; if (!file) return;
    var img = new Image(), url = URL.createObjectURL(file), target = w;
    img.onload = function () {
      var k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      var g = c.getContext('2d'); g.fillStyle = '#0b1320'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      target.image = c.toDataURL('image/jpeg', 0.7); URL.revokeObjectURL(url); A.render();
    };
    img.onerror = function () { URL.revokeObjectURL(url); A.toast('That picture could not be read'); };
    img.src = url;
  }
  function wishSave(e) {
    e.preventDefault();
    if (!w.title.trim()) { A.toast('Add the item name first'); return; }
    var link = w.link.trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    var x = { id: w.id || S.uid(), title: w.title.trim(), shop: w.shop.trim(), link: link, image: w.image };
    S.change(function (s) { var i = s.wishlist.findIndex(function (o) { return o.id === x.id; }); if (i < 0) s.wishlist.push(x); else s.wishlist[i] = x; });
    wishReset(); A.render();
  }
  function wishCard(x) {
    return h('li.glass', { key: x.id, style: 'border-radius:1rem;padding:.6rem;display:flex;flex-direction:column;gap:.35rem;overflow-wrap:anywhere' },
      x.image ? h('img', { src: x.image, alt: x.title, style: 'width:100%;aspect-ratio:1;object-fit:cover;border-radius:.6rem' }) : null,
      h('strong', { text: x.title, dir: 'auto' }),
      x.shop ? h('small', { text: 'From ' + x.shop, style: 'color:var(--mist)' }) : null,
      /^https?:\/\//i.test(x.link) ? h('a.btn.small', { href: x.link, target: '_blank', rel: 'noopener noreferrer', text: 'View item' }) : null,
      h('div', { style: 'display:flex;gap:.4rem;flex-wrap:wrap' },
        h('button.btn.small', { type: 'button', text: 'Edit', onclick: function () { w = Object.assign({}, x); wpicks++; A.render(); } }),
        h('button.btn.small', { type: 'button', text: 'Delete', onclick: function () {
          S.change(function (s) { s.wishlist = s.wishlist.filter(function (o) { return o.id !== x.id; }); });
          if (w.id === x.id) wishReset();
          A.toast('Removed', function () { S.change(function (s) { s.wishlist.push(x); }); });
        } })));
  }
  function wishPanel() {
    var list = S.get().wishlist.slice().reverse();
    return h('section.panel.glass.lens.wishlist', { key: 'wish', 'aria-label': 'Wishlist', style: 'gap:.8rem;flex:none' },
      h('h2', { text: 'Wishlist' }),
      h('form', { onsubmit: wishSave, style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:center' },
        wfield('title', 'Item', 200), wfield('shop', 'Where to buy', 100), wfield('link', 'Link to item', 1000),
        h('label', { key: 'wpic-' + wpicks, style: 'flex:1 1 100%' }, 'Picture ', h('input', { type: 'file', accept: 'image/*', onchange: wishPicture })),
        w.image ? h('img', { key: 'wprev', src: w.image, alt: 'Selected picture', style: 'height:4rem;border-radius:.5rem' }) : null,
        h('button.btn.solid', { type: 'submit', text: w.id ? 'Save changes' : 'Add to wishlist' }),
        w.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { wishReset(); A.render(); } }) : null),
      list.length ? h('ul', { style: 'list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem' }, list.map(wishCard))
        : h('p', { text: 'Nothing on your wishlist yet.' }));
  }
  A.views.favourites = {
    render: function (box) {
      var list = S.get().favourites.slice().reverse();
      A.patch(box, h('div.pageview.favouritesview', null, h('div.bar', null, h('h1.title', { text: 'Lists' })),
        h('section.panel.glass.lens', { 'aria-label': 'Favourites', style: 'gap:.8rem;flex:none' },
          h('h2', { text: 'Favourites' }),
          h('form', { onsubmit: save, style: 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:center' },
            field('title', 'What are you enjoying?', 200), field('note', 'Note (optional)', 500),
            h('label', { key: 'pic-' + picks, style: 'flex:1 1 100%' }, 'Picture ', h('input', { type: 'file', accept: 'image/*', onchange: choose })),
            f.image ? h('img', { key: 'preview', src: f.image, alt: 'Selected picture', style: 'height:4rem;border-radius:.5rem' }) : null,
            f.image ? h('button.btn.small', { key: 'nopic', type: 'button', text: 'Remove picture', onclick: function () { f.image = ''; picks++; A.render(); } }) : null,
            h('button.btn.solid', { type: 'submit', text: f.id ? 'Save changes' : 'Add' }),
            f.id ? h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { reset(); A.render(); } }) : null),
          list.length ? h('div.scroll', null, h('ul', { style: 'list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem' }, list.map(card)))
            : h('div.empty', null, h('p', { text: 'Nothing here yet.' }))), wishPanel()));
    }
  };
})();
