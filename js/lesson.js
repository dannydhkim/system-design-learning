// The stepped Learn view, and the small motion helpers the labs share with it.
//
// A topic's Learn content (its opening, analogy, key ideas with their longer detail, common mistake, interview line and
// takeaway) is shown as a short walk-through: one idea per screen, a numbered step strip with a fill line, a type tag on
// each step, at most one callout, and a "You'll learn" list that ticks off as the key ideas go by. The arrow keys move
// between steps, and the step reached is remembered per topic. Nothing here adds content: every word comes from the
// topic's own fields, so every topic gets this view without being rewritten.
//
// Loaded before js/labs.js, which uses SD.stepStrip and SD.markChanged for mission progress and metric tiles.
window.SD = window.SD || {};
(function (SD) {
  'use strict';
  var h = SD.h, clear = SD.clear;

  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, String(val)); } catch (e) { /* storage may be unavailable */ }
    return null;
  }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function paras(text) { return String(text || '').split(/\n\s*\n/).filter(Boolean).map(function (x) { return h('p', {}, x); }); }
  function words(s) { return String(s || '').split(/\s+/).filter(Boolean).length; }

  /* ---------- icons (drawn here, 16px, currentColor) ---------- */
  var ICON = {
    key: 'M8 1.5l1.6 3.9 4.1.4-3.1 2.7.9 4-3.5-2.1-3.5 2.1.9-4L2.3 5.8l4.1-.4z',
    warn: 'M8 1.8L15 14H1zM8 6.2v3.8M8 11.6v.2',
    note: 'M8 1.8a4.2 4.2 0 0 1 2.6 7.5c-.5.4-.8 1-.8 1.6v.6H6.2v-.6c0-.6-.3-1.2-.8-1.6A4.2 4.2 0 0 1 8 1.8zM6.3 13.6h3.4',
    tick: 'M3.5 8.4l3 3 6-6.4'
  };
  function icon(name) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico');
    p.setAttribute('d', ICON[name]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.5');
    p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round');
    s.appendChild(p);
    return s;
  }
  // kind: 'key' (an idea to hold on to), 'warn' (a trap), 'note' (worth knowing).
  function callout(kind, title, content) {
    return h('aside', { class: 'callout ' + kind }, h('span', { class: 'cico' }, icon(kind)), h('div', {}, h('div', { class: 'ctitle' }, title), content));
  }
  SD.callout = callout;

  /* ---------- the numbered step strip, shared with the labs ---------- */
  // opts: n, cur (index), done(i) -> bool, labels (optional), onPick(i) (optional: makes the dots buttons), name,
  // small (a compact strip for lab missions), from (where the fill line starts, 0..1, so it grows to the current step).
  SD.stepStrip = function (opts) {
    var n = opts.n, cur = opts.cur, labels = opts.labels || [];
    var ol = h('ol', { class: 'strip' + (n > 9 ? ' dense' : '') + (opts.small ? ' small' : ''), 'aria-label': opts.name || 'Steps' });
    for (var i = 0; i < n; i++) {
      var done = opts.done ? opts.done(i) : i < cur, cls = 'sdot' + (i === cur ? ' on' : '') + (done ? ' done' : '');
      var inner = [h('span', { class: 'snum' }, done && i !== cur ? '✓' : String(i + 1)), labels[i] ? h('span', { class: 'slabel' }, labels[i]) : null];
      var attrs = { class: cls, 'aria-current': i === cur ? 'step' : null };
      var item = opts.onPick ? h('button', { type: 'button', class: 'sbtn', 'aria-label': (labels[i] || 'Step') + ', ' + (i + 1) + ' of ' + n + (done ? ', done' : ''), onclick: (function (k) { return function () { opts.onPick(k); }; })(i) }, inner)
        : h('span', { class: 'sbtn' }, inner);
      ol.appendChild(h('li', attrs, item));
    }
    // The fill line (drawn by CSS) runs from the first dot to the current one. Given a start, it grows from there once
    // the strip is on the page.
    var p = n > 1 ? cur / (n - 1) : 0;
    if (opts.from != null && opts.from !== p && !reduced()) {
      ol.style.setProperty('--p', String(opts.from));
      requestAnimationFrame(function () { requestAnimationFrame(function () { ol.style.setProperty('--p', String(p)); }); });
    } else ol.style.setProperty('--p', String(p));
    return ol;
  };

  /* ---------- metric tiles that light up when they change ---------- */
  // Compares each tile (.stat: a <span> label and a <b> value) in `box` with the values recorded last time, and gives the
  // ones that changed a brief glow in their own tone. Returns the values to pass in next time.
  SD.markChanged = function (box, prev) {
    var now = {};
    Array.prototype.forEach.call(box.querySelectorAll('.stat'), function (tile) {
      var k = tile.querySelector('span'), v = tile.querySelector('b');
      if (!k || !v) return;
      now[k.textContent] = v.textContent;
      if (prev && prev[k.textContent] != null && prev[k.textContent] !== v.textContent) {
        tile.classList.remove('chg'); void tile.offsetWidth; tile.classList.add('chg');
      }
    });
    return now;
  };

  /* ---------- building the steps from a topic ---------- */
  // A key idea is shown as a headline. Its short form, for the strip and the "You'll learn" list, is its first clause.
  function shortForm(text, max) {
    var s = String(text).replace(/\s+/g, ' ').trim(), cut = s.search(/[:;.—](\s|$)/);
    if (cut > 18) s = s.slice(0, cut);
    if (s.length > max) { s = s.slice(0, max); s = s.slice(0, s.lastIndexOf(' ') > max * 0.6 ? s.lastIndexOf(' ') : max).replace(/[,\s]+$/, '') + '…'; }
    return s;
  }

  function buildSteps(t, extra) {
    var frame = extra.frame || {}, deep = extra.deep || [], steps = [];
    if (frame.intro) steps.push({ kind: 'why', tag: 'Why it matters', label: 'Why', title: t.title,
      body: function () { return [paras(frame.intro), callout('key', 'In one line', h('p', {}, t.tag))]; } });
    steps.push({ kind: 'picture', tag: 'Picture it', label: 'Picture it', title: 'Picture it',
      body: function () { return [h('p', { class: 'lead' }, t.analogy), frame.intro ? null : callout('key', 'In one line', h('p', {}, t.tag))]; } });
    t.points.forEach(function (x, i) {
      var d = deep[i];
      steps.push({ kind: 'idea', idea: i, tag: 'Key idea ' + (i + 1) + ' of ' + t.points.length, label: 'Idea ' + (i + 1), title: x, long: true,
        body: function () {
          if (!d) return [h('p', { class: 'muted' }, 'This idea has no longer explanation yet. The cards and quiz that follow test it.')];
          var links = Array.isArray(d[1]) ? d[1].map(function (k) { var src = SD.sources[k]; return src ? h('a', { href: src[1], target: '_blank', rel: 'noopener noreferrer' }, src[0]) : null; }).filter(Boolean) : [];
          return [paras(d[0]), links.length ? h('div', { class: 'muted morefrom' }, 'From: ', links.map(function (a, k) { return [k ? ' · ' : '', a]; })) : h('div', { class: 'muted morefrom' }, 'Worked out from the key idea; no outside source.')];
        } });
    });
    steps.push({ kind: 'watch', tag: 'Watch out', label: 'Pitfall', title: 'The common mistake',
      body: function () { return [callout('warn', 'Watch out', h('p', {}, t.pitfall))]; } });
    steps.push({ kind: 'say', tag: 'Say it', label: 'Say it', title: 'Say it in the interview',
      body: function () { return [h('blockquote', { class: 'sayit' }, '“' + t.say + '”'), callout('note', 'Good to know', h('p', {}, 'Practise saying it in your own words. The Explain and Teach stations mark exactly this.'))]; } });
    steps.push({ kind: 'recap', tag: 'Recap', label: 'Recap', title: 'Recap', recap: true,
      body: function () {
        return [frame.takeaway ? paras(frame.takeaway) : null,
          h('ol', { class: 'points recap' }, t.points.map(function (x) { return h('li', {}, x); }))];
      } });
    return steps;
  }

  // Reading time: the words a reader meets on every step, at about 200 words a minute.
  function minutes(t, extra) {
    var frame = extra.frame || {}, deep = extra.deep || [], n = words(frame.intro) + words(frame.takeaway) + words(t.analogy) + words(t.pitfall) + words(t.say);
    t.points.forEach(function (x, i) { n += words(x) + (deep[i] ? words(deep[i][0]) : 0); });
    return Math.max(2, Math.round(n / 200));
  }

  /* ---------- the view ---------- */
  // el: where to draw. t: the topic. extra: { frame, deep, done, finishLabel, onFinish(), after(el) } where after() adds
  // what follows the walk-through on its last step (a boss card, references).
  SD.lesson = function (el, t, extra) {
    var steps = buildSteps(t, extra), n = steps.length, key = 'sdq.step.' + t.id;
    var seen = {}, cur = Math.min(n - 1, Math.max(0, parseInt(store(key), 10) || 0)), dir = 0, was = null;
    for (var s0 = 0; s0 <= cur; s0++) seen[s0] = 1;

    var stripBox = h('div', { class: 'stripbox' }), stage = h('section', { class: 'card lstage', 'aria-live': 'polite' });
    var goals = h('ul', { class: 'goals' }), aside = h('aside', { class: 'card laside', 'aria-label': 'You will learn' }, h('div', { class: 'label' }, 'You’ll learn'), goals);
    el.appendChild(h('div', { class: 'lgrid' }, h('div', { class: 'lmain' }, stripBox, stage), aside));
    var goalEls = t.points.map(function (x, i) {
      var li = h('li', { class: 'goal' }, h('span', { class: 'gbox', 'aria-hidden': 'true' }, icon('tick')), h('button', { type: 'button', class: 'glink', onclick: function () { go(ideaStep(i)); } }, shortForm(x, 64)));
      goals.appendChild(li);
      return li;
    });
    function ideaStep(i) { for (var k = 0; k < n; k++) if (steps[k].idea === i) return k; return 0; }

    function draw() {
      var st = steps[cur];
      seen[cur] = 1; store(key, cur);
      clear(stripBox).appendChild(SD.stepStrip({ n: n, cur: cur, from: was == null ? null : was / (n - 1), labels: steps.map(function (x) { return x.label; }), done: function (i) { return !!seen[i] && i !== cur; }, onPick: go, name: 'Lesson steps' }));
      was = cur;
      goalEls.forEach(function (li, i) { var on = !!seen[ideaStep(i)]; if (on && !li.classList.contains('got') && !reduced()) li.classList.add('pop'); li.classList.toggle('got', on); });
      clear(stage);
      var body = h('div', { class: 'lbody' + (dir > 0 ? ' in-next' : dir < 0 ? ' in-prev' : '') });
      body.appendChild(h('div', { class: 'lsteptop' }, h('span', { class: 'mono muted' }, 'Step ' + (cur + 1) + ' / ' + n), h('span', { class: 'spacer' }), h('span', { class: 'tag ' + st.kind }, st.tag)));
      body.appendChild(h('h2', { class: 'lh' + (st.long ? ' long' : '') }, st.title));
      body.appendChild(h('div', { class: 'lcontent' }, st.body()));
      if (st.recap && extra.after) extra.after(body);
      stage.appendChild(body);

      var back = h('button', { class: 'btn', disabled: cur === 0, onclick: function () { go(cur - 1); } }, '← Back');
      var next = cur < n - 1 ? h('button', { class: 'btn primary lnext', onclick: function () { go(cur + 1); } }, 'Next: ' + steps[cur + 1].label + ' →')
        : h('button', { class: 'btn primary lnext', onclick: function () { extra.onFinish(); } }, extra.finishLabel);
      stage.appendChild(h('div', { class: 'lnav' }, back, h('span', { class: 'spacer' }), next));
      stage.appendChild(h('div', { class: 'khint muted', 'aria-hidden': 'true' }, h('kbd', {}, '←'), ' ', h('kbd', {}, '→'), ' step'));
    }
    function go(i) {
      if (i < 0 || i >= n || i === cur) return;
      dir = i > cur ? 1 : -1; cur = i; draw();
      // Keep the step's start in view on a phone, where the strip may have scrolled away.
      var top = stripBox.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.5) stripBox.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    }
    function onKey(e) {
      if (!el.isConnected) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var a = document.activeElement, tag = a && a.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a && a.isContentEditable)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    }
    document.addEventListener('keydown', onKey);
    SD.onLeave(function () { document.removeEventListener('keydown', onKey); });
    draw();
    return { minutes: minutes(t, extra), steps: n };
  };
  SD.lesson.minutes = minutes;
  SD.lesson.stepCount = function (t, extra) { return buildSteps(t, extra).length; };
  SD.lesson.view = function (v) { if (v) store('sdq.learnView', v); return store('sdq.learnView') === 'page' ? 'page' : 'steps'; };
})(window.SD);
