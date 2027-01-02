(function () {
  var WP = window.WP, S = WP.store, C = window.PLANNER_SYNC || {};
  var SK = 'winterPlanner.session', BK = 'winterPlanner.syncBase';
  var ready = C.url && C.key, busy = false, applying = false, timer, note = '';
  var base = (C.url || '').trim().replace(/\/(rest\/v1)?\/?$/, '');
  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function plain(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join() + ']';
    if (plain(v)) return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(v[k]); }).join() + '}';
    return JSON.stringify(v);
  }
  function same(a, b) { return stable(a) === stable(b); }
  function byId(a) { return Array.isArray(a) && a.every(function (x) { return x && x.id; }); }
  /* Three-way merge: keep both devices' changes; if both edited one value, "mine" wins. */
  function merge(was, mine, theirs) {
    if (same(mine, was)) return theirs;
    if (same(theirs, was) || same(mine, theirs)) return mine;
    if (byId(mine) && byId(theirs)) {
      var index = function (a) { var o = {}; (a || []).forEach(function (x) { o[x.id] = x; }); return o; };
      var w = index(was), m = index(mine), t = index(theirs);
      return Object.keys(Object.assign({}, t, m)).map(function (id) { return merge(w[id], m[id], t[id]); }).filter(Boolean);
    }
    if (plain(mine) && plain(theirs)) {
      var out = {};
      Object.keys(Object.assign({}, theirs, mine)).forEach(function (k) {
        var v = merge(plain(was) ? was[k] : undefined, mine[k], theirs[k]);
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    return mine;
  }
  function call(path, opts, token) {
    var h = { apikey: C.key, 'Content-Type': 'application/json', Prefer: (opts && opts.prefer) || 'return=representation' };
    if (token) h.Authorization = 'Bearer ' + token;
    return fetch(base + path, Object.assign({ headers: h, cache: 'no-store' }, opts)).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error_description || j.msg || j.message || 'Error ' + r.status);
        return j;
      });
    });
  }
  function auth(type, body) {
    return call('/auth/v1/token?grant_type=' + type, { method: 'POST', body: JSON.stringify(body) }).then(function (j) {
      var s = { token: j.access_token, refresh: j.refresh_token, id: j.user.id, email: j.user.email, until: Date.now() + (j.expires_in - 60) * 1000 };
      set(SK, s); return s;
    });
  }
  function local() { return JSON.parse(S.exportText()).data; }
  function empty(d) { return !d.items.length && !d.habits.length && !d.goals.length && !d.library.length && !d.favourites.length && !d.money.bills.length && !d.money.bets.length && !d.money.sports.length && !d.move.tasks.length && !d.wishlist.length && !Object.keys(d.water).length && !Object.keys(d.journal).length; }
  function apply(d) {
    if (same(d, local())) return;
    set('winterPlanner.beforeSync', local());
    applying = true;
    try { S.importText(JSON.stringify({ app: 'winter-planner', data: d })); } finally { applying = false; }
  }
  function say(t) { note = t; var el = document.getElementById('sync-note'); if (el) el.textContent = t; }
  function run() {
    var s = get(SK);
    if (!ready || !s || busy) return;
    busy = true;
    var fresh = Date.now() < s.until ? Promise.resolve(s) : auth('refresh_token', { refresh_token: s.refresh });
    fresh.then(function (s) {
      var q = '/rest/v1/planner?user_id=eq.' + s.id;
      var seen = get(BK);
      return call(q + '&select=rev', {}, s.token).then(function (head) {
        if (seen && seen.id === s.id && head[0] && head[0].rev === seen.rev && same(local(), seen.data)) return [{ rev: seen.rev, data: seen.data }];
        return call(q + '&select=data,rev', {}, s.token);
      }).then(function (rows) {
        var row = rows[0], last = get(BK), mine = local(), next = mine;
        if (last && last.id !== s.id) last = null;
        if (row) next = last ? merge(last.data, mine, row.data) : empty(mine) ? row.data : merge(undefined, row.data, mine);
        var done = function (d, rev) { set(BK, { id: s.id, data: d, rev: rev }); say('Synced at ' + new Date().toLocaleTimeString()); };
        if (row && same(next, row.data)) { apply(next); return done(local(), row.rev); }
        var send = row
          ? call(q + '&rev=eq.' + row.rev, { method: 'PATCH', body: JSON.stringify({ data: next, rev: row.rev + 1 }) }, s.token)
          : call('/rest/v1/planner', { method: 'POST', body: JSON.stringify({ user_id: s.id, data: next, rev: 1 }) }, s.token);
        return send.then(function (saved) {
          if (!saved.length) return later();
          var now = merge(mine, local(), next);
          apply(now); done(next, saved[0].rev);
          if (!same(now, next)) later();
        });
      });
    }).catch(function (e) { say('Not synced: ' + e.message); }).then(function () { busy = false; });
  }
  WP.cloud = function () {
    var s = get(SK);
    if (!ready || !s) return Promise.resolve(null);
    var fresh = Date.now() < s.until ? Promise.resolve(s) : auth('refresh_token', { refresh_token: s.refresh });
    return fresh.then(function (s) { return { id: s.id, call: function (path, opts) { return call(path, opts || {}, s.token); } }; });
  };
  function later() { clearTimeout(timer); timer = setTimeout(run, 2000); }
  WP.syncUI = function () {
    var d = document.createElement('dialog'), s = get(SK);
    d.style.cssText = 'background:#0b1320;color:#fff;border:1px solid #456;border-radius:16px;padding:20px;width:min(90vw,340px)';
    var field = 'display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:10px;font-size:16px';
    d.innerHTML = '<h3>Sync between devices</h3>' + (!ready ? '<p>Add your Supabase details to config.js first.</p>'
      : s ? '<p>Signed in.</p><button data-a="now">Sync now</button> <button data-a="out">Sign out</button>'
      : '<input type="email" placeholder="Email" style="' + field + '"><input type="password" placeholder="Password" style="' + field + '"><button data-a="in">Sign in</button>')
      + ' <button data-a="close">Close</button><p id="sync-note"></p>';
    d.addEventListener('click', function (e) {
      var a = e.target.getAttribute('data-a');
      if (a === 'now') run();
      if (a === 'out') { set(SK, null); set(BK, null); d.close(); }
      if (a === 'close') d.close();
      if (a === 'in') {
        say('Signing in…');
        auth('password', { email: d.querySelector('[type=email]').value.trim(), password: d.querySelector('[type=password]').value })
          .then(function () { d.close(); WP.syncUI(); run(); }).catch(function (err) { say(err.message); });
      }
    });
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); d.showModal(); say(note);
  };
  S.on(function (why) { if (!applying && why === 'change') later(); });
  document.addEventListener('visibilitychange', run);
  window.addEventListener('online', run);
  setInterval(function () { if (!document.hidden) run(); }, 30000);
  run();
})();
