(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var all = {}, db = null, month = null, busy = false, status = '';
  function redraw() { if (!A.editing()) A.render(); }
  function put(x) { all[x.date] = x; if (db) db.transaction('days', 'readwrite').objectStore('days').put(x); }
  function save(date, image, text) {
    put({ date: date, image: image, text: text, at: Date.now(), dirty: true });
    if (image) S.change(function (s) { s.items.forEach(function (i) { if (i.id === 'photo-' + date) { i.done = true; i.doneAt = A.today(); } }); });
    A.render(); sync();
  }
  /* One to-do a day during 2027. Older unticked photo prompts are cleared so they don't pile up. */
  function prompt() {
    var t = A.today(), K = 'winterPlanner.photoPrompt';
    try { if (t.slice(0, 4) !== '2027' || localStorage.getItem(K) === t) return; localStorage.setItem(K, t); } catch (e) { return; }
    var id = 'photo-' + t, has = !!(all[t] && all[t].image);
    S.change(function (s) {
      s.items = s.items.filter(function (i) { return i.id.indexOf('photo-') !== 0 || i.done || i.date >= t; });
      if (!s.items.some(function (i) { return i.id === id; })) s.items.push({ id: id, title: 'Add today’s photo to your journal', date: t, time: null, dur: null, done: has });
    });
    redraw();
  }
  function sync() {
    if (!db || busy || !WP.cloud) return;
    busy = true;
    WP.cloud().then(function (c) {
      if (!c) return;
      var table = '/rest/v1/planner_photos', mine = table + '?user_id=eq.' + c.id;
      return c.call(mine + '&select=day,at').then(function (rows) {
        var remote = {}, chain = Promise.resolve(), changed = false;
        rows.forEach(function (r) {
          remote[r.day] = +r.at;
          if (!all[r.day] || +r.at > all[r.day].at) chain = chain.then(function () {
            return c.call(mine + '&day=eq.' + r.day + '&select=data,at').then(function (got) {
              if (got[0]) { put({ date: r.day, image: got[0].data.image || '', text: got[0].data.text || '', at: +got[0].at, dirty: false }); changed = true; }
            });
          });
        });
        Object.keys(all).forEach(function (d) {
          chain = chain.then(function () {
            var x = all[d];
            if (!x.dirty || remote[d] > x.at) return;
            return c.call(table, { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: JSON.stringify({ user_id: c.id, day: d, at: x.at, data: { image: x.image, text: x.text } }) })
              .then(function () { if (all[d] === x) { x.dirty = false; put(x); } });
          });
        });
        return chain.then(function () { status = ''; if (changed) redraw(); });
      });
    }).catch(function (e) { status = 'Photos not synced: ' + e.message; }).then(function () { busy = false; });
  }
  function choose(date, file) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      save(date, c.toDataURL('image/jpeg', 0.75), all[date] ? all[date].text : '');
    };
    img.onerror = function () { URL.revokeObjectURL(url); A.toast('That picture could not be read'); };
    img.src = url;
  }
  WP.photoBlock = function (day) {
    var x = all[day] || { image: '', text: '' };
    return h('div', { key: 'ph-' + day + x.at, style: 'display:flex;flex-direction:column;gap:.4rem;flex:none' },
      x.image ? h('img', { src: x.image, alt: x.text || 'Photo of the day', style: 'max-height:14rem;max-width:100%;object-fit:contain;border-radius:.6rem;align-self:center' }) : null,
      x.image ? h('button.btn.small', { type: 'button', text: 'Delete photo', style: 'align-self:center', onclick: function () {
        var old = all[day]; save(day, '', '');
        A.toast('Photo deleted', function () { save(day, old.image, old.text); });
      } }) : null,
      h('label', null, x.image ? 'Change photo ' : 'Add a photo ', h('input', { type: 'file', accept: 'image/*', onchange: function () { if (this.files[0]) choose(day, this.files[0]); } })),
      h('input.field', { type: 'text', value: x.text, maxlength: 140, placeholder: 'A line about this photo', 'aria-label': 'Photo caption', 'data-fk': 'ph-text-' + day, onchange: function () { save(day, all[day] ? all[day].image : '', this.value.trim()); } }),
      status ? h('small', { text: status }) : null);
  };
  WP.scrapbook = function (go) {
    var days = Object.keys(all).filter(function (d) { return all[d].image; }).sort();
    var months = days.map(function (d) { return d.slice(0, 7); }).filter(function (m, i, a) { return a.indexOf(m) === i; });
    var show = months.indexOf(month) >= 0 ? month : months[months.length - 1];
    var name = function (m) { return new Date(m + '-15T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
    return h('section.panel.glass.lens.scrapbook', { key: 'scrap', 'aria-label': 'Scrapbook', style: 'order:3;flex:none;gap:.8rem' },
      h('h2', { text: 'Scrapbook' }),
      months.length ? h('div.seg', { style: 'flex-wrap:wrap' }, months.map(function (m) {
        return h('button', { type: 'button', text: name(m), 'aria-pressed': String(m === show), onclick: function () { month = m; A.render(); } });
      })) : h('p', { text: 'Your photos will appear here.' }),
      h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr));gap:1.2rem .9rem;padding:.6rem .2rem' }, days.filter(function (d) { return d.slice(0, 7) === show; }).map(function (d) {
        var tilt = (+d.slice(8) * 7) % 9 - 4;
        return h('button', { key: 'sc-' + d, type: 'button', onclick: function () { go(d); },
          style: 'position:relative;align-self:start;background:#f1ece0;color:#1b2740;padding:.45rem .45rem .6rem;border-radius:.3rem;box-shadow:0 .5rem 1rem rgba(0,0,0,.45);transform:rotate(' + tilt + 'deg);text-align:center' },
          h('i', { 'aria-hidden': 'true', style: 'position:absolute;top:-.5rem;left:32%;width:36%;height:1rem;background:rgba(242,184,102,.75)' }),
          h('img', { src: all[d].image, alt: '', loading: 'lazy', style: 'display:block;width:100%;aspect-ratio:1;object-fit:cover' }),
          h('small', { text: D.label(d, A.today()), style: 'display:block;margin-top:.35rem;opacity:.65' }),
          all[d].text ? h('span', { text: all[d].text, dir: 'auto', style: 'display:block;font:italic .95rem Georgia,serif;overflow-wrap:anywhere' }) : null);
      })));
  };
  try {
    var open = indexedDB.open('winterPlannerPhotos', 1);
    open.onupgradeneeded = function () { open.result.createObjectStore('days', { keyPath: 'date' }); };
    open.onsuccess = function () {
      db = open.result;
      db.transaction('days').objectStore('days').getAll().onsuccess = function (e) {
        e.target.result.forEach(function (x) { all[x.date] = x; }); redraw(); prompt(); sync();
      };
    };
  } catch (e) { }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  setInterval(function () { if (!document.hidden) { prompt(); sync(); } }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { prompt(); sync(); } });
})();
