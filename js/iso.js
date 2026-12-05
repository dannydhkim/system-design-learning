// The picture layer the animated labs share: isometric blocks on a gridded floor, requests drawn as dots that travel
// along the arrows, and small pills above each block for what it is doing (how busy, how much is waiting, what it turns
// away). Inspired by the clean, minimal style of interactive system design lessons; drawn from scratch here.
//
// It only draws. The numbers still come from the Breakscale engine (js/rig.js and js/hld.js) or, for the slider
// simulators, from the formulas in js/labs.js. Three labs use it:
//   js/riglab.js  load-test rigs         (topics 1.1, 1.5, 1.7, 1.8, 1.9, 1.10)
//   js/labs.js    build-then-test labs   (0C.1, the case studies in 6.x and 7.x, and the boss fights)
//   this file     slider simulators      (1.3 queue, 1.6 retry, 2.3 cache), which get a scene above their sliders
// Loaded after js/labs.js and js/riglab.js (it wraps the simulator), before js/app.js.
window.SD = window.SD || {};
(function (SD) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, attrs, s) { var t = svg('text', attrs, parent); t.textContent = s; return t; }
  function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  var reduced = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };

  /* ---------- colour families ---------- */
  // Each kind of box gets a family; css/iso.css gives each family its three face colours.
  var FAMILY = {
    client: 'client', queue: 'queue', stream: 'queue',
    service: 'blue', app: 'blue', idgen: 'blue', lambda: 'blue', sidecar: 'blue',
    worker: 'green', transcoder: 'green', cron: 'green',
    lb: 'amber', autoscaler: 'amber', router: 'amber', region: 'amber', apigateway: 'amber', gateway: 'amber', ratelimiter: 'amber', breaker: 'amber', loadshedder: 'amber', bulkhead: 'amber',
    cache: 'gold', writebehind: 'gold', features: 'gold',
    cdn: 'teal', websocket: 'teal', ws: 'teal', edgecompute: 'teal', pubsub: 'teal', streambroker: 'teal',
    db: 'violet', replica: 'violet', shard: 'violet', objectstore: 'violet', blob: 'violet', searchindex: 'violet', search: 'violet',
    ledger: 'violet', warehouse: 'violet', vectordb: 'violet', index: 'violet', timeseriesdb: 'violet', coldstorage: 'violet',
    ranker: 'rose', psp: 'slate'
  };
  function family(id, kind) { return FAMILY[id] || FAMILY[kind] || 'blue'; }

  /* ---------- geometry ---------- */
  // A block w wide: a flattened isometric top (cap) over two side faces (depth). h is the height of its footprint.
  function dims(w) { var cap = Math.round(w * 0.36), depth = Math.round(w * 0.24); return { w: w, cap: cap, depth: depth, h: cap + depth }; }

  // The floor: a faint isometric grid behind everything.
  var floors = 0;
  function floor(canvas, W, H) {
    var id = 'isofloor' + (++floors), defs = svg('defs', {}), p = svg('pattern', { id: id, width: 40, height: 20, patternUnits: 'userSpaceOnUse' }, defs);
    svg('path', { d: 'M0 0 L40 20 M0 20 L40 0', class: 'gridline' }, p);
    canvas.insertBefore(defs, canvas.firstChild);
    var r = svg('rect', { class: 'floor', x: 0, y: 0, width: W, height: H, fill: 'url(#' + id + ')' });
    canvas.insertBefore(r, defs.nextSibling);
    return r;
  }

  /* ---------- blocks ---------- */
  // node(opts) draws one box: opts.kind, opts.id, opts.icon, opts.name, opts.w. Returns { g, d, state(s), pills(list) }.
  // The caller places it with g's transform; (0, 0) is the top left of its footprint, d.w by d.h.
  function node(o) {
    var d = dims(o.w), w = d.w, c = d.cap, k = d.depth, fam = family(o.id, o.kind);
    var g = svg('g', { class: 'blk fam-' + fam });
    var shadow = svg('polygon', { class: 'shadow', points: pts([[w / 2, c * 0.55 + k], [w + 6, c + k - 2], [w / 2, c * 1.45 + k + 4], [-6, c + k - 2]]) }, g);
    shadow.setAttribute('transform', 'translate(0,4)');
    if (fam === 'client') client(g, d);
    else if (fam === 'queue') tray(g, d);
    else {
      svg('polygon', { class: 'face left', points: pts([[0, c / 2], [w / 2, c], [w / 2, c + k], [0, c / 2 + k]]) }, g);
      svg('polygon', { class: 'face right', points: pts([[w, c / 2], [w / 2, c], [w / 2, c + k], [w, c / 2 + k]]) }, g);
      svg('polygon', { class: 'face top', points: pts([[w / 2, 0], [w, c / 2], [w / 2, c], [0, c / 2]]) }, g);
      svg('polyline', { class: 'crease', points: pts([[0, c / 2], [w / 2, c], [w, c / 2]]) }, g);
      svg('line', { class: 'crease', x1: w / 2, y1: c, x2: w / 2, y2: c + k }, g);
      svg('polygon', { class: 'rim', points: pts([[w / 2, 0], [w, c / 2], [w, c / 2 + k], [w / 2, c + k], [0, c / 2 + k], [0, c / 2]]) }, g);
      if (o.icon) text(g, { class: 'ico', x: w / 2, y: c / 2 + 5, 'text-anchor': 'middle' }, o.icon);
    }
    var name = o.name || '', fits = Math.floor(w / 7.4);
    var shown = name.length > fits ? name.slice(0, fits - 1).trim() + '…' : name;
    var nm = text(g, { class: 'nm' + (shown.length > fits - 4 ? ' small' : ''), x: w / 2, y: fam === 'client' || fam === 'queue' ? d.h - 2 : c + k / 2 + 4, 'text-anchor': 'middle' }, shown);
    if (fam === 'client' || fam === 'queue') nm.setAttribute('class', nm.getAttribute('class') + ' under');
    var tags = svg('g', { class: 'pills', transform: 'translate(' + w / 2 + ',-6)' }, g);
    var room = null;   // where the block sits in its canvas, so its pills can be kept inside it
    function fit() {
      var cx = w / 2;
      if (room && tags.__wide) cx = Math.max(2 - room.x + tags.__wide / 2, Math.min(room.W - 2 - room.x - tags.__wide / 2, cx));
      tags.setAttribute('transform', 'translate(' + cx.toFixed(1) + ',-6)');
    }
    var api = {
      g: g, d: d, fam: fam,
      state: function (s) { if (s) g.setAttribute('data-state', s); else g.removeAttribute('data-state'); },
      pills: function (list) { pills(tags, list); fit(); },
      // Tell the block it sits at x in a canvas W wide: a pill wider than the block then slides inwards at the edges.
      within: function (x, W) { room = { x: x, W: W }; fit(); },
      fill: function (n) { if (api.jobs) api.jobs(n); }
    };
    if (fam === 'queue') api.jobs = g.__jobs;
    return api;
  }
  // The traffic source: a low platform with a small crowd on it.
  function client(g, d) {
    var w = d.w, c = d.h - 22, k = 7, people = [[0.5, 0.22], [0.32, 0.38], [0.68, 0.38], [0.5, 0.5], [0.16, 0.52], [0.84, 0.52], [0.34, 0.64], [0.66, 0.64], [0.5, 0.76]];
    svg('polygon', { class: 'face left', points: pts([[0, c / 2], [w / 2, c], [w / 2, c + k], [0, c / 2 + k]]) }, g);
    svg('polygon', { class: 'face right', points: pts([[w, c / 2], [w / 2, c], [w / 2, c + k], [w, c / 2 + k]]) }, g);
    svg('polygon', { class: 'face top', points: pts([[w / 2, 0], [w, c / 2], [w / 2, c], [0, c / 2]]) }, g);
    svg('polygon', { class: 'rim', points: pts([[w / 2, 0], [w, c / 2], [w, c / 2 + k], [w / 2, c + k], [0, c / 2 + k], [0, c / 2]]) }, g);
    people.forEach(function (p, i) {
      var x = p[0] * w, y = p[1] * c, f = svg('g', { class: 'person p' + (i % 4) }, g);
      svg('rect', { x: x - 4, y: y - 7, width: 8, height: 10, rx: 3.5 }, f);
      svg('circle', { cx: x, cy: y - 9, r: 3.4 }, f);
    });
  }
  // A queue: a dashed tray with its waiting jobs lined up along it.
  function tray(g, d) {
    var w = d.w, c = d.h - 22, k = 5, slots = 9, jobs = [];
    svg('polygon', { class: 'face top tray', points: pts([[w / 2, 0], [w, c / 2], [w / 2, c], [0, c / 2]]) }, g);
    svg('polygon', { class: 'rim tray', points: pts([[w / 2, 0], [w, c / 2], [w, c / 2 + k], [w / 2, c + k], [0, c / 2 + k], [0, c / 2]]) }, g);
    for (var i = 0; i < slots; i++) {
      var t = (i + 1) / (slots + 1);
      jobs.push(svg('circle', { class: 'job', cx: w * 0.12 + t * w * 0.76, cy: c * 0.78 - t * c * 0.56, r: 3.6 }, g));
    }
    g.__jobs = function (frac) {
      var n = Math.round(Math.max(0, Math.min(1, frac)) * slots);
      jobs.forEach(function (j, i) { j.setAttribute('class', 'job' + (i < n ? ' on' : '')); });
    };
    g.__jobs(0);
  }

  // Pills stacked upwards from the top of a block: { text, tone: ok|warn|bad|info|mute, bar: 0..1 or null }.
  function pills(tags, list) {
    while (tags.firstChild) tags.removeChild(tags.firstChild);
    var y = 0;
    tags.__wide = 0;
    (list || []).forEach(function (p) {
      if (!p || !p.text) return;
      var bar = p.bar != null, tw = p.text.length * 6.3, pw = Math.round(tw + 14 + (bar ? 30 : 0)), x = -pw / 2;
      tags.__wide = Math.max(tags.__wide, pw);
      var g = svg('g', { class: 'pill ' + (p.tone || 'info'), transform: 'translate(0,' + (y - 18) + ')' }, tags);
      svg('rect', { x: x, y: 0, width: pw, height: 17, rx: 8.5 }, g);
      if (bar) {
        svg('rect', { class: 'ptrack', x: x + 7, y: 6, width: 24, height: 5, rx: 2.5 }, g);
        svg('rect', { class: 'pfill', x: x + 7, y: 6, width: Math.max(0, Math.min(1, p.bar)) * 24, height: 5, rx: 2.5 }, g);
      }
      text(g, { x: x + (bar ? 37 : 7), y: 12.2 }, p.text);
      y -= 21;
    });
  }

  /* ---------- arrows ---------- */
  // The path between two footprints ({ x, y, w, h }). Arrows follow the floor's grid where they can: a flat run, an
  // isometric diagonal, another flat run. Steep or straight connections stay a single line. Clipped to the boxes' edges.
  function route(a, b) {
    var ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2, dx = bx - ax, dy = by - ay, line;
    if (Math.abs(dy) < 6 || 2 * Math.abs(dy) >= Math.abs(dx) - 10) line = [[ax, ay], [bx, by]];
    else {
      var diag = 2 * Math.abs(dy) * (dx < 0 ? -1 : 1), rest = (dx - diag) / 2;
      line = [[ax, ay], [ax + rest, ay], [ax + rest + diag, by], [bx, by]];
    }
    var s = clip(line, inset(a), false), e = s && clip(s, inset(b), true);
    if (!e || len(e) < 14) return null;
    return e;
  }
  function inset(r) { return { x: r.x + 3, y: r.y + 1, w: r.w - 6, h: r.h - 2 }; }
  function inside(p, r) { return p[0] > r.x && p[0] < r.x + r.w && p[1] > r.y && p[1] < r.y + r.h; }
  // Cut the part of the line inside r: from the start, or (fromEnd) from the end.
  function clip(line, r, fromEnd) {
    var L = fromEnd ? line.slice().reverse() : line.slice();
    for (var i = 0; i < L.length - 1; i++) {
      if (inside(L[i + 1], r)) continue;
      var p = L[i], q = L[i + 1], t = exit(p, q, r);
      var out = [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]].concat(L.slice(i + 1));
      return fromEnd ? out.reverse() : out;
    }
    return null;
  }
  // Where the segment p→q (p inside r) leaves r, as a fraction of the segment.
  function exit(p, q, r) {
    var t = 1, dx = q[0] - p[0], dy = q[1] - p[1];
    if (dx > 0) t = Math.min(t, (r.x + r.w - p[0]) / dx); else if (dx < 0) t = Math.min(t, (r.x - p[0]) / dx);
    if (dy > 0) t = Math.min(t, (r.y + r.h - p[1]) / dy); else if (dy < 0) t = Math.min(t, (r.y - p[1]) / dy);
    return Math.max(0, Math.min(1, t));
  }
  function len(line) { var n = 0; for (var i = 1; i < line.length; i++) n += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); return n; }
  // Draw an arrow along a path into layer, or redraw it inside an existing group `into`. Returns { g, line }; with no
  // path (the boxes overlap) it returns null, or `into` emptied.
  function arrow(layer, line, into) {
    var g = into;
    if (g) while (g.firstChild) g.removeChild(g.firstChild);
    if (!line) return g ? { g: g, line: null } : null;
    var n = line.length, p = line[n - 2], q = line[n - 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    var hx = q[0] - ux * 8, hy = q[1] - uy * 8, body = line.slice(0, n - 1).concat([[hx, hy]]);
    if (!g) g = svg('g', { class: 'edge' }, layer);
    svg('polyline', { class: 'wire', points: pts(body) }, g);
    svg('polygon', { class: 'head', points: pts([q, [hx - uy * 4.5, hy + ux * 4.5], [hx + uy * 4.5, hy - ux * 4.5]]) }, g);
    return { g: g, line: line };
  }

  /* ---------- requests in motion ---------- */
  // flow(layer) moves dots along arrows. set(key, line, { share 0..1, lost 0..1, kind }) starts or updates one arrow's
  // dots: more traffic means more dots moving a little faster, and `lost` is the share that fail at the far end.
  function flow(layer) {
    var lanes = {}, raf = 0, last = 0, still = reduced();
    function measure(line) { var cum = [0]; for (var i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); return cum; }
    function at(l, t) {
      var d = t * l.total, i = 1;
      while (i < l.cum.length - 1 && l.cum[i] < d) i++;
      var a = l.line[i - 1], b = l.line[i], seg = (l.cum[i] - l.cum[i - 1]) || 1, f = (d - l.cum[i - 1]) / seg;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    function place(l) {
      l.dots.forEach(function (dot, i) {
        var t = (l.phase + i / l.dots.length) % 1, p = at(l, t), lost = i < l.lostN;
        dot.setAttribute('cx', p[0].toFixed(1)); dot.setAttribute('cy', p[1].toFixed(1));
        dot.setAttribute('class', 'dot ' + (lost ? 'lost' : l.kind || 'req'));
        dot.style.opacity = lost && t > 0.78 ? Math.max(0, (1 - t) / 0.22).toFixed(2) : '';
      });
    }
    function tick(now) {
      raf = 0;
      if (!layer.isConnected) return;
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0, any = false;
      last = now;
      Object.keys(lanes).forEach(function (k) {
        var l = lanes[k];
        if (!l.dots.length) return;
        any = true; l.phase = (l.phase + dt * l.speed / l.total) % 1; place(l);
      });
      if (any) raf = requestAnimationFrame(tick); else last = 0;
    }
    function wake() { if (!raf && !still && window.requestAnimationFrame) raf = requestAnimationFrame(tick); }
    var api = {
      set: function (key, line, o) {
        var l = lanes[key];
        if (!line || !o || !(o.share > 0)) { api.drop(key); return; }
        if (!l || l.line !== line) { api.drop(key); l = lanes[key] = { line: line, cum: measure(line), phase: Math.random(), dots: [] }; l.total = l.cum[l.cum.length - 1] || 1; }
        var n = Math.max(1, Math.min(7, Math.round(1 + o.share * 6 * Math.min(1, l.total / 160))));
        while (l.dots.length < n) l.dots.push(svg('circle', { class: 'dot', r: o.kind === 'msg' ? 3.3 : 3.8 }, layer));
        while (l.dots.length > n) layer.removeChild(l.dots.pop());
        l.kind = o.kind; l.speed = 46 + 84 * o.share; l.lostN = Math.round(n * Math.max(0, Math.min(1, o.lost || 0)));
        if (o.lost > 0.02 && !l.lostN) l.lostN = 1;
        place(l); wake();
      },
      drop: function (key) { var l = lanes[key]; if (!l) return; l.dots.forEach(function (d) { if (d.parentNode) d.parentNode.removeChild(d); }); delete lanes[key]; },
      clear: function () { Object.keys(lanes).forEach(api.drop); }
    };
    return api;
  }
  // How much of the busiest arrow this one carries, squeezed so that a trickle still shows.
  function share(f, top) { return f > 0.5 ? Math.log(1 + 30 * f / Math.max(1, top)) / Math.log(31) : 0; }

  function rate(n) { return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function tone(level, losing) { return losing ? 'bad' : level > 0.8 ? 'warn' : 'ok'; }

  /* ---------- the slider simulators get a scene ---------- */
  // Each simulator's picture: which boxes, where, and what the numbers from its calc() do to them.
  var W = 560, H = 236, BWS = 104;
  var SCENES = {
    queue: {
      boxes: [['client', 'client', '', 'Arrivals', 24, 128], ['q', 'queue', '', 'Waiting line', 228, 132], ['srv', 'service', '🧩', 'Server', 420, 60]],
      arrows: [['client', 'q'], ['q', 'srv']],
      update: function (s, m, B, F) {
        var over = m.rho >= 1, wait = over ? 1 : Math.min(1, (m.x - 1) / 4);
        B.client.pills([{ text: rate(s.lam) + ' /s arrive', tone: 'info' }]);
        B.q.fill(wait); B.q.state(over ? 'bad' : wait > 0.25 ? 'warn' : 'ok');
        B.q.pills([{ text: over ? 'grows without end' : m.x < 1.05 ? 'almost empty' : '+' + Math.round(m.lat - s.ms) + ' ms wait', tone: over ? 'bad' : wait > 0.25 ? 'warn' : 'ok' }]);
        B.srv.state(over ? 'bad' : m.rho > 0.8 ? 'warn' : 'ok');
        B.srv.pills([{ text: Math.min(999, Math.round(m.rho * 100)) + '% busy', bar: m.rho, tone: tone(m.rho, over) }, { text: s.slots + ' slots · ' + s.ms + ' ms', tone: 'mute' }]);
        var sh = Math.min(1, s.lam / 1500);
        F.go('client>q', { share: 0.15 + 0.85 * sh, lost: over ? Math.min(0.5, 1 - 1 / m.rho) : 0 });
        F.go('q>srv', { share: 0.15 + 0.85 * Math.min(sh, m.cap / 1500) });
      }
    },
    retry: {
      boxes: [['client', 'client', '', 'Users', 24, 120], ['srv', 'service', '🧩', 'Service', 400, 92]],
      arrows: [['client', 'srv', 'calls'], ['srv', 'client', 'retries']],
      update: function (s, m, B, F) {
        var over = m.p > 0;
        B.client.pills([{ text: rate(s.base) + ' /s from users', tone: 'info' }]);
        B.srv.state(over ? (m.amp > 1.5 ? 'bad' : 'warn') : 'ok');
        B.srv.pills([{ text: rate(m.load) + ' /s load', bar: Math.min(1, m.load / s.cap), tone: over ? (m.amp > 1.5 ? 'bad' : 'warn') : 'ok' }, { text: 'capacity ' + rate(s.cap) + ' /s', tone: 'mute' }]);
        var top = Math.max(300, m.load);
        F.go('client>srv', { share: 0.15 + 0.85 * Math.min(1, m.load / top), lost: m.p });
        F.go('srv>client', s.n > 0 && m.load > s.base + 0.5 ? { share: 0.15 + 0.85 * Math.min(1, (m.load - s.base) / top), kind: 'retry' } : null);
      }
    },
    cache: {
      boxes: [['client', 'client', '', 'Readers', 16, 128], ['cache', 'cache', '⚡', 'Cache', 216, 64], ['db', 'db', '🗄️', 'Database', 424, 128]],
      arrows: [['client', 'cache'], ['cache', 'db', 'misses']],
      update: function (s, m, B, F) {
        var over = m.u > 1;
        B.client.pills([{ text: rate(s.qps) + ' reads /s', tone: 'info' }]);
        B.cache.state(s.hit < 50 ? 'warn' : 'ok');
        B.cache.pills([{ text: s.hit + '% hits', bar: s.hit / 100, tone: s.hit < 50 ? 'warn' : 'ok' }]);
        B.db.state(over ? 'bad' : m.u > 0.7 ? 'warn' : 'ok');
        B.db.pills([{ text: Math.min(999, Math.round(m.u * 100)) + '% busy', bar: m.u, tone: tone(m.u, over) }, { text: rate(m.load) + ' /s reach it', tone: 'mute' }]);
        F.go('client>cache', { share: 0.2 + 0.8 * s.qps / 10000 });
        F.go('cache>db', m.load > 0 ? { share: 0.15 + 0.85 * Math.min(1, m.load / 10000) * 2, lost: over ? Math.min(0.6, 1 - 1 / m.u) : 0 } : null);
      }
    }
  };
  // A scene for one simulator: returns update(state, result) or null when the simulator has none.
  function scene(host, kind) {
    var S = SCENES[kind];
    if (!S) return null;
    // A phone gets a narrower canvas with smaller blocks, so the labels stay readable when it is scaled to the screen.
    var narrow = (host.clientWidth || window.innerWidth) < 560, cw = narrow ? 380 : W, bw = narrow ? 92 : BWS;
    var right = Math.max.apply(null, S.boxes.map(function (b) { return b[4]; })), sx = function (x) { return narrow ? 8 + x * (cw - bw - 16) / right : x; };
    var canvas = svg('svg', { class: 'diagram iso simscene', viewBox: '0 0 ' + cw + ' ' + H, role: 'img', 'aria-label': 'Picture of the system the sliders describe. The figures are repeated in the tiles below.' });
    floor(canvas, cw, H);
    var gE = svg('g', {}, canvas), gD = svg('g', { class: 'dots' }, canvas), gN = svg('g', {}, canvas), boxes = {}, lines = {}, foot = {};
    S.boxes.slice().sort(function (a, b) { return a[5] - b[5]; }).forEach(function (b) {
      var n = boxes[b[0]] = node({ id: b[0], kind: b[1], icon: b[2], name: b[3], w: bw }), x = sx(b[4]);
      n.g.setAttribute('transform', 'translate(' + x + ',' + b[5] + ')');
      n.within(x, cw);
      foot[b[0]] = { x: x, y: b[5], w: bw, h: n.d.h };
      gN.appendChild(n.g);
    });
    S.arrows.forEach(function (a) {
      var A = foot[a[0]], B = foot[a[1]], line;
      if (a[2] === 'retries') {   // a loop back underneath the call
        var y = Math.max(A.y + A.h, B.y + B.h) + 14, x1 = A.x + A.w * 0.55, x2 = B.x + B.w * 0.45;
        line = [[x1, A.y + A.h - 4], [x1, y], [x2, y], [x2, B.y + B.h - 2]];
      } else line = route(A, B);
      var e = arrow(gE, line);
      if (e) { lines[a[0] + '>' + a[1]] = e; e.g.setAttribute('class', 'edge live'); }
      if (e && a[2]) {
        var mid = line[Math.floor(line.length / 2)], prev = line[Math.floor(line.length / 2) - 1];
        var lx = (mid[0] + prev[0]) / 2, ly = (mid[1] + prev[1]) / 2 + (a[2] === 'retries' ? 14 : -8);
        var tag = svg('g', { class: 'pill mute edgetag', transform: 'translate(' + lx + ',' + (ly - 9) + ')' }, gE), tw = a[2].length * 6.3 + 14;
        svg('rect', { x: -tw / 2, y: 0, width: tw, height: 17, rx: 8.5 }, tag);
        text(tag, { x: 0, y: 12.2, 'text-anchor': 'middle' }, a[2]);
      }
    });
    var F = flow(gD), go = { go: function (k, o) { var e = lines[k]; F.set(k, e && e.line, o); if (e) e.g.setAttribute('class', 'edge ' + (o ? (o.lost > 0.02 ? 'live hurt' : 'live') : 'idle')); } };
    host.appendChild(h('div', { class: 'canvaswrap iso-wrap' }, canvas));
    return function (s, m) { S.update(s, m, boxes, go); };
  }
  function h(tag, attrs, child) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (child) e.appendChild(child); return e; }

  // The simulator (js/labs.js L.sim) draws sliders, tiles and bars. This adds the scene above the sliders and redraws it
  // whenever the tiles are redrawn, which is every time a slider moves or a mission starts. It reads the numbers back
  // through the simulator's own calc(), so the picture can never disagree with the tiles.
  var L = SD.labs;
  if (L && L.sim && L.SIMS) {
    var plain = L.sim;
    L.sim = function (el, spec, ctx) {
      plain(el, spec, ctx);
      var S = L.SIMS[spec.sim], controls = el.querySelector('.controls'), read = el.querySelector('.readout');
      if (!S || !controls || !read) return;
      var holder = document.createElement('div');
      el.insertBefore(holder, controls);
      var update = scene(holder, spec.sim);
      if (!update) return;
      var ranges = controls.querySelectorAll('input[type=range]');
      function redraw() {
        var s = {};
        S.params.forEach(function (p, i) { s[p.k] = ranges[i] ? +ranges[i].value : p.val; });
        update(s, S.calc(s));
      }
      redraw();
      if (window.MutationObserver) new MutationObserver(redraw).observe(read, { childList: true });
      controls.addEventListener('input', redraw);
    };
  }

  SD.iso = { dims: dims, floor: floor, node: node, route: route, arrow: arrow, flow: flow, share: share, family: family, rate: rate, SCENES: SCENES };
})(window.SD);
