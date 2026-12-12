(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MODS = [
    ['Data Detective', 'Module 1', 'Fundamentals: what a database is, where data lives, why not a spreadsheet, how a DBMS is built.'],
    ['Schema Sculptor', 'Module 2', 'Designing: tables, keys and relationships, ER diagrams, turning a diagram into a schema.'],
    ['Query Master', 'Module 3', 'SQL: create tables, insert, filter, sort, group and count, subqueries.'],
    ['Performance Tuner', 'Module 4', 'Key concepts: joins, views, indexes, transactions, ACID, concurrency.'],
    ['System Guardian', 'Module 5', 'Security, integrity, normal forms, scaling and recovery.']
  ];
  var KEY = 'cinemahub-db-v1', FKEY = 'cinemahub-flags-v1';
  var SQLJS, db, xlog = [], lit = {}, flags = {};
  var S = { tab: 'use', sub: { inside: 'tables', brk: 'clash' }, f: { q: '', genre: '', lang: '', sort: 'title' }, movie: null, show: null, sel: [], tableShown: null, ask: 'SELECT title, minutes FROM movies WHERE minutes > 120 ORDER BY minutes', askOut: null, msg: '' };
  var LAB = {};
  var EMO = { Drama: '\uD83C\uDF27\uFE0F', Sports: '\uD83C\uDFCF', Comedy: '\uD83C\uDF75', Thriller: '\uD83D\uDD75\uFE0F', Family: '\uD83C\uDFEE' };

  /* ---------- storage ---------- */
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
  function unb64(t) { var s = atob(t), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function save() { try { var d = db.export(); db.run('PRAGMA foreign_keys = ON'); localStorage.setItem(KEY, b64(d)); } catch (e) { S.storeWarn = true; } }
  function loadFlags() { try { flags = JSON.parse(localStorage.getItem(FKEY) || '{}'); } catch (e) { flags = {}; } }
  function saveFlags() { try { localStorage.setItem(FKEY, JSON.stringify(flags)); } catch (e) {} }
  function freshDb() { var d = new SQLJS.Database(); d.exec(window.CINE_SCHEMA); d.exec(window.CINE_SEED); return d; }
  function openDb() {
    var t = null; try { t = localStorage.getItem(KEY); } catch (e) {}
    if (t) { try { db = new SQLJS.Database(unb64(t)); db.run('PRAGMA foreign_keys = ON'); db.exec('SELECT COUNT(*) FROM bookings'); return; } catch (e) {} }
    db = freshDb(); save();
  }

  /* ---------- X-ray ---------- */
  function tagOf(sql) {
    var w = (sql.trim().split(/\s+/)[0] || '').toUpperCase();
    if (/^(CREATE|ALTER|DROP)$/.test(w)) return 'DDL';
    if (/^(INSERT|UPDATE|DELETE)$/.test(w)) return 'DML';
    if (/^(SELECT|PRAGMA|EXPLAIN|WITH)$/.test(w)) return 'DQL';
    if (/^(BEGIN|COMMIT|ROLLBACK|SAVEPOINT)$/.test(w)) return 'TCL';
    if (/^(GRANT|REVOKE)$/.test(w)) return 'DCL';
    return 'DQL';
  }
  function shown(sql, params) { var i = 0; return sql.replace(/\?/g, function () { var v = params[i++]; return typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'"; }); }
  function light(n, note) { if (n) { lit[n] = 1; } if (note) { $('railnote').textContent = (n ? MODS[n - 1][1] + ' (' + MODS[n - 1][0] + '): ' : '') + note; } drawRail(n); }
  function log(entry) { xlog.unshift(entry); if (xlog.length > 40) xlog.pop(); drawX(); }
  /* Run SQL against any database, log it to the X-ray. opts: {say, mod, note, lab, fatal} */
  function X(d, sql, params, o) {
    o = o || {}; params = params || [];
    var t0 = performance.now(), res = null, err = null;
    try { res = d.exec(sql, params); } catch (e) { err = e.message || String(e); }
    var ms = performance.now() - t0;
    log({ tag: o.tag || tagOf(sql), say: err ? (o.errSay || 'The database refused this step.') : (o.say || ''), sql: shown(sql, params), ms: ms, err: err, lab: !!o.lab });
    if (o.mod) light(o.mod, err && o.errNote ? o.errNote : o.note);
    if (err && o.fatal) { var x = new Error(err); x.logged = true; throw x; }
    return { rows: res && res[0] ? res[0].values : [], cols: res && res[0] ? res[0].columns : [], err: err, ms: ms };
  }
  function Q(sql, params) { var r = db.exec(sql, params || []); return r[0] ? r[0].values : []; }
  function drawX() {
    var el = $('xlist');
    if (!xlog.length) { el.innerHTML = '<p class="muted pad">Nothing yet. Book a ticket or search for a movie and each step shows up here.</p>'; return; }
    el.innerHTML = xlog.map(function (x) {
      return '<div class="xi' + (x.err ? ' err' : '') + '"><div class="top2"><span class="tag ' + x.tag + '">' + x.tag + '</span>' + (x.lab ? '<span class="pill">lab</span>' : '') + '<span class="say">' + esc(x.say) + '</span><span class="ms">' + (x.ms < 0.1 ? '<0.1' : x.ms.toFixed(1)) + ' ms</span></div><code class="sql">' + esc(x.sql) + '</code>' + (x.err ? '<div class="say" style="margin-top:4px"><b>Error:</b> ' + esc(x.err) + '</div>' : '') + '</div>';
    }).join('');
  }
  function drawRail(now) {
    $('rail').innerHTML = MODS.map(function (m, i) {
      return '<button class="tile' + (lit[i + 1] ? ' lit' : '') + (now === i + 1 ? ' now' : '') + '" data-a="rail" data-n="' + (i + 1) + '"><i>' + (i + 1) + '</i>' + esc(m[0]) + '<small>' + m[1] + '</small></button>';
    }).join('');
  }
  function mark(k) { if (!flags[k]) { flags[k] = 1; saveFlags(); } }

  /* ---------- tabs ---------- */
  var TABS = [['use', 'Use the app'], ['inside', 'Look inside'], ['brk', 'Break it'], ['map', 'Build map']];
  function drawTabs() {
    $('tabs').innerHTML = TABS.map(function (t) { return '<button class="tab" role="tab" aria-selected="' + (S.tab === t[0]) + '" data-a="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('');
  }
  function render() { drawTabs(); drawRail(); ({ use: vUse, inside: vInside, brk: vBreak, map: vMap })[S.tab](); }

  /* ---------- USE ---------- */
  function money(n) { return '\u20B9' + n; }
  function wallet() { return Q('SELECT wallet FROM customers WHERE id = 1')[0][0]; }
  function vUse() {
    var missions = [
      ['book', 'Book a ticket', 'Pick a movie, a show and a seat, then book.'],
      ['reload', 'Reload the page', 'Press Reload page below. Then open My bookings.'],
      ['search', 'Search and filter', 'Type in the search box or pick a genre.'],
      ['refuse', 'Break it on purpose', 'Pick more seats than your wallet can pay for, then book. Watch the X-ray.']
    ];
    var h = '<h2>Use the app</h2><p class="muted">Four missions. Watch the X-ray on the right after every click.</p><div class="missions">' +
      missions.map(function (m) { return '<div class="mi' + (flags[m[0]] ? ' done' : '') + '"><b>' + m[1] + '</b>' + m[2] + '</div>'; }).join('') + '</div>';
    if (S.msg) h += '<div class="note ' + (S.msgKind || '') + '" role="status">' + S.msg + '</div>';
    h += '<div class="row"><span class="wallet"><small>WALLET</small>Your wallet: ' + money(wallet()) + '</span><button class="btn" data-a="reload">Reload page</button><button class="btn" data-a="reset">Reset my data</button></div>';
    h += '<h3>1. Find a movie</h3><div class="row"><input id="fq" data-f="q" placeholder="Search a title" aria-label="Search a title" value="' + esc(S.f.q) + '">' +
      sel('genre', 'Genre', ['', 'Comedy', 'Drama', 'Family', 'Sports', 'Thriller']) + sel('lang', 'Language', ['', 'English', 'Hindi', 'Tamil']) +
      '<select data-f="sort" aria-label="Sort by">' + [['title', 'Sort: title'], ['minutes', 'Sort: length'], ['genre', 'Sort: genre']].map(function (o) { return '<option value="' + o[0] + '"' + (S.f.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    var mv = movieQuery(false);
    h += '<div class="cards">' + mv.rows.map(function (r) { return '<button class="card' + (S.movie === r[0] ? ' on' : '') + '" data-a="movie" data-id="' + r[0] + '"><div class="poster ' + esc(r[2]) + '" aria-hidden="true">' + (EMO[r[2]] || '\uD83C\uDF9E\uFE0F') + '</div><div class="cmeta"><b>' + esc(r[1]) + '</b><span>' + esc(r[2]) + ' \u00B7 ' + esc(r[3]) + ' \u00B7 ' + r[4] + ' min</span></div></button>'; }).join('') + (mv.rows.length ? '' : '<p class="muted">No movie matches. The database returned zero rows.</p>') + '</div>';
    if (S.movie) {
      var sh = Q('SELECT s.id, t.name, t.city, s.starts_at, s.price FROM shows s JOIN theatres t ON t.id = s.theatre_id WHERE s.movie_id = ? ORDER BY s.starts_at', [S.movie]);
      h += '<h3>2. Pick a show</h3><div class="cards">' + sh.map(function (r) { return '<button class="card showcard' + (S.show === r[0] ? ' on' : '') + '" data-a="show" data-id="' + r[0] + '"><b>' + esc(r[3].slice(5)) + ' \u00B7 <span class="pr">' + money(r[4]) + '</span></b><span>' + esc(r[1]) + ', ' + esc(r[2]) + '</span></button>'; }).join('') + '</div>';
    }
    if (S.show) h += seatMap();
    h += myBookings();
    $('view').innerHTML = h;
  }
  function sel(k, label, opts) { return '<select data-f="' + k + '" aria-label="' + label + '">' + opts.map(function (o) { return '<option value="' + o + '"' + (S.f[k] === o ? ' selected' : '') + '>' + (o || label + ': all') + '</option>'; }).join('') + '</select>'; }
  function movieQuery(doLog) {
    var c = [], p = [];
    if (S.f.q.trim()) { c.push('title LIKE ?'); p.push('%' + S.f.q.trim() + '%'); }
    if (S.f.genre) { c.push('genre = ?'); p.push(S.f.genre); }
    if (S.f.lang) { c.push('language = ?'); p.push(S.f.lang); }
    var col = { title: 'title', minutes: 'minutes', genre: 'genre' }[S.f.sort] || 'title';
    var sql = 'SELECT id, title, genre, language, minutes FROM movies' + (c.length ? ' WHERE ' + c.join(' AND ') : '') + ' ORDER BY ' + col;
    if (!doLog) { var r = db.exec(sql, p); return { rows: r[0] ? r[0].values : [] }; }
    var o = X(db, sql, p, { say: 'The app asked for movies that match your search, in the order you chose. Reading changes nothing.', mod: 3, note: 'A search box is a SELECT with a WHERE and an ORDER BY.' });
    mark('search'); return o;
  }
  function seatMap() {
    var info = Q('SELECT s.price, t.name, s.starts_at FROM shows s JOIN theatres t ON t.id = s.theatre_id WHERE s.id = ?', [S.show])[0];
    var taken = {}; Q('SELECT seat FROM bookings WHERE show_id = ?', [S.show]).forEach(function (r) { taken[r[0]] = 1; });
    var h = '<h3>3. Pick seats</h3><p class="muted">' + esc(info[1]) + ' \u00B7 ' + esc(info[2].slice(5)) + ' \u00B7 ' + money(info[0]) + ' per seat. Grey seats are already booked.</p><div class="screen">SCREEN</div><div class="seatgrid">';
    ['A', 'B', 'C', 'D'].forEach(function (r) {
      h += '<span class="rl">' + r + '</span>';
      for (var n = 1; n <= 6; n++) { var s = r + n, t = taken[s], on = S.sel.indexOf(s) >= 0; h += '<button class="seat' + (t ? ' taken' : '') + (on ? ' sel' : '') + '" ' + (t ? 'disabled aria-label="Seat ' + s + ' booked"' : 'data-a="seat" data-s="' + s + '" aria-label="Seat ' + s + (on ? ' selected' : '') + '"') + '>' + s + '</button>'; }
    });
    h += '</div><div class="legend"><span>Free</span><span>Yours</span><span>Booked</span></div>';
    h += '<div class="row"><button class="btn pri" data-a="book"' + (S.sel.length ? '' : ' disabled') + '>Book ' + S.sel.length + ' seat' + (S.sel.length === 1 ? '' : 's') + ' (' + money(S.sel.length * info[0]) + ')</button></div>';
    return h;
  }
  function myBookings() {
    var r = Q('SELECT b.id, m.title, t.name, s.starts_at, b.seat, b.price_paid FROM bookings b JOIN shows s ON s.id = b.show_id JOIN movies m ON m.id = s.movie_id JOIN theatres t ON t.id = s.theatre_id WHERE b.customer_id = 1 ORDER BY b.id');
    var h = '<h3>My bookings</h3>';
    if (!r.length) return h + '<p class="muted">No bookings yet. Book a ticket above.</p>';
    return h + '<div class="tix">' + r.map(function (x) { return '<div class="ticket"><div class="tmain"><b>' + esc(x[1]) + '</b><div>' + esc(x[2]) + ' \u00B7 ' + esc(x[3].slice(5)) + ' \u00B7 booking #' + x[0] + '</div></div><div class="tstub"><span class="seatno">' + x[4] + '</span><span class="pd">' + money(x[5]) + '</span><button class="btn small" data-a="cancel" data-id="' + x[0] + '" data-p="' + x[5] + '">Cancel</button></div></div>'; }).join('') + '</div>';
  }
  function book() {
    var price = Q('SELECT price FROM shows WHERE id = ?', [S.show])[0][0], total = S.sel.length * price, seats = S.sel.slice();
    try {
      X(db, 'BEGIN', [], { say: 'Start a transaction. Every step below happens together, or none of it does.', mod: 4, note: 'A transaction groups steps so they succeed or fail as one.', fatal: true });
      seats.forEach(function (s) { X(db, 'INSERT INTO bookings (customer_id, show_id, seat, price_paid) VALUES (1, ?, ?, ?)', [S.show, s, price], { say: 'Saved seat ' + s + ' as a new row in bookings.', mod: 1, note: 'Your booking is now stored by the DBMS, not by the page.', fatal: true }); });
      X(db, 'UPDATE customers SET wallet = wallet - ? WHERE id = 1', [total], { say: 'Took ' + money(total) + ' from your wallet.', mod: 3, errSay: 'The wallet would go below \u20B90, and the table has a rule against that.', errNote: 'A CHECK rule refused the change, so the database protected itself.', fatal: true });
      X(db, 'COMMIT', [], { say: 'All steps worked, so the database made them permanent.', mod: 4, note: 'COMMIT makes the whole transaction permanent.' });
      save(); mark('book'); S.msg = 'Booked ' + seats.join(', ') + '. Now press Reload page and check My bookings.'; S.msgKind = 'ok'; S.sel = [];
    } catch (e) {
      X(db, 'ROLLBACK', [], { say: 'Something failed, so everything in this transaction was undone. No half-finished booking is left behind.', mod: 4, note: 'ROLLBACK undid the earlier steps. This is the A in ACID: all or nothing.' });
      var left = Q('SELECT COUNT(*) FROM bookings WHERE customer_id = 1 AND show_id = ?', [S.show])[0][0];
      save(); if (/CHECK/i.test(e.message)) mark('refuse');
      S.msg = 'Refused. ' + (/CHECK/i.test(e.message) ? 'You tried to spend ' + money(total) + ' but your wallet has ' + money(wallet()) + '. The booking rows were undone too: you still have ' + left + ' booking' + (left === 1 ? '' : 's') + ' for this show and your wallet is unchanged.' : esc(e.message)); S.msgKind = 'bad'; S.sel = [];
    }
    render();
  }

  /* ---------- LOOK INSIDE ---------- */
  var TABLES = ['movies', 'theatres', 'shows', 'customers', 'bookings'];
  function vInside() {
    var subs = [['tables', 'The tables'], ['diagram', 'ER diagram'], ['sql', 'The SQL that built it'], ['ask', 'Ask a question']];
    var h = '<h2>Look inside</h2><p class="muted">The same app, seen from the database side.</p><div class="subtabs">' + subs.map(function (s) { return '<button class="st" role="tab" aria-selected="' + (S.sub.inside === s[0]) + '" data-a="isub" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (S.sub.inside === 'tables') {
      h += '<p>The app keeps its data in five tables. Pick one to see its columns and first rows.</p><div class="row">' + TABLES.map(function (t) { return '<button class="btn' + (S.tableShown === t ? ' pri' : '') + '" data-a="tbl" data-t="' + t + '">' + t + '</button>'; }).join('') + '</div>';
      if (S.tableShown) {
        var t = S.tableShown, cols = Q('PRAGMA table_info(' + t + ')'), n = Q('SELECT COUNT(*) FROM ' + t)[0][0], rows = db.exec('SELECT * FROM ' + t + ' LIMIT 5');
        h += '<h3>' + t + ' <span class="muted">(' + n + ' rows)</span></h3><div class="tw"><table><thead><tr><th>column</th><th>type</th><th>rules</th></tr></thead><tbody>' + cols.map(function (c) { return '<tr><td>' + c[1] + '</td><td>' + c[2] + '</td><td>' + (c[5] ? '<span class="pill k">primary key</span>' : '') + (c[3] && !c[5] ? '<span class="pill">not null</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
        if (rows[0]) h += '<div class="tw"><table><thead><tr>' + rows[0].columns.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + rows[0].values.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
        h += '<p class="muted">A <b>row</b> is one thing. A <b>column</b> is one fact about it. The primary key is the column that tells rows apart.</p>';
      }
    } else if (S.sub.inside === 'diagram') {
      h += '<p>The five tables and how they link. A line means one table points to a row in another. This is called a relationship.</p>' + diagram() +
        '<div class="two"><div class="box"><b>One-to-many</b><p>One movie has many shows. Each show row stores a <code>movie_id</code> that points to one movie.</p></div><div class="box"><b>Keys</b><p>A <b>primary key</b> (PK) identifies a row. A <b>foreign key</b> (FK) is a column that holds another table\'s primary key.</p></div><div class="box"><b>You will draw this</b><p>In Module 2 you draw an ER diagram like this for a product, then turn it into tables.</p></div></div>';
    } else if (S.sub.inside === 'sql') {
      h += '<p>This is the SQL that created the tables. Statements like <code>CREATE TABLE</code> are DDL. Notice the rules: <code>NOT NULL</code>, <code>UNIQUE</code>, <code>CHECK</code> and <code>REFERENCES</code>.</p><code class="sql">' + esc(window.CINE_SCHEMA.replace('PRAGMA foreign_keys = ON;\n', '').trim()) + '</code><p class="muted">You write statements like these in Module 3.</p>';
    } else {
      h += '<p>Type a question in SQL. This box only reads (SELECT). Your answer appears below and the X-ray shows the step.</p><textarea id="ask" aria-label="SQL question">' + esc(S.ask) + '</textarea><div class="row"><button class="btn pri" data-a="run">Run</button>' +
        [['Short movies', 'SELECT title, minutes FROM movies WHERE minutes < 110'], ['Count bookings per show', 'SELECT show_id, COUNT(*) AS seats FROM bookings GROUP BY show_id ORDER BY seats DESC'], ['Cheapest shows', 'SELECT id, price FROM shows ORDER BY price LIMIT 3']].map(function (x) { return '<button class="btn small" data-a="ex" data-q="' + esc(x[1]) + '">' + x[0] + '</button>'; }).join('') + '</div>';
      if (S.askOut) h += S.askOut.err ? '<div class="note bad">' + esc(S.askOut.err) + '</div>' : '<div class="tw"><table><thead><tr>' + S.askOut.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + S.askOut.rows.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div><p class="muted">' + S.askOut.rows.length + ' row(s).</p>';
    }
    $('view').innerHTML = h;
  }
  function diagram() {
    var B = { movies: [20, 20, ['id PK', 'title', 'genre', 'language', 'minutes']], theatres: [20, 230, ['id PK', 'name', 'city']], shows: [300, 110, ['id PK', 'movie_id FK', 'theatre_id FK', 'starts_at', 'price']], customers: [580, 20, ['id PK', 'name', 'wallet']], bookings: [580, 200, ['id PK', 'customer_id FK', 'show_id FK', 'seat', 'price_paid']] };
    var W = 200, svg = '<svg viewBox="0 0 800 370" width="100%" role="img" aria-label="ER diagram of CinemaHub: movies and theatres link to shows; shows and customers link to bookings" style="max-width:800px;display:block;margin:8px auto">';
    function mid(t, side) { var b = B[t], h = 30 + b[2].length * 22; return side === 'r' ? [b[0] + W, b[1] + h / 2] : side === 'l' ? [b[0], b[1] + h / 2] : [b[0] + W / 2, b[1]]; }
    [['movies', 'r', 'shows', 'l', 'movie_id'], ['theatres', 'r', 'shows', 'l', 'theatre_id'], ['shows', 'r', 'bookings', 'l', 'show_id'], ['customers', 'l', 'bookings', 'l', 'customer_id']].forEach(function (c) {
      var a = mid(c[0], c[1]), z = mid(c[2], c[3]), mx = (a[0] + z[0]) / 2;
      if (c[0] === 'customers') { svg += '<path d="M' + a[0] + ' ' + a[1] + ' C ' + (a[0] - 60) + ' ' + a[1] + ' ' + (z[0] - 60) + ' ' + z[1] + ' ' + z[0] + ' ' + z[1] + '" fill="none" stroke="#94a3b8" stroke-width="2"/>'; }
      else svg += '<path d="M' + a[0] + ' ' + a[1] + ' C ' + mx + ' ' + a[1] + ' ' + mx + ' ' + z[1] + ' ' + z[0] + ' ' + z[1] + '" fill="none" stroke="#94a3b8" stroke-width="2"/>';
    });
    Object.keys(B).forEach(function (t) {
      var b = B[t], h = 30 + b[2].length * 22;
      svg += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + W + '" height="' + h + '" rx="10" fill="#ffffff" stroke="#b9bff7" stroke-width="2"/><rect x="' + b[0] + '" y="' + b[1] + '" width="' + W + '" height="30" rx="10" fill="#e4e7fd"/><text x="' + (b[0] + 12) + '" y="' + (b[1] + 20) + '" font-size="15" font-weight="700" fill="#312e81">' + t + '</text>';
      b[2].forEach(function (c, i) { svg += '<text x="' + (b[0] + 12) + '" y="' + (b[1] + 48 + i * 22) + '" font-size="14" fill="#1f2937">' + c + '</text>'; });
    });
    return svg + '</svg>';
  }

  /* ---------- BREAK IT ---------- */
  var DEMOS = [['clash', 'Last-seat clash'], ['index', 'Slow search'], ['messy', 'Messy sheet'], ['roles', 'Viewer edits'], ['crash', 'Crash and recovery']];
  function vBreak() {
    var h = '<h2>Break it</h2><p class="muted">Five things that go wrong in real products, and the database feature that handles each. Each demo runs on its own private practice database, so your bookings stay safe.</p><div class="subtabs">' +
      DEMOS.map(function (d) { return '<button class="st" role="tab" aria-selected="' + (S.sub.brk === d[0]) + '" data-a="bsub" data-s="' + d[0] + '">' + (flags['d_' + d[0]] ? '\u2713 ' : '') + d[1] + '</button>'; }).join('') + '</div>';
    h += { clash: dClash, index: dIndex, messy: dMessy, roles: dRoles, crash: dCrash }[S.sub.brk]();
    $('view').innerHTML = h;
  }
  function table(r) { if (!r || !r.cols.length) return ''; return '<div class="tw"><table><thead><tr>' + r.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + r.rows.map(function (x) { return '<tr>' + x.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
  function lab() { return new SQLJS.Database(); }
  function resultBox(msg, kind) { return msg ? '<div class="note ' + (kind || '') + '" role="status">' + msg + '</div>' : ''; }

  /* 1. clash */
  function dClash() {
    if (!LAB.clash) clashSetup('none');
    var L = LAB.clash, h = '<h3>Two people, one seat</h3><p>Asha and Ravi both open the seat map. Only seat <b>C6</b> is left. Their requests overlap. You play both of them, in order, to see what the database does.</p>' +
      '<div class="row"><label><input type="radio" name="cm" data-a="cmode" data-m="none"' + (!L || L.mode === 'none' ? ' checked' : '') + '> Table with no rule on seats</label><label><input type="radio" name="cm" data-a="cmode" data-m="unique"' + (L && L.mode === 'unique' ? ' checked' : '') + '> Table with a <code>UNIQUE (show_id, seat)</code> rule</label></div>';
    var s = L ? L.step : -1, st = [['Asha checks: is C6 free?', 0], ['Ravi checks: is C6 free?', 1], ['Asha books C6', 2], ['Ravi books C6', 3]];
    h += '<div class="row">' + st.map(function (x) { return '<button class="btn' + (s === x[1] ? ' pri' : '') + '" data-a="cstep" data-i="' + x[1] + '"' + (s !== x[1] ? ' disabled' : '') + '>' + (x[1] + 1) + '. ' + x[0] + '</button>'; }).join('') + '<button class="btn" data-a="creset">Start over</button></div>';
    if (!L) h += '<p class="muted">Pick a table design, then press Start over to set up the lab.</p>';
    if (L) { h += resultBox(L.msg, L.kind); h += table(L.view); }
    h += '<div class="note">Both people checked, and both saw the seat as free. The check and the booking are separate steps, so another request can slip in between. The only safe place to enforce "one seat, one person" is <b>inside the database</b>, as a rule. This is concurrency control, from Module 4.</div>';
    return h;
  }
  function clashSetup(mode) {
    var d = lab();
    d.exec('CREATE TABLE lab_bookings (id INTEGER PRIMARY KEY, show_id INTEGER NOT NULL, seat TEXT NOT NULL, person TEXT NOT NULL' + (mode === 'unique' ? ', UNIQUE (show_id, seat)' : '') + ')');
    LAB.clash = { db: d, mode: mode, step: 0, msg: 'Lab ready. ' + (mode === 'unique' ? 'This table has a UNIQUE rule on (show_id, seat).' : 'This table has no rule about seats.'), kind: '', view: null };
  }
  function clashStep(i) {
    var L = LAB.clash, d = L.db, who = i % 2 === 0 ? 'Asha' : 'Ravi';
    if (i < 2) {
      var r = X(d, 'SELECT COUNT(*) AS already_booked FROM lab_bookings WHERE show_id = 1 AND seat = ?', ['C6'], { lab: 1, say: who + ' asked if seat C6 is already booked.', mod: 4, note: 'Two requests can both see the seat as free.' });
      L.msg = who + ' sees: ' + (r.rows[0][0] === 0 ? 'C6 is free.' : 'C6 is taken.'); L.kind = ''; L.step = i + 1;
    } else {
      var r2 = X(d, 'INSERT INTO lab_bookings (show_id, seat, person) VALUES (1, ?, ?)', ['C6', who], { lab: 1, say: who + ' booked seat C6.', errSay: 'The database refused the second booking of the same seat.', mod: 4, note: 'A UNIQUE rule inside the database stops the clash, whatever the app does.', errNote: 'The rule held. This is integrity enforced by the DBMS.' });
      if (r2.err) { L.msg = who + ' is told: <b>' + esc(r2.err) + '</b>. One seat, one booking.'; L.kind = 'ok'; } else { L.msg = who + ' booked C6.'; L.kind = ''; }
      L.step = i + 1;
      if (i === 3) { var v = X(d, 'SELECT person, seat FROM lab_bookings WHERE seat = ?', ['C6'], { lab: 1, say: 'Who holds seat C6 now?' }); L.view = v; if (!r2.err) { L.msg += ' <b>Seat C6 now has ' + v.rows.length + ' bookings. That is a double booking.</b>'; L.kind = 'bad'; } mark('d_clash'); }
    }
  }

  /* 2. index */
  function dIndex() {
    var L = LAB.index, h = '<h3>Search that slows down</h3><p>A busy cinema chain has hundreds of thousands of bookings. "How many bookings does customer 4242 have?" has to find a few rows among all of them.</p>';
    h += '<div class="row"><button class="btn pri" data-a="ibuild">1. Build 300,000 bookings</button><button class="btn" data-a="irun1"' + (L ? '' : ' disabled') + '>2. Search without an index</button><button class="btn" data-a="imake"' + (L && !L.indexed ? '' : ' disabled') + '>3. CREATE INDEX</button><button class="btn" data-a="irun2"' + (L && L.indexed ? '' : ' disabled') + '>4. Search again</button></div>';
    if (L) { h += resultBox(L.msg, L.kind); if (L.runs.length) h += '<div class="tw"><table><thead><tr><th>Search</th><th>Average time</th><th>How the database found the rows</th></tr></thead><tbody>' + L.runs.map(function (r) { return '<tr><td>' + r[0] + '</td><td><b>' + r[1] + '</b></td><td>' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
    h += '<div class="note">Without an index the database reads every row to find a match (a SCAN). An index is a sorted lookup the database keeps on a column, like the index at the back of a book. It then jumps straight to the rows (a SEARCH). You choose indexes in Module 4. Exact times depend on your computer.</div>';
    return h;
  }
  function timeQ(d, n) { var t0 = performance.now(), i; for (i = 0; i < n; i++) d.exec('SELECT COUNT(*) FROM big_bookings WHERE customer_id = 4242'); return (performance.now() - t0) / n; }
  function fmt(ms) { return ms < 0.05 ? '<0.05 ms' : ms.toFixed(ms < 1 ? 2 : 1) + ' ms'; }
  function plan(d) { var r = d.exec('EXPLAIN QUERY PLAN SELECT COUNT(*) FROM big_bookings WHERE customer_id = 4242'); return r[0] ? r[0].values.map(function (v) { return v[3]; }).join('; ') : ''; }

  /* 3. messy */
  function dMessy() {
    var L = LAB.messy, h = '<h3>One big sheet, or linked tables?</h3><p>The same bookings, kept two ways. Asha changed her phone number. Watch what happens when you update it.</p><div class="row"><button class="btn pri" data-a="mstart">1. Show the sheet</button><button class="btn" data-a="mfix1"' + (L && L.step === 1 ? '' : ' disabled') + '>2. Fix Asha\'s phone in the first row</button><button class="btn" data-a="mclean"' + (L && L.step === 2 ? '' : ' disabled') + '>3. Same data in two linked tables</button><button class="btn" data-a="mfix2"' + (L && L.step === 3 ? '' : ' disabled') + '>4. Fix the phone once</button></div>';
    if (L) { h += resultBox(L.msg, L.kind); h += table(L.view); }
    h += '<div class="note">In the sheet, each fact is repeated on every row, so a change has to be repeated too, and one missed row means the data contradicts itself. This is an update anomaly. With linked tables, a fact lives <b>once</b> and other rows point to it. Splitting data this way is normalisation, from Module 5.</div>';
    return h;
  }
  function messyStart() {
    var d = lab();
    d.exec("CREATE TABLE sheet (id INTEGER PRIMARY KEY, customer TEXT, phone TEXT, movie TEXT, theatre TEXT, city TEXT, seat TEXT);INSERT INTO sheet (customer, phone, movie, theatre, city, seat) VALUES ('Asha','98450 11111','12th Fail','Starlight Cinema','Bengaluru','A1'),('Asha','98450 11111','Challengers','Starlight Cinema','Bengaluru','A3'),('Ravi','98860 22222','12th Fail','Starlight Cinema','Bengaluru','B3'),('Asha','98450 11111','Stree 2','Orion Multiplex','Chennai','C1'),('Ravi','98860 22222','Mission: Impossible - The Final Reckoning','Orion Multiplex','Chennai','B2')");
    LAB.messy = { db: d, step: 1, msg: 'Asha\'s phone number is typed in 3 rows. The theatre name and city are repeated too.', kind: '' };
    LAB.messy.view = X(d, 'SELECT id, customer, phone, movie, theatre, city FROM sheet', [], { lab: 1, say: 'Read the whole sheet.', mod: 5, note: 'A sheet that repeats facts is hard to keep correct.' });
  }

  /* 4. roles */
  var ROLE_SQL = { viewer: ['GRANT SELECT ON shows TO viewer;'], staff: ['GRANT SELECT ON shows TO staff;', 'GRANT UPDATE ON shows TO staff;'], admin: ['GRANT SELECT, UPDATE, DELETE ON shows TO admin;'] };
  function dRoles() {
    var L = LAB.roles || (LAB.roles = rolesSetup()), h = '<h3>Who is allowed to do what?</h3><p>A cinema has different people using the same database. Choose a role, then try three actions on the shows table.</p><div class="row"><label>Role <select data-f="role">' + ['viewer', 'staff', 'admin'].map(function (r) { return '<option' + (L.role === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row"><button class="btn" data-a="ract" data-k="select">Read ticket prices</button><button class="btn" data-a="ract" data-k="update">Change a price</button><button class="btn" data-a="ract" data-k="delete">Delete a show</button><button class="btn" data-a="rreset">Reset</button></div>';
    h += '<p class="muted">Permissions for <b>' + L.role + '</b>:</p><code class="sql">' + esc(ROLE_SQL[L.role].join('\n')) + '</code>';
    h += resultBox(L.msg, L.kind) + table(L.view);
    h += '<div class="note warn">Honest note: this practice database is SQLite, which has no user accounts, so a permissions table stands in for them. In PostgreSQL, which this course uses, the database itself refuses the action using <code>GRANT</code> and <code>REVOKE</code> (DCL). That is Module 5.</div>';
    return h;
  }
  function rolesSetup() {
    var d = lab();
    d.exec("CREATE TABLE shows (id INTEGER PRIMARY KEY, movie TEXT, price INTEGER);INSERT INTO shows VALUES (1,'12th Fail',220),(2,'Challengers',180),(3,'Mission: Impossible - The Final Reckoning',250);CREATE TABLE permissions (role TEXT, action TEXT);INSERT INTO permissions VALUES ('viewer','select'),('staff','select'),('staff','update'),('admin','select'),('admin','update'),('admin','delete')");
    return { db: d, role: 'viewer', msg: 'Pick an action.', kind: '', view: null };
  }
  function roleAct(k) {
    var L = LAB.roles, d = L.db, sql = { select: 'SELECT id, movie, price FROM shows', update: 'UPDATE shows SET price = price + 10 WHERE id = 1', delete: 'DELETE FROM shows WHERE id = 3' }[k];
    var ok = d.exec('SELECT COUNT(*) FROM permissions WHERE role = ? AND action = ?', [L.role, k])[0].values[0][0] > 0;
    if (!ok) {
      log({ tag: 'DCL', say: 'The ' + L.role + ' role was refused before the statement ran.', sql: sql, ms: 0, err: 'permission denied for table shows', lab: true });
      light(5, 'Access control: each role gets only what its job needs.');
      L.msg = 'Refused: <b>permission denied for table shows</b>. The ' + L.role + ' role was never given ' + k.toUpperCase() + '.'; L.kind = 'ok'; L.view = null;
    } else {
      var r = X(d, sql, [], { lab: 1, say: 'The ' + L.role + ' role is allowed to do this, so it ran.', mod: 5, note: 'Least privilege: give each role only what its job needs.' });
      L.msg = 'Allowed for ' + L.role + '. Done.'; L.kind = ''; L.view = k === 'select' ? r : X(d, 'SELECT id, movie, price FROM shows', [], { lab: 1, say: 'Check the table after the change.' });
    }
    mark('d_roles');
  }

  /* 5. crash */
  function dCrash() {
    var L = LAB.crash, h = '<h3>When the server dies halfway</h3><p>A server can lose power at any moment. A DBMS keeps your <b>committed</b> work safe and throws away <b>half-finished</b> work. Try it.</p><div class="row"><button class="btn pri" data-a="kstart">1. Start the lab</button><button class="btn" data-a="kcommit"' + (L ? '' : ' disabled') + '>2. Book a seat and COMMIT</button><button class="btn" data-a="kopen"' + (L && !L.open ? '' : ' disabled') + '>3. Start a booking (no COMMIT)</button><button class="btn" data-a="kcrash"' + (L ? '' : ' disabled') + '>4. Crash the server</button><button class="btn" data-a="krestore"' + (L && L.crashed ? '' : ' disabled') + '>5. Restore last night\'s backup</button></div>';
    if (L) { h += resultBox(L.msg, L.kind); h += '<div class="row"><span class="pill k">Rows now: ' + L.count() + '</span><span class="pill">Last night\'s backup: ' + L.bkCount + ' rows</span>' + (L.open ? '<span class="pill">A booking is open, not committed</span>' : '') + '</div>'; if (L.view) h += table(L.view); }
    h += '<div class="note">The committed booking survived the crash. The one with no COMMIT vanished, which is the right outcome. Restoring last night\'s backup brings back an <b>older</b> copy, so anything committed since then is lost. That is why real databases also keep a log of every change, and why backups run often. Recovery is covered in Module 5. Here the practice database lives in memory, so the demo saves a copy at every COMMIT to stand in for the disk.</div>';
    return h;
  }
  function crashSetup() {
    var d = lab(); d.exec("CREATE TABLE lab_bookings (id INTEGER PRIMARY KEY, person TEXT NOT NULL, seat TEXT NOT NULL);INSERT INTO lab_bookings (person, seat) VALUES ('Asha','A1'),('Ravi','B2')");
    var bk = d.export(), o = { db: d, saved: bk, bk: bk, open: false, crashed: false, n: 2, bkCount: 2, msg: 'Lab ready. Two bookings are committed, and a backup was taken last night.', kind: '', view: null };
    o.count = function () { try { return o.db.exec('SELECT COUNT(*) FROM lab_bookings')[0].values[0][0]; } catch (e) { return '?'; } };
    LAB.crash = o; o.view = X(d, 'SELECT person, seat FROM lab_bookings', [], { lab: 1, say: 'Read the lab bookings.' });
  }
  function crashShow() { var L = LAB.crash; L.view = L.db.exec('SELECT person, seat FROM lab_bookings')[0] ? (function (r) { return { cols: r[0].columns, rows: r[0].values }; })(L.db.exec('SELECT person, seat FROM lab_bookings')) : null; }

  /* ---------- MAP ---------- */
  function vMap() {
    var rows = [
      ['Reload and your booking is still there', 'The page forgot, the DBMS remembered', 1, 'Understand what a database is and how a DBMS stores data'],
      ['Movies, theatres, shows, customers, bookings', 'Five linked tables with keys', 2, 'Design tables and draw an ER diagram'],
      ['Search, filter, sort, count', 'SELECT with WHERE, ORDER BY, GROUP BY', 3, 'Write SQL queries'],
      ['Show times with theatre names', 'A JOIN between two tables', 4, 'Combine tables with joins'],
      ['Book seats and pay together', 'A transaction: BEGIN, COMMIT, ROLLBACK', 4, 'Use transactions and ACID'],
      ['Two people, one seat', 'A UNIQUE rule and concurrency', 4, 'Understand concurrency and integrity'],
      ['300,000 bookings, fast search', 'An index turns a scan into a search', 4, 'Index and optimise queries'],
      ['Viewer cannot edit', 'GRANT and REVOKE', 5, 'Secure data with access control'],
      ['One sheet versus linked tables', 'Normalisation', 5, 'Normalise a design'],
      ['Crash and restore', 'Commit, log and backup', 5, 'Understand recovery']
    ];
    var h = '<h2>Build map</h2><p>Everything you used here is built from five modules of this course. By the end you will be able to <b>design, query, protect and speed up the database behind an app like CinemaHub</b>.</p><div class="tw"><table><thead><tr><th>What you saw</th><th>What the database did</th><th>Module</th><th>You will learn to</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td><span class="pill k">' + r[2] + ' \u00B7 ' + MODS[r[2] - 1][0] + '</span></td><td>' + r[3] + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="note ok">Open the X-ray after any action and read the coloured tag. <span class="tag DDL">DDL</span> builds the tables, <span class="tag DML">DML</span> changes rows, <span class="tag DQL">DQL</span> reads, <span class="tag TCL">TCL</span> groups steps, <span class="tag DCL">DCL</span> controls who may do what.</div>';
    $('view').innerHTML = h;
  }

  /* ---------- events ---------- */
  var A = {
    tab: function (d) { S.tab = d.t; S.msg = ''; render(); },
    rail: function (d) { light(+d.n, MODS[d.n - 1][2]); },
    isub: function (d) { S.sub.inside = d.s; render(); },
    bsub: function (d) { S.sub.brk = d.s; render(); },
    movie: function (d) { S.movie = +d.id; S.show = null; S.sel = []; X(db, 'SELECT s.id, t.name, t.city, s.starts_at, s.price FROM shows s JOIN theatres t ON t.id = s.theatre_id WHERE s.movie_id = ? ORDER BY s.starts_at', [S.movie], { say: 'Found the shows for this movie. The theatre names live in another table, so the app joined the two.', mod: 4, note: 'A JOIN combines rows from two tables that are linked by a key.' }); render(); },
    show: function (d) { S.show = +d.id; S.sel = []; X(db, 'SELECT seat FROM bookings WHERE show_id = ?', [S.show], { say: 'Read which seats are already booked for this show.', mod: 3, note: 'The seat map is drawn from rows in the bookings table.' }); render(); },
    seat: function (d) { var i = S.sel.indexOf(d.s); if (i >= 0) S.sel.splice(i, 1); else if (S.sel.length < 6) S.sel.push(d.s); S.msg = ''; render(); },
    book: function () { book(); },
    cancel: function (d) {
      try {
        X(db, 'BEGIN', [], { say: 'Start a transaction for the cancellation.', mod: 4, fatal: true });
        X(db, 'DELETE FROM bookings WHERE id = ? AND customer_id = 1', [+d.id], { say: 'Removed the booking row.', mod: 3, fatal: true });
        X(db, 'UPDATE customers SET wallet = wallet + ? WHERE id = 1', [+d.p], { say: 'Refunded ' + money(+d.p) + ' to your wallet.', fatal: true });
        X(db, 'COMMIT', [], { say: 'Both steps worked, so they were made permanent.' });
        save(); S.msg = 'Booking cancelled and ' + money(+d.p) + ' refunded.'; S.msgKind = 'ok';
      } catch (e) { X(db, 'ROLLBACK', [], { say: 'Undone.' }); S.msg = esc(e.message); S.msgKind = 'bad'; }
      render();
    },
    reload: function () { try { sessionStorage.setItem('cinemahub-reload', '1'); } catch (e) {} location.reload(); },
    reset: function () { try { localStorage.removeItem(KEY); localStorage.removeItem(FKEY); } catch (e) {} flags = {}; lit = {}; db = freshDb(); save(); S.movie = S.show = null; S.sel = []; S.msg = 'Your data was reset to the starting state.'; S.msgKind = ''; xlog = []; drawX(); render(); },
    tbl: function (d) { S.tableShown = d.t; X(db, 'SELECT * FROM ' + d.t + ' LIMIT 5', [], { say: 'Read the first rows of ' + d.t + '.', mod: 2, note: 'Each table holds one kind of thing. Each row is one thing, each column one fact.' }); render(); },
    run: function () {
      var q = $('ask').value.trim(); S.ask = q;
      if (!/^select\s/i.test(q) || /;\s*\S/.test(q)) { S.askOut = { err: 'This box only runs one SELECT statement. Reading is safe, so that is all it allows.' }; render(); return; }
      var r = X(db, q.replace(/;\s*$/, ''), [], { say: 'Ran your question.', mod: 3, note: 'You asked the database a question in SQL.' });
      S.askOut = r.err ? { err: r.err } : r; render();
    },
    ex: function (d) { S.ask = d.q; S.askOut = null; render(); },
    /* clash */
    cmode: function (d) { clashSetup(d.m); render(); },
    creset: function () { clashSetup(LAB.clash ? LAB.clash.mode : 'none'); render(); },
    cstep: function (d) { clashStep(+d.i); render(); },
    /* index */
    ibuild: function () {
      var d = lab(), t0 = performance.now();
      d.exec('CREATE TABLE big_bookings (id INTEGER PRIMARY KEY, customer_id INTEGER, show_id INTEGER, seat TEXT)');
      X(d, 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 300000) INSERT INTO big_bookings SELECT i, (i * 7919) % 50000, i % 12 + 1, \'S\' || (i % 24) FROM n', [], { lab: 1, say: 'Created 300,000 booking rows.', mod: 4 });
      LAB.index = { db: d, indexed: false, runs: [], msg: 'Built ' + Q2(d, 'SELECT COUNT(*) FROM big_bookings') + ' rows in ' + Math.round(performance.now() - t0) + ' ms. Now search for customer 4242.', kind: '' }; render();
    },
    irun1: function () { var L = LAB.index, ms = timeQ(L.db, 5); X(L.db, 'SELECT COUNT(*) FROM big_bookings WHERE customer_id = 4242', [], { lab: 1, say: 'Searched with no index.', mod: 4, note: 'Without an index, the database reads every row.' }); L.runs.push(['No index', fmt(ms), plan(L.db)]); L.msg = 'Without an index: about ' + fmt(ms) + ' per search (average of 5). Now add an index.'; L.kind = ''; render(); },
    imake: function () { var L = LAB.index; X(L.db, 'CREATE INDEX idx_big_customer ON big_bookings (customer_id)', [], { lab: 1, say: 'Built a sorted lookup on customer_id.', mod: 4, note: 'An index is like the index at the back of a book.' }); L.indexed = true; L.msg = 'Index created. Search again.'; render(); },
    irun2: function () { var L = LAB.index, ms = timeQ(L.db, 50); X(L.db, 'SELECT COUNT(*) FROM big_bookings WHERE customer_id = 4242', [], { lab: 1, say: 'Searched using the index.', mod: 4, note: 'With an index, the database jumps straight to the rows.' }); L.runs.push(['With index', fmt(ms), plan(L.db)]); var a = parseFloat(L.runs[0][1].replace('<', '')) || 0, b = Math.max(ms, 0.001); L.msg = 'With the index: about ' + fmt(ms) + ' per search (average of 50), roughly ' + Math.max(1, Math.round(a / b)) + ' times faster. The question and the answer are the same.'; L.kind = 'ok'; mark('d_index'); render(); },
    /* messy */
    mstart: function () { messyStart(); render(); },
    mfix1: function () { var L = LAB.messy, d = L.db; X(d, "UPDATE sheet SET phone = '99999 00000' WHERE id = 1", [], { lab: 1, say: 'Changed the phone on the first row only.', mod: 5 }); L.view = X(d, "SELECT customer, phone, COUNT(*) AS rows_with_this_phone FROM sheet WHERE customer = 'Asha' GROUP BY customer, phone", [], { lab: 1, say: 'Checked which phone numbers the sheet now holds for Asha.', mod: 5, note: 'One missed row and the data contradicts itself.' }); L.msg = 'Asha now has <b>two</b> phone numbers. Which one is right? The sheet cannot say.'; L.kind = 'bad'; L.step = 2; render(); },
    mclean: function () {
      var L = LAB.messy, d = lab();
      d.exec("CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL);INSERT INTO customers VALUES (1,'Asha','98450 11111'),(2,'Ravi','98860 22222');CREATE TABLE seats (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers (id), movie TEXT, seat TEXT);INSERT INTO seats (customer_id, movie, seat) VALUES (1,'12th Fail','A1'),(1,'Challengers','A3'),(2,'12th Fail','B3'),(1,'Stree 2','C1'),(2,'Mission: Impossible - The Final Reckoning','B2')");
      L.clean = d; L.view = X(d, 'SELECT c.name, c.phone, s.movie, s.seat FROM seats s JOIN customers c ON c.id = s.customer_id ORDER BY s.id', [], { lab: 1, say: 'Same bookings, but each phone number is stored once and linked.', mod: 5, note: 'Store each fact once and link to it.' }); L.msg = 'Same data, two tables. Asha\'s phone appears once, in <code>customers</code>.'; L.kind = ''; L.step = 3; render();
    },
    mfix2: function () { var L = LAB.messy, d = L.clean; X(d, "UPDATE customers SET phone = '99999 00000' WHERE id = 1", [], { lab: 1, say: 'Changed the phone in one place.', mod: 5 }); L.view = X(d, 'SELECT c.name, c.phone, s.movie, s.seat FROM seats s JOIN customers c ON c.id = s.customer_id ORDER BY s.id', [], { lab: 1, say: 'Every booking now shows the new phone.', mod: 5, note: 'One change in one place. The data cannot contradict itself.' }); L.msg = 'One update, and every booking shows the new number. Nothing can disagree.'; L.kind = 'ok'; L.step = 4; mark('d_messy'); render(); },
    /* roles */
    ract: function (d) { roleAct(d.k); render(); },
    rreset: function () { LAB.roles = rolesSetup(); render(); },
    /* crash */
    kstart: function () { crashSetup(); render(); },
    kcommit: function () {
      var L = LAB.crash; try { X(L.db, 'BEGIN', [], { lab: 1, say: 'Start a transaction.', mod: 5, fatal: true }); X(L.db, 'INSERT INTO lab_bookings (person, seat) VALUES (?, ?)', ['Meera', 'C' + (L.n + 1)], { lab: 1, say: 'Added a booking.', fatal: true }); X(L.db, 'COMMIT', [], { lab: 1, say: 'Made it permanent. The database writes it to disk.', mod: 5, note: 'COMMIT is the moment a change becomes safe.' }); L.saved = L.db.export(); L.n++; L.open = false; L.msg = 'Committed. Rows now: ' + L.count() + '. This booking is safe.'; L.kind = 'ok'; }
      catch (e) { L.msg = 'A booking is still open. Crash the server first, or the commit will include it.'; L.kind = 'warn'; }
      crashShow(); render();
    },
    kopen: function () { var L = LAB.crash; X(L.db, 'BEGIN', [], { lab: 1, say: 'Start a transaction.', mod: 5 }); X(L.db, 'INSERT INTO lab_bookings (person, seat) VALUES (?, ?)', ['Karan', 'D1'], { lab: 1, say: 'Added a booking. Not committed yet.', mod: 5, note: 'Until COMMIT, this change is not safe.' }); L.open = true; L.msg = 'A booking for Karan was added but not committed. Rows now: ' + L.count() + '. Now crash the server.'; L.kind = 'warn'; crashShow(); render(); },
    kcrash: function () { var L = LAB.crash, before = L.count(); L.db.close(); L.db = new SQLJS.Database(L.saved); L.open = false; L.crashed = true; L.msg = '<b>The server crashed and restarted.</b> Rows before: ' + before + '. Rows now: ' + L.count() + '. Everything committed survived. The uncommitted booking is gone.'; L.kind = before === L.count() ? '' : 'ok'; log({ tag: 'TCL', say: 'Server crashed. On restart the database kept committed work and rolled back the unfinished transaction.', sql: '-- power cut', ms: 0, err: null, lab: true }); light(5, 'Recovery: committed work survives a crash.'); mark('d_crash'); crashShow(); render(); },
    krestore: function () { var L = LAB.crash, before = L.count(); L.db.close(); L.db = new SQLJS.Database(L.bk); L.saved = L.bk; L.n = L.bkCount; L.crashed = false; L.msg = 'Restored last night\'s backup. Rows before: ' + before + '. Rows now: ' + L.count() + '. Anything committed since the backup is gone. A backup alone is not enough, which is why a log matters.'; L.kind = 'warn'; light(5, 'Backups restore an older copy, so run them often.'); crashShow(); render(); }
  };
  function Q2(d, sql) { return d.exec(sql)[0].values[0][0]; }
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-a]'); if (!a || a.disabled) return; if (a.type === 'radio') return; var fn = A[a.dataset.a]; if (fn) fn(a.dataset); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.type === 'radio' && t.dataset.a === 'cmode') { A.cmode(t.dataset); return; }
    if (t.dataset && t.dataset.f) { if (t.dataset.f === 'role') { LAB.roles.role = t.value; LAB.roles.msg = 'Pick an action.'; LAB.roles.kind = ''; LAB.roles.view = null; render(); return; } if (t.dataset.f !== 'q') { S.f[t.dataset.f] = t.value; movieQuery(true); render(); } }
  });
  var timer; document.addEventListener('input', function (e) {
    var t = e.target; if (t.dataset && t.dataset.f === 'q') { S.f.q = t.value; clearTimeout(timer); timer = setTimeout(function () { movieQuery(true); var p = t.selectionStart; render(); var n = $('fq'); if (n) { n.focus(); n.setSelectionRange(p, p); } }, 350); }
  });
  $('xclear').onclick = function () { xlog = []; drawX(); };

  /* ---------- start ---------- */
  initSqlJs({ locateFile: function (f) { return 'vendor/' + f; } }).then(function (lib) {
    SQLJS = lib; loadFlags(); openDb();
    try { if (sessionStorage.getItem('cinemahub-reload')) { sessionStorage.removeItem('cinemahub-reload'); mark('reload'); S.msg = 'The page was wiped and rebuilt, but your data is back. Open My bookings below. The browser forgot, the database remembered.'; S.msgKind = 'ok'; light(1, 'The page forgot everything on reload. The database still had your bookings.'); log({ tag: 'DQL', say: 'After the reload, the app read your bookings back from the saved database.', sql: 'SELECT ... FROM bookings WHERE customer_id = 1', ms: 0, err: null }); } } catch (e) {}
    render(); drawX();
    window.__cine = { ready: true };
  }, function (e) { $('view').innerHTML = '<div class="note bad">Could not start the database engine: ' + esc(e && e.message || e) + '</div>'; });
})();
