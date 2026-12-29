(function () {
  var WP = window.WP, A = WP.app, h = A.h, S = WP.store, D = WP.dates;
  var FIELDS = [['date', 'Date'], ['distance', 'Distance (m)'], ['duration', 'Duration'], ['pace', 'Pace /100 m'], ['hr', 'Avg heart rate'], ['kcal', 'Calories'], ['strokes', 'Total strokes'], ['swolf', 'Avg SWOLF']];
  var draft = null, busy = '', picks = 0;

  function parse(text) {
    function m(re) { var x = text.match(re); return x ? x.slice(1) : null; }
    function one(re) { var x = m(re); return x ? x[0].replace(/,/g, '') : ''; }
    var d = { distance: '', date: '', pace: '' };
    var dist = m(/(?:^|[^\/\d,])(\d{1,2},\d{3}|[1-9]\d{1,4})[ \t]*m\b/); if (dist) d.distance = dist[0].replace(',', '');
    var day = m(/\b(\d{1,2})[ \t]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/);
    if (day) {
      var month = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(day[1]) / 3 + 1, year = +one(/\b(20\d\d)\b/) || new Date().getFullYear();
      var iso = function (y) { return y + '-' + ('0' + month).slice(-2) + '-' + ('0' + day[0]).slice(-2); };
      d.date = iso(year) > A.today() ? iso(year - 1) : iso(year);
    }
    d.duration = one(/duration[\s\S]*?\b((?:\d{1,2}:)?\d{1,2}:\d{2})\b/i);
    var pace = m(/(\d{1,2})[ \t]*['’°][ \t]*(\d{2})/); if (pace) d.pace = +pace[0] + ':' + pace[1];
    d.hr = one(/(\d{2,3})[ \t]*bpm/i);
    d.kcal = one(/(\d[\d,]*)[ \t]*kcal/i);
    var last = m(/SWOLF\D*?(\d{2,5})\D+(\d{2,3})/i);
    d.strokes = last ? last[0] : ''; d.swolf = last ? last[1] : '';
    return d;
  }

  function library() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      s.onload = ok; s.onerror = function () { s.remove(); no(); };
      document.head.appendChild(s);
    });
  }
  /* Samsung Health mixes white-on-blue and coloured text, so the picture is read twice. */
  function prepare(img, whiteText) {
    var c = document.createElement('canvas'), k = Math.min(1, 1080 / img.width);
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    var g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    var im = g.getImageData(0, 0, c.width, c.height), p = im.data;
    for (var i = 0; i < p.length; i += 4) {
      var dark = whiteText ? (p[i] > 170 && p[i + 1] > 200 && p[i + 2] > 200) : (p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114 < 200);
      p[i] = p[i + 1] = p[i + 2] = dark ? 0 : 255;
    }
    g.putImageData(im, 0, 0); return c;
  }
  function read() {
    var file = this.files[0]; if (!file || busy) return;
    busy = 'Reading… the first time can take a minute.'; A.render();
    var url = URL.createObjectURL(file), img = new Image(), worker;
    new Promise(function (ok, no) { img.onload = ok; img.onerror = no; img.src = url; })
      .then(library)
      .then(function () { return window.Tesseract.createWorker('eng'); })
      .then(function (w) { worker = w; return w.setParameters({ tessedit_pageseg_mode: '11' }); })
      .then(function () { return worker.recognize(prepare(img, false)); })
      .then(function (a) { return worker.recognize(prepare(img, true)).then(function (b) { draft = parse(a.data.text + '\n' + b.data.text); }); })
      .catch(function () { A.toast('Could not read it. Check your connection and try again.'); })
      .then(function () { if (worker) worker.terminate(); URL.revokeObjectURL(url); busy = ''; picks++; A.render(); });
  }
  function save(e) {
    e.preventDefault();
    if (!D.isDateStr(draft.date)) { A.toast('Choose the date first'); return; }
    var x = {}; FIELDS.slice(1).forEach(function (f) { if (String(draft[f[0]] || '').trim()) x[f[0]] = String(draft[f[0]]).trim(); });
    var date = draft.date, before = S.get().activity.swim[date];
    S.change(function (s) { s.activity.swim[date] = Object.keys(x).length ? x : 1; });
    A.toast('Swim saved', function () { S.change(function (s) { if (before) s.activity.swim[date] = before; else delete s.activity.swim[date]; }); });
    draft = null; A.render();
  }
  function line(date, x) {
    var parts = [x.distance && x.distance + ' m', x.duration, x.pace && x.pace + ' /100 m', x.hr && x.hr + ' bpm', x.kcal && x.kcal + ' kcal', x.strokes && x.strokes + ' strokes', x.swolf && 'SWOLF ' + x.swolf];
    return h('li', { key: date, style: 'padding:.4rem 0;border-bottom:1px solid var(--hair)' },
      h('button.link', { type: 'button', text: D.label(date, A.today(), { long: true }), onclick: function () { draft = Object.assign({ date: date }, x); A.render(); } }),
      h('small', { text: parts.filter(Boolean).join(' · '), style: 'display:block;color:var(--mist)' }));
  }
  WP.swimExtras = function () {
    var swims = S.get().activity.swim;
    var recent = Object.keys(swims).filter(function (d) { return swims[d] !== 1; }).sort().reverse().slice(0, 5);
    return h('div', { key: 'swimx', style: 'display:flex;flex-direction:column;gap:.5rem' },
      busy ? h('p', { key: 'busy', text: busy }) : h('label', { key: 'pick-' + picks }, 'Add from screenshot ', h('input', { type: 'file', accept: 'image/*', onchange: read })),
      draft ? h('form', { key: 'draft', onsubmit: save, style: 'display:grid;grid-template-columns:1fr 1fr;gap:.5rem' },
        h('p', { text: 'Check these, then save.', style: 'grid-column:1/-1;margin:0' }),
        FIELDS.map(function (f) {
          return h('label', { key: f[0] }, f[1], h('input.field', { type: f[0] === 'date' ? 'date' : 'text', value: draft[f[0]] || '', 'data-fk': 'sw-' + f[0], style: 'width:100%', oninput: function () { draft[f[0]] = this.value; } }));
        }),
        h('button.btn.solid', { type: 'submit', text: 'Save swim' }),
        h('button.btn', { type: 'button', text: 'Cancel', onclick: function () { draft = null; A.render(); } })) : null,
      h('ul', { key: 'recent', style: 'list-style:none;padding:0;margin:0' }, recent.map(function (d) { return line(d, swims[d]); })));
  };
  WP.parseSwim = parse;
})();
