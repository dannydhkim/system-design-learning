// Hero: a small character who levels with your XP, wears gear earned from what you have finished, and tells the
// story of the city between worlds. Everything here is worked out from the progress the app already keeps (XP,
// mastered topics, passed labs, boss scores, reviews): the progress file is not changed. What is kept on this device
// alone (key sdq.hero): the hero's name, which levels, gear and story chapters have already been shown, and whether
// story pop-ups are on.
(function (SD) {
  'use strict';
  var h = SD.h, clear = SD.clear;
  var KEY = 'sdq.hero';

  /* ---------- Ranks (the level titles in js/core.js) and gear ---------- */
  var RANKS = ['Intern', 'Junior Engineer', 'Engineer', 'Senior Engineer', 'Staff Engineer', 'Principal Engineer', 'Distinguished Engineer'];
  var RANK_AT = [1, 3, 6, 10, 15, 21, 28];
  // Tier colours: plain, bronze, steel, azure, violet, gold.
  var TIER = ['#8b93a7', '#cd7f32', '#c9d4e3', '#38bdf8', '#a78bfa', '#ffd166'];
  var TIER_DARK = ['#4b5266', '#7a4a1f', '#7d8aa0', '#0e7490', '#6d28d9', '#b7791f'];
  var TIER_NAME = ['Starter', 'Bronze', 'Steel', 'Azure', 'Violet', 'Gold'];

  function bossesAt(min) { return SD.bosses.filter(function (b) { return (SD.state.hi['boss.' + b.id] || 0) >= min; }).length; }
  function worldTopics(w) { return SD.topics.filter(function (t) { return w.mods.indexOf(t.mod) >= 0; }); }
  function mastered(t) { return SD.topicProgress(t.id).pct >= 1; }
  function worldDone(w) { var ts = worldTopics(w); return ts.length > 0 && ts.every(mastered); }
  function ladder(steps) {   // tier and progress for a count against five thresholds
    return function (n) {
      var tier = 0;
      steps.forEach(function (x, i) { if (n >= x) tier = i + 1; });
      return { tier: tier, n: n, need: tier < 5 ? steps[tier] : null };
    };
  }
  var SLOTS = [
    { id: 'blade', icon: '🗡️', label: 'Blade', from: 'boss fights',
      names: ['Training Stick', 'Bronze Hashblade', 'Steel Shardsplitter', 'Azure Load Saber', 'Violet Quorum Edge', 'Golden Consensus Blade'],
      measure: function () {
        var b60 = bossesAt(60), b80 = bossesAt(80), n = SD.bosses.length;
        var tier = b80 >= n ? 5 : b80 >= 3 ? 4 : b80 >= 2 ? 3 : b80 >= 1 ? 2 : b60 >= 1 ? 1 : 0;
        var need = [[b60, 1, 'Score 60+ on any boss fight'], [b80, 1, 'Score 80+ on a boss fight'], [b80, 2, 'Score 80+ on 2 boss fights'], [b80, 3, 'Score 80+ on 3 boss fights'], [b80, n, 'Score 80+ on every boss fight']][tier];
        return need ? { tier: tier, n: need[0], need: need[1], hint: need[2] } : { tier: 5 };
      } },
    { id: 'helm', icon: '⛑️', label: 'Helm', from: 'labs passed', unit: 'labs passed',
      names: ['Bare head', 'Bronze Hard Hat', 'Steel Metrics Visor', 'Azure Tracing Helm', 'Violet Observatory Helm', 'Golden Crown of Uptime'],
      count: function () { return SD.topics.filter(function (t) { var st = SD.state.topics[t.id]; return st && st.done.lab; }).length; },
      steps: ladder([2, 8, 20, 45, 80]) },
    { id: 'armor', icon: '🛡️', label: 'Armor', from: 'topics mastered', unit: 'topics mastered',
      names: ['Cotton Hoodie', 'Bronze Ring Mail', 'Steel Replica Plate', 'Azure Partition Plate', 'Violet Failover Plate', 'Golden Fault-Tolerant Plate'],
      count: function () { return SD.topics.filter(mastered).length; },
      steps: ladder([1, 4, 10, 25, 60]) },
    { id: 'cloak', icon: '🧣', label: 'Cloak', from: 'worlds finished', unit: 'worlds finished (every topic mastered)',
      names: ['No cloak', 'Bronze Travel Scarf', 'Steel Region Cloak', 'Azure Edge Mantle', 'Violet Multi-Region Mantle', 'Golden Mantle of Many Regions'],
      count: function () { return SD.worlds.filter(worldDone).length; },
      steps: ladder([1, 2, 4, 7, 10]) },
    { id: 'familiar', icon: '✨', label: 'Familiar', from: 'cards reviewed', unit: 'cards reviewed',
      names: ['No familiar', 'Cache Spark', 'Cache Wisp', 'Cache Lantern', 'Cache Comet', 'Cache Star'],
      count: function () { return SD.state.counts.reviews || 0; },
      steps: ladder([20, 100, 300, 700, 1500]) }
  ];
  function measure(slot) {
    if (slot.measure) return slot.measure();
    var r = slot.steps(slot.count());
    if (r.need != null) r.hint = (slot.id === 'cloak' ? 'Finish ' : slot.id === 'helm' ? 'Pass ' : slot.id === 'armor' ? 'Master ' : 'Review ') + r.need + ' ' + (slot.id === 'cloak' ? (r.need > 1 ? 'worlds' : 'world') + ' (every topic mastered)' : slot.id === 'helm' ? 'labs' : slot.id === 'armor' ? (r.need > 1 ? 'topics' : 'topic') : 'cards');
    return r;
  }
  function rankOf(level) { var r = 0; RANK_AT.forEach(function (x, i) { if (level >= x) r = i; }); return r; }

  // The hero as the progress has it now.
  function current() {
    var lv = SD.levelInfo(SD.state.xp), tiers = {}, gear = {};
    SLOTS.forEach(function (s) { var m = measure(s); tiers[s.id] = m.tier; gear[s.id] = m; });
    return { level: lv.level, rank: rankOf(lv.level), title: lv.title, lv: lv, tiers: tiers, gear: gear };
  }

  /* ---------- What this device has already shown ---------- */
  var rec = null;
  function blankRec() { return { name: 'Wren', story: true, resetAt: 0, seen: null, beats: {} }; }
  function loadRec() {
    var r = null;
    try { r = JSON.parse(localStorage.getItem(KEY)); } catch (e) { r = null; }
    var b = blankRec();
    if (!r || typeof r !== 'object') return b;
    if (typeof r.name === 'string' && r.name.trim()) b.name = r.name.trim().slice(0, 24);
    if (typeof r.story === 'boolean') b.story = r.story;
    if (typeof r.resetAt === 'number') b.resetAt = r.resetAt;
    if (r.seen && typeof r.seen === 'object' && typeof r.seen.level === 'number' && r.seen.tiers && typeof r.seen.tiers === 'object') {
      b.seen = { level: r.seen.level, tiers: {} };
      SLOTS.forEach(function (s) { b.seen.tiers[s.id] = typeof r.seen.tiers[s.id] === 'number' ? r.seen.tiers[s.id] : 0; });
    }
    if (r.beats && typeof r.beats === 'object') Object.keys(r.beats).forEach(function (k) { if (typeof r.beats[k] === 'string' && k !== '__proto__') b.beats[k] = r.beats[k]; });
    return b;
  }
  function saveRec() { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { /* this session only, then */ } }

  /* ---------- Story ---------- */
  // Chapters, in reading order. when: what unlocks it (for the locked line in the Chronicle).
  var W = {
    w0: ['The Gatehouse', 'Every quest in Meridian starts at the Gatehouse, where the Keeper asks four questions before anyone may build: what is it, who is it for, how big does it get, and what happens when it breaks.\n\nAnswer them in order and the gates open. Skip one and the Keeper just looks at you.',
      'The Keeper stamps your map. "You asked before you built. Most never do." The gates of Meridian swing open, and the city spreads out below.'],
    w1: ['The Queue Docks', 'At the docks, ships full of requests wait in lines that run to the horizon. The dockmaster mutters about berths running at 95 percent.\n\nThis is where the Cascade began: one berth too few, one slow crane, and a line that never stopped growing.',
      'You rebalance the berths and put a limit on the line. The queues shrink to something sane. Somewhere in the east districts, the Cascade loses its first foothold.'],
    w2: ['The Vaults', 'Under the city, the Vaults hold every record Meridian has ever written. The keepers argue about consistency and lose sleep over one hot key.\n\nEverything above ground is waiting on them.',
      'The keepers split the crowded halls and put a replica on every stair. Reads flow again. They hand you a key, and promise you will never need to use it.'],
    w3: ['The Courier Guild', 'Not every message has to arrive now. The Guild\'s couriers carry work in sealed logs, try again when a door stays shut, and never deliver the same parcel twice.\n\nIn theory.',
      'You teach the Guild idempotency keys. A parcel delivered twice now lands once. The guildmaster names a route after you, and it is mostly downhill.'],
    w4: ['The Outer Rings', 'Meridian has outgrown its walls: new districts, outposts at the edge, whole regions across the sea.\n\nEach one is more room. Each one is another thing to keep in sync.',
      'Traffic now enters at the nearest gate and finds its own way home. The Cascade can still take a district. It can no longer take the city.'],
    w5: ['The Oracle\'s Tower', 'In the tower, the Oracles predict what people will want next. They are brilliant, slow and few, and the line at their door is the longest in Meridian.',
      'You put a cache at the foot of the stairs and a batcher at the door. The Oracles answer faster than they ever have, and they are a little offended about it.'],
    w6: ['The Great Houses', 'Each of Meridian\'s great houses built something enormous, and wrote down how. Walk their halls, read their ledgers, and learn why each one chose what it chose.',
      'The great houses compare notes and find your initials in the margins of all of them.'],
    w7: ['The Oracle Trials', 'Ten trials, each a whole system built around a model: what to fetch, what to rank, what to serve, and what to watch for when the world drifts away from the training data.',
      'Ten trials, ten designs. The tower keeps them in its library, on the shelf next to the old architects\'.'],
    w8: ['The Workshop', 'Before anyone builds a tower, someone in the workshop has to decide what "good" means. Labels, metrics, baselines: the unglamorous part that decides everything else.',
      'You leave the workshop with a metric you can defend and a baseline nobody will beat by accident.'],
    w9: ['The Old Library', 'At the top of the library sit the first principles: why models generalize, why they sometimes don\'t, and how to tell the difference. The last architects studied here.',
      'You close the last book. Down in the city the lights are on in every district, and the Cascade is a story people tell new apprentices.']
  };
  var BOSS = {
    tinylink: ['The TinyLink Sprite', 'A small foe first. The TinyLink Sprite turns long roads into short ones and has never lost a link. Interviewers like to start here. Show it you can count.',
      'The Sprite hands over its shortest road. Your blade remembers the fight.'],
    chirp: ['The Chirp Wyrm', 'The Chirp Wyrm sings to millions at once. One note from its loudest voice and the whole flock tries to hear it in the same second.\n\nFan out on write, or fan in on read?',
      'The Wyrm\'s song now reaches every timeline in time, even the loud ones.'],
    ledgerpay: ['The Ledger Golem', 'The Ledger Golem never forgets a coin and never forgives a double charge. Every step you take, it asks the same question: and what if that retries?',
      'The Golem checks its ledger twice and finds it balanced. It bows. Golems do not bow.'],
    nextup: ['NextUp, the Restless Shadow', 'NextUp wants to know what everyone will want next, before they know it themselves, in under a hundred milliseconds.',
      'The shadow settles. Its guesses come back fast and mostly right, which is the best anyone gets.']
  };
  var RANK_TEXT = [null,
    'The dockmaster stops calling you "the apprentice". You are not sure when it happened.',
    'The great houses start sending you their outages. This is meant as a compliment.',
    'Apprentices follow you around with notebooks. You catch one writing down "it depends".',
    'You spend less time fighting fires and more time moving walls so they never start.',
    'The city council asks what you think before it builds anything. Sometimes it even listens.',
    'There is a statue of you in the square now. It is holding a whiteboard marker.'];

  function chapters() {
    var list = [{ id: 'prologue', kicker: 'Prologue', title: 'The Cascade', text: 'Meridian runs on requests. Last night the Cascade woke: one slow service, then ten, then the lights went out across the east districts.\n\nThe old architects are gone. Someone hands you a map, a training stick and a hoodie that has seen better days.\n\nYou are {name}, and you are going to learn how this city works.', when: 'Open the app' }];
    SD.worlds.forEach(function (w, i) {
      var s = W[w.id] || [w.title.replace(/^World \d+ — /, ''), w.blurb, 'Every topic in ' + w.title + ' is mastered.'];
      list.push({ id: 'in.' + w.id, kicker: 'World ' + i + ' · arrival', title: s[0], text: s[1], world: w.id, when: 'Open a topic in ' + w.title });
      list.push({ id: 'out.' + w.id, kicker: 'World ' + i + ' · cleared', title: s[0] + ', cleared', text: s[2], world: w.id, when: 'Master every topic in ' + w.title });
    });
    SD.bosses.forEach(function (b) {
      var s = BOSS[b.id] || [b.title, b.brief || b.sub, b.title + ' is beaten.'];
      list.push({ id: 'boss.' + b.id, kicker: 'Boss · ' + b.title, title: s[0], text: s[1], boss: b.id, when: 'Open the ' + b.title + ' boss fight' });
      list.push({ id: 'win.' + b.id, kicker: 'Victory · ' + b.title, title: s[0] + ' falls', text: s[2], boss: b.id, when: 'Score 80+ on ' + b.title });
    });
    RANK_TEXT.forEach(function (t, r) { if (t) list.push({ id: 'rank.' + r, kicker: 'Lv ' + RANK_AT[r] + ' · new rank', title: RANKS[r], text: t, when: 'Reach level ' + RANK_AT[r] }); });
    return list;
  }
  function chapter(id) { return chapters().filter(function (c) { return c.id === id; })[0]; }
  function fill(text) { return text.replace(/\{name\}/g, rec ? rec.name : 'Wren'); }

  // Chapters whose condition is met by the progress as it stands (arrivals are unlocked by opening a topic or a boss,
  // so they count here once any station or score in them exists).
  function earned(now) {
    var ids = {}, s = SD.state;
    ids.prologue = 1;
    SD.worlds.forEach(function (w) {
      if (worldTopics(w).some(function (t) { var st = s.topics[t.id]; return st && Object.keys(st.done).length; })) ids['in.' + w.id] = 1;
      if (worldDone(w)) ids['out.' + w.id] = 1;
    });
    SD.bosses.forEach(function (b) {
      var hi = s.hi['boss.' + b.id] || 0;
      if (hi > 0 || s.runs[b.id]) ids['boss.' + b.id] = 1;
      if (hi >= 80) ids['win.' + b.id] = 1;
    });
    for (var r = 1; r <= now.rank; r++) ids['rank.' + r] = 1;
    return ids;
  }

  /* ---------- Drawing ---------- */
  var uid = 0;
  function esc(x) { return String(x).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }
  // look: { rank, tiers: { blade, helm, armor, cloak, familiar } }. Returns SVG markup; the label is escaped.
  function svg(look, opts) {
    opts = opts || {};
    var id = 'hq' + (++uid), t = look.tiers, r = look.rank, still = opts.still ? ' still' : '';
    var p = [];
    var c = function (k) { return TIER[t[k]]; }, d = function (k) { return TIER_DARK[t[k]]; };
    var rc = TIER[Math.min(5, Math.max(0, r - 1))];
    p.push('<svg class="hq-svg' + still + '" viewBox="0 0 100 120" ' + (opts.label === '' ? 'aria-hidden="true"' : 'role="img" aria-label="' + esc(opts.label || 'Your hero') + '"') + ' xmlns="http://www.w3.org/2000/svg">');
    p.push('<defs><radialGradient id="' + id + 'a"><stop offset="0" stop-color="' + rc + '" stop-opacity=".55"/><stop offset="1" stop-color="' + rc + '" stop-opacity="0"/></radialGradient>' +
      '<filter id="' + id + 'g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>');
    // Aura: grows with rank.
    if (r >= 1) p.push('<circle cx="50" cy="66" r="' + (30 + r * 3) + '" fill="url(#' + id + 'a)"/>');
    if (r >= 3) p.push('<g class="hq-spin"><circle cx="50" cy="66" r="' + (34 + r * 2) + '" fill="none" stroke="' + rc + '" stroke-opacity=".5" stroke-width="1" stroke-dasharray="3 6"/></g>');
    if (r >= 5) { var rays = ''; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; rays += '<line x1="' + (50 + Math.cos(a) * 40).toFixed(1) + '" y1="' + (66 + Math.sin(a) * 40).toFixed(1) + '" x2="' + (50 + Math.cos(a) * 48).toFixed(1) + '" y2="' + (66 + Math.sin(a) * 48).toFixed(1) + '"/>'; } p.push('<g class="hq-spin rev" stroke="' + rc + '" stroke-opacity=".55" stroke-width="1.5" stroke-linecap="round">' + rays + '</g>'); }
    p.push('<ellipse cx="50" cy="112" rx="22" ry="4" fill="#000" opacity=".35"/>');
    p.push('<g class="hq-bob">');
    // Cloak, behind the body.
    if (t.cloak >= 2) {
      var len = 96 + t.cloak * 2, fl = 6 + t.cloak * 2;
      p.push('<path d="M38 58 Q50 54 62 58 L' + (62 + fl) + ' ' + len + ' Q50 ' + (len + 4) + ' ' + (38 - fl) + ' ' + len + ' Z" fill="' + d('cloak') + '" stroke="' + c('cloak') + '" stroke-width="1.5"/>');
      p.push('<path d="M42 60 L' + (58 + fl / 2) + ' ' + (len - 3) + ' L' + (42 - fl / 2) + ' ' + (len - 3) + ' Z" fill="' + c('cloak') + '" opacity=".25"/>');
      if (t.cloak >= 5) p.push('<g fill="#fff" opacity=".85"><circle cx="40" cy="86" r=".9"/><circle cx="58" cy="92" r=".9"/><circle cx="47" cy="99" r=".7"/><circle cx="64" cy="80" r=".7"/><circle cx="35" cy="96" r=".7"/></g>');
    }
    // Hoodie's hood sits behind the head.
    if (t.armor === 0 && t.helm === 0) p.push('<path d="M35 44 Q50 22 65 44 L62 56 L38 56 Z" fill="#46557a"/>');
    // Legs and boots.
    var boot = t.armor >= 1 ? d('armor') : '#3a3f52';
    p.push('<rect x="42" y="86" width="7" height="18" rx="3" fill="#2b3350"/><rect x="51" y="86" width="7" height="18" rx="3" fill="#2b3350"/>');
    p.push('<rect x="40.5" y="100" width="10" height="7" rx="3" fill="' + boot + '"/><rect x="49.5" y="100" width="10" height="7" rx="3" fill="' + boot + '"/>');
    // Left arm (the hero's right hand holds the weapon on the viewer's right).
    p.push('<rect x="31" y="60" width="7" height="22" rx="3.5" fill="' + (t.armor >= 1 ? d('armor') : '#5b6b8c') + '"/><circle cx="34.5" cy="83" r="3.6" fill="#f2c9a0"/>');
    // Torso.
    if (t.armor === 0) {
      p.push('<rect x="37" y="56" width="26" height="33" rx="8" fill="#5b6b8c"/><path d="M42 78 H58" stroke="#46557a" stroke-width="2" stroke-linecap="round"/><path d="M46 58 L48 66 M54 58 L52 66" stroke="#cbd5e1" stroke-width="1" stroke-linecap="round"/>');
    } else {
      p.push('<rect x="37" y="56" width="26" height="33" rx="7" fill="' + d('armor') + '"/>');
      p.push('<path d="M39 58 Q50 54 61 58 L60 80 Q50 88 40 80 Z" fill="' + c('armor') + '" stroke="' + d('armor') + '" stroke-width="1"' + (t.armor >= 4 ? ' filter="url(#' + id + 'g)"' : '') + '/>');
      if (t.armor === 1) p.push('<g fill="' + d('armor') + '" opacity=".6"><circle cx="45" cy="64" r="1"/><circle cx="50" cy="64" r="1"/><circle cx="55" cy="64" r="1"/><circle cx="47.5" cy="69" r="1"/><circle cx="52.5" cy="69" r="1"/><circle cx="45" cy="74" r="1"/><circle cx="50" cy="74" r="1"/><circle cx="55" cy="74" r="1"/></g>');
      if (t.armor >= 2) p.push('<ellipse cx="37" cy="59" rx="6" ry="4.5" fill="' + c('armor') + '" stroke="' + d('armor') + '"/><ellipse cx="63" cy="59" rx="6" ry="4.5" fill="' + c('armor') + '" stroke="' + d('armor') + '"/>');
      if (t.armor >= 3) p.push('<path d="M50 63 L55 69 L50 75 L45 69 Z" fill="#0d1220" stroke="#6ee7ff" stroke-width="1.2"/><circle cx="50" cy="69" r="1.6" fill="#6ee7ff"/>');
      if (t.armor >= 5) p.push('<path d="M31 57 L26 50 L33 54 Z M69 57 L74 50 L67 54 Z" fill="' + c('armor') + '"/>');
      p.push('<rect x="39" y="82" width="22" height="4" rx="2" fill="' + d('armor') + '"/>');
    }
    // Scarf (the first cloak tier) sits over the collar.
    if (t.cloak >= 1) p.push('<path d="M40 56 Q50 61 60 56 L60 60 Q50 65 40 60 Z" fill="' + c('cloak') + '"/>' + (t.cloak === 1 ? '<path d="M56 60 L60 72 L55 71 Z" fill="' + c('cloak') + '"/>' : ''));
    // Head.
    p.push('<circle cx="50" cy="42" r="13" fill="#f2c9a0"/>');
    if (t.helm < 2) p.push('<path d="M37 41 Q38 27 50 28 Q62 27 63 41 Q58 34 50 35 Q42 34 37 41 Z" fill="#2a1f1a"/>');
    p.push('<ellipse cx="45.5" cy="44" rx="1.7" ry="2.2" fill="#1b2030"/><ellipse cx="54.5" cy="44" rx="1.7" ry="2.2" fill="#1b2030"/><circle cx="46" cy="43.2" r=".6" fill="#fff"/><circle cx="55" cy="43.2" r=".6" fill="#fff"/>');
    p.push(r >= 3 ? '<path d="M43 40 L48 41 M57 40 L52 41" stroke="#2a1f1a" stroke-width="1.2" stroke-linecap="round"/>' : '');
    p.push('<path d="M47 49 Q50 51.5 53 49" stroke="#7c3f2a" stroke-width="1.1" fill="none" stroke-linecap="round"/><circle cx="43" cy="47.5" r="1.5" fill="#f59e9e" opacity=".5"/><circle cx="57" cy="47.5" r="1.5" fill="#f59e9e" opacity=".5"/>');
    // Helm.
    var hc = c('helm'), hd = d('helm');
    if (t.helm === 1) p.push('<path d="M37 37 Q38 24 50 24 Q62 24 63 37 Z" fill="' + hc + '" stroke="' + hd + '"/><rect x="34" y="35.5" width="32" height="3" rx="1.5" fill="' + hd + '"/>');
    if (t.helm >= 2) {
      p.push('<path d="M36 42 Q36 25 50 25 Q64 25 64 42 L62 42 Q61 33 50 33 Q39 33 38 42 Z" fill="' + hc + '" stroke="' + hd + '"' + (t.helm >= 4 ? ' filter="url(#' + id + 'g)"' : '') + '/>');
      p.push('<rect x="40" y="33" width="20" height="4" rx="2" fill="#6ee7ff" opacity=".85"/>');
    }
    if (t.helm === 3) p.push('<path d="M50 25 Q58 14 66 18 Q58 18 52 26 Z" fill="#fb7185"/>');
    if (t.helm === 4) p.push('<path d="M37 32 L30 20 L40 29 Z M63 32 L70 20 L60 29 Z" fill="' + hc + '" stroke="' + hd + '"/>');
    if (t.helm >= 5) p.push('<path d="M39 27 L41 17 L45 24 L50 14 L55 24 L59 17 L61 27 Z" fill="' + hc + '" stroke="' + hd + '"/><circle cx="50" cy="20" r="1.8" fill="#fb7185"/><circle cx="42" cy="22" r="1.2" fill="#6ee7ff"/><circle cx="58" cy="22" r="1.2" fill="#6ee7ff"/>');
    // Weapon arm and weapon.
    p.push('<rect x="62" y="60" width="7" height="20" rx="3.5" fill="' + (t.armor >= 1 ? d('armor') : '#5b6b8c') + '"/>');
    if (t.blade === 0) p.push('<path d="M66 84 L80 52" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round"/><path d="M78.5 55 L81 50" stroke="#a3713f" stroke-width="3" stroke-linecap="round"/>');
    else {
      var L2 = 24 + t.blade * 4, ang = -62 * Math.PI / 180, hx = 66, hy = 82, tx = hx + Math.cos(ang) * L2, ty = hy + Math.sin(ang) * L2;
      var nx = Math.cos(ang + Math.PI / 2) * (1.8 + t.blade * 0.25), ny = Math.sin(ang + Math.PI / 2) * (1.8 + t.blade * 0.25);
      var bx = hx + Math.cos(ang) * 6, by = hy + Math.sin(ang) * 6;
      p.push('<path d="M' + (bx + nx).toFixed(1) + ' ' + (by + ny).toFixed(1) + ' L' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ' L' + (bx - nx).toFixed(1) + ' ' + (by - ny).toFixed(1) + ' Z" fill="' + c('blade') + '" stroke="' + d('blade') + '" stroke-width=".8"' + (t.blade >= 3 ? ' filter="url(#' + id + 'g)"' : '') + '/>');
      p.push('<path d="M' + (bx + nx * 2.4).toFixed(1) + ' ' + (by + ny * 2.4).toFixed(1) + ' L' + (bx - nx * 2.4).toFixed(1) + ' ' + (by - ny * 2.4).toFixed(1) + '" stroke="' + d('blade') + '" stroke-width="2.4" stroke-linecap="round"/>');
      p.push('<path d="M' + hx + ' ' + hy + ' L' + bx.toFixed(1) + ' ' + by.toFixed(1) + '" stroke="#3b2a1e" stroke-width="2.6" stroke-linecap="round"/>');
      if (t.blade >= 5) p.push('<g class="hq-twinkle" fill="#fff"><circle cx="' + (tx - 3).toFixed(1) + '" cy="' + (ty + 6).toFixed(1) + '" r="1"/><circle cx="' + (tx + 4).toFixed(1) + '" cy="' + (ty + 2).toFixed(1) + '" r=".8"/><circle cx="' + (tx - 1).toFixed(1) + '" cy="' + (ty - 3).toFixed(1) + '" r=".7"/></g>');
    }
    p.push('<circle cx="65.5" cy="82" r="3.6" fill="#f2c9a0"/>');
    p.push('</g>');
    // Familiar: a small cache sprite that floats beside the hero.
    if (t.familiar >= 1) {
      var fr = 2.5 + t.familiar * 1.1, fc = TIER[t.familiar];
      p.push('<g class="hq-float">');
      if (t.familiar >= 4) p.push('<path d="M' + (20 + fr) + ' 30 Q' + (32 + fr) + ' 36 ' + (40 + fr) + ' 30" stroke="' + fc + '" stroke-width="' + (fr * 0.8) + '" stroke-opacity=".3" fill="none" stroke-linecap="round"/>');
      if (t.familiar >= 5) { var sr = ''; for (var j = 0; j < 8; j++) { var aa = j * Math.PI / 4; sr += '<line x1="' + (20 + Math.cos(aa) * (fr + 2)).toFixed(1) + '" y1="' + (30 + Math.sin(aa) * (fr + 2)).toFixed(1) + '" x2="' + (20 + Math.cos(aa) * (fr + 5)).toFixed(1) + '" y2="' + (30 + Math.sin(aa) * (fr + 5)).toFixed(1) + '"/>'; } p.push('<g stroke="' + fc + '" stroke-width="1.2" stroke-linecap="round">' + sr + '</g>'); }
      p.push('<circle cx="20" cy="30" r="' + (fr + 2.5) + '" fill="' + fc + '" opacity=".25"/><circle cx="20" cy="30" r="' + fr + '" fill="' + fc + '" filter="url(#' + id + 'g)"/>');
      if (t.familiar >= 2) p.push('<circle cx="' + (20 - fr * 0.3) + '" cy="29.5" r="' + (fr * 0.15) + '" fill="#1b2030"/><circle cx="' + (20 + fr * 0.3) + '" cy="29.5" r="' + (fr * 0.15) + '" fill="#1b2030"/>');
      p.push('</g>');
    }
    p.push('</svg>');
    return p.join('');
  }
  function portrait(look, cls, opts) {
    var el = h('div', { class: 'hq-portrait ' + (cls || '') });
    el.innerHTML = svg(look, opts);
    return el;
  }
  SD.heroSvg = svg;   // for tests

  /* ---------- Story pop-ups ---------- */
  var queue = [], open = null;
  function queueBeat(id) {
    if (!rec.beats[id]) rec.beats[id] = SD.today();
    if (queue.indexOf(id) < 0) queue.push(id);
    saveRec();
  }
  function showNext() {
    if (open || !queue.length) return;
    if (!rec.story) { queue = []; return; }
    var id = queue.shift(), ch = chapter(id);
    if (!ch) return showNext();
    openChapter(ch, { more: queue.length });
  }
  // A chapter as a dialog. opts.more: chapters still waiting after it; opts.look: draw this look instead of the real one.
  function openChapter(ch, opts) {
    opts = opts || {};
    var back = document.activeElement, now = opts.look || current();
    var boss = ch.id.indexOf('boss.') === 0;
    var go = h('button', { class: 'btn primary', onclick: close }, boss ? 'Begin the fight' : opts.more ? 'Continue (' + opts.more + ' more)' : 'Continue');
    var off = rec.story && !opts.reread ? h('button', { class: 'btn', onclick: function () { rec.story = false; saveRec(); queue = []; close(); SD.toast('Story pop-ups are off. Every chapter is still on the hero page.'); } }, 'Turn off story pop-ups') : null;
    var titleId = 'hq-t' + (++uid);
    var panel = h('div', { class: 'hq-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
      h('div', { class: 'hq-dart' }, portrait(now, 'md')),
      h('div', { class: 'hq-dtext' },
        h('div', { class: 'label' }, '📜 ' + ch.kicker),
        h('h2', { id: titleId }, ch.title),
        fill(ch.text).split(/\n\s*\n/).map(function (x) { return h('p', {}, x); }),
        h('div', { class: 'row wrap' }, go, off)));
    var layer = h('div', { class: 'hq-modal', onclick: function (e) { if (e.target === layer) close(); } }, panel);
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {   // keep focus inside the dialog
        var f = panel.querySelectorAll('button'), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function close() {
      document.removeEventListener('keydown', key, true);
      layer.remove(); open = null;
      if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true });
      if (!opts.reread) showNext();
    }
    document.addEventListener('keydown', key, true);
    document.body.appendChild(layer); open = layer;
    go.focus({ preventScroll: true });
  }

  /* ---------- Level-up and new gear ---------- */
  var bannerTimer = null;
  // A banner at the bottom of the screen, which does not stop whatever is on the page.
  function banner(now, ups, levelUp) {
    var box = document.querySelector('.hq-banner');
    if (box) box.remove();
    clearTimeout(bannerTimer);
    var lines = [];
    if (levelUp) lines.push(h('div', { class: 'hq-bhead' }, '⬆️ Level ' + now.level + ' · ' + now.title));
    ups.forEach(function (u) { var s = SLOTS.filter(function (x) { return x.id === u; })[0]; lines.push(h('div', { class: 'hq-bgear' }, s.icon + ' New ' + s.label.toLowerCase() + ': ', h('b', { style: 'color:' + TIER[now.tiers[u]] }, s.names[now.tiers[u]]))); });
    if (!levelUp && !ups.length) return;
    box = h('div', { class: 'hq-banner', role: 'status' },
      portrait(now, 'sm shine'),
      h('div', { class: 'hq-btext' }, lines, h('a', { href: '#/hero', onclick: function () { box.remove(); } }, 'See your hero →')),
      h('button', { class: 'btn mini', 'aria-label': 'Dismiss', onclick: function () { box.remove(); } }, '✕'));
    box.addEventListener('mouseenter', function () { clearTimeout(bannerTimer); });
    box.addEventListener('mouseleave', function () { bannerTimer = setTimeout(function () { box.remove(); }, 2500); });
    document.body.appendChild(box);
    bannerTimer = setTimeout(function () { box.remove(); }, 7000);
  }

  // Compare the progress with what this device has already shown: celebrate what went up, and queue new chapters.
  var checkTimer = null, started = false;
  function check() {
    if (!started) return;
    var now = current(), seen = rec.seen, ups = [];
    SLOTS.forEach(function (s) { if (now.tiers[s.id] > seen.tiers[s.id]) ups.push(s.id); });
    var levelUp = now.level > seen.level;
    if (levelUp || ups.length) banner(now, ups, levelUp);
    rec.seen = { level: now.level, tiers: now.tiers };   // follows the progress down too (a reset, a replaced lab)
    var got = earned(now);
    // Arrivals are shown when you open a topic or boss (onRoute); everything else earned since is queued for the next page.
    Object.keys(got).forEach(function (id) { if (!rec.beats[id] && !/^(in|boss)\./.test(id)) { rec.beats[id] = SD.today(); pending.push(id); } });
    saveRec();
    if (SD.state.resetAt !== rec.resetAt) {
      rec.resetAt = SD.state.resetAt;
      if (!SD.state.xp) { rec.beats = {}; pending = []; queueBeat('prologue'); showNext(); }
      saveRec();
    }
  }
  var pending = [];

  // After each page change: arrivals for the topic or boss just opened, then whatever was earned on the last page.
  function onRoute() {
    var parts = (location.hash || '#/map').replace(/^#\/?/, '').split('/'), v = parts[0], id = '';
    try { id = decodeURIComponent(parts[1] || ''); } catch (e) { id = ''; }
    pending.forEach(function (x) { if (queue.indexOf(x) < 0) queue.push(x); });
    pending = [];
    if (v === 'topic' && Object.prototype.hasOwnProperty.call(SD.topicById, id)) {
      var t = SD.topicById[id], w = SD.worlds.filter(function (x) { return x.mods.indexOf(t.mod) >= 0; })[0];
      if (w && !rec.beats['in.' + w.id]) queueBeat('in.' + w.id);
    }
    if (v === 'boss' && id && SD.bosses.some(function (b) { return b.id === id; }) && !rec.beats['boss.' + id]) queueBeat('boss.' + id);
    if (!rec.story && queue.length) { SD.toast('📜 New chapter in your hero\'s story'); queue = []; return; }
    showNext();
  }

  /* ---------- Pieces for other views ---------- */
  function hudButton() {
    if (!rec) return null;
    var now = current();
    return h('a', { class: 'meter hq-hud', href: '#/hero', title: rec.name + ' · Lv ' + now.level + ' ' + now.title, 'aria-label': 'Your hero, ' + rec.name + ', level ' + now.level }, portrait(now, 'xs', { still: true, label: '' }));
  }
  // The next gear upgrade that is closest to done, as a line for the map.
  function nextUp(now) {
    var best = null;
    SLOTS.forEach(function (s) {
      var g = now.gear[s.id];
      if (g.tier >= 5 || g.need == null) return;
      var frac = g.need ? Math.min(1, g.n / g.need) : 0;
      if (!best || frac > best.frac) best = { s: s, g: g, frac: frac };
    });
    return best;
  }
  function band() {
    if (!rec) return null;
    var now = current(), nx = nextUp(now);
    var f = h('div', { class: 'fill' }); f.style.width = Math.round(now.lv.pct * 100) + '%';
    return h('a', { class: 'hq-band card', href: '#/hero' },
      portrait(now, 'sm'),
      h('div', { class: 'hq-bandtext' },
        h('div', {}, h('b', {}, rec.name), h('span', { class: 'muted' }, ' · Lv ' + now.level + ' ' + now.title)),
        h('div', { class: 'track' }, f),
        nx ? h('div', { class: 'muted' }, 'Next gear: ', h('b', { style: 'color:' + TIER[nx.g.tier + 1] }, nx.s.names[nx.g.tier + 1]), ' — ' + nx.g.hint + ' (' + nx.g.n + '/' + nx.g.need + ')')
          : h('div', { class: 'muted' }, 'Every slot is gold. Legendary.')),
      h('span', { class: 'hq-bandgo' }, 'Hero & story →'));
  }

  /* ---------- Hero page ---------- */
  function view(main, sub) {
    var now = current(), preview = sub === 'preview';
    var look = { rank: now.rank, tiers: Object.assign({}, now.tiers) }, plevel = now.level;
    var big = h('div', { class: 'hq-stage' });
    var nameEl = h('h1', {}, rec.name), lvEl = h('p', { class: 'muted' });
    function drawBig() {
      clear(big); big.appendChild(portrait(look, 'lg', { label: rec.name + ', level ' + plevel }));
      var tt = RANKS[rankOf(plevel)];
      lvEl.textContent = 'Lv ' + plevel + ' · ' + tt + (preview && (plevel !== now.level || SLOTS.some(function (s) { return look.tiers[s.id] !== now.tiers[s.id]; })) ? ' · preview' : '');
    }
    var f = h('div', { class: 'fill' }); f.style.width = Math.round(now.lv.pct * 100) + '%';
    main.appendChild(h('section', { class: 'hq-top card' }, big,
      h('div', { class: 'hq-topinfo' }, h('div', { class: 'label' }, 'Your hero'), nameEl, lvEl,
        h('div', { class: 'track' }, f), h('p', { class: 'muted' }, now.lv.into + ' / ' + now.lv.span + ' XP to level ' + (now.level + 1) + '. Level comes from XP; gear comes from what you finish.'))));
    drawBig();

    main.appendChild(h('h2', {}, 'Gear'));
    main.appendChild(h('div', { class: 'hq-gear' }, SLOTS.map(function (s) {
      var g = now.gear[s.id], ff = h('div', { class: 'fill' });
      ff.style.width = (g.need ? Math.min(100, Math.round(g.n / g.need * 100)) : 100) + '%';
      return h('div', { class: 'hq-slot card t' + g.tier },
        h('div', { class: 'label' }, s.icon + ' ' + s.label + ' · from ' + s.from),
        h('div', { class: 'hq-item', style: 'color:' + TIER[g.tier] }, s.names[g.tier]),
        h('div', { class: 'hq-pips', 'aria-label': 'Tier ' + g.tier + ' of 5' }, [1, 2, 3, 4, 5].map(function (k) { return h('i', { class: k <= g.tier ? 'on' : '', style: k <= g.tier ? 'background:' + TIER[k] : '' }); })),
        g.tier < 5 ? [h('div', { class: 'muted' }, 'Next: ', h('b', { style: 'color:' + TIER[g.tier + 1] }, s.names[g.tier + 1]), ' — ' + g.hint), h('div', { class: 'track' }, ff), h('div', { class: 'muted small' }, g.n + ' / ' + g.need)]
          : h('div', { class: 'muted' }, 'Gold tier. Nothing left to unlock here.'));
    })));

    // Chronicle: every chapter, readable once unlocked.
    var list = chapters(), have = list.filter(function (c) { return rec.beats[c.id]; }).length;
    main.appendChild(h('h2', {}, '📜 Chronicle'));
    main.appendChild(h('p', { class: 'muted' }, have + ' of ' + list.length + ' chapters unlocked. Arrivals unlock when you open a world or a boss; the rest come from clearing worlds, beating bosses and new ranks.'));
    var chron = h('div', { class: 'hq-chron' });
    function drawChron() {
      clear(chron);
      list.forEach(function (c) {
        var got = !!rec.beats[c.id], can = got || preview;
        chron.appendChild(h('div', { class: 'hq-ch' + (got ? '' : ' locked') },
          h('div', {}, h('div', { class: 'label' }, c.kicker), h('b', {}, got || preview ? c.title : '🔒 ???'), got ? null : h('div', { class: 'muted small' }, c.when)),
          can ? h('button', { class: 'btn mini', onclick: function () { openChapter(c, { reread: true, look: preview ? look : null }); } }, 'Read') : null));
      });
    }
    drawChron();
    main.appendChild(chron);

    // Options.
    main.appendChild(h('h2', {}, 'Options'));
    var nameIn = h('input', { type: 'text', value: rec.name, maxlength: '24', 'aria-label': 'Hero name' });
    nameIn.addEventListener('change', function () { var v = nameIn.value.trim().slice(0, 24); rec.name = v || 'Wren'; nameIn.value = rec.name; saveRec(); nameEl.textContent = rec.name; SD.notify(); });
    var storyIn = h('input', { type: 'checkbox' }); storyIn.checked = rec.story;
    storyIn.addEventListener('change', function () { rec.story = storyIn.checked; saveRec(); });
    main.appendChild(h('div', { class: 'card hq-opts' },
      h('label', { class: 'row wrap' }, h('span', {}, 'Hero name'), nameIn),
      h('label', { class: 'row' }, storyIn, h('span', {}, 'Show story chapters as they unlock (you can always read them here)')),
      h('p', { class: 'muted small' }, 'The name, the story setting and which chapters you have seen are kept on this device. Your hero\'s level and gear come from your progress, so they follow it everywhere.')));

    // Preview: try any level and gear without touching progress.
    var lvIn = h('input', { type: 'range', min: '1', max: '35', value: String(now.level), 'aria-label': 'Preview level' });
    var gearIn = h('input', { type: 'range', min: '0', max: '5', value: '0', 'aria-label': 'Preview gear tier for every slot' });
    var lvOut = h('b', {}, String(now.level)), gearOut = h('b', {}, 'yours');
    lvIn.addEventListener('input', function () { plevel = +lvIn.value; look.rank = rankOf(plevel); lvOut.textContent = lvIn.value; drawBig(); });
    gearIn.addEventListener('input', function () { var k = +gearIn.value; SLOTS.forEach(function (s) { look.tiers[s.id] = k; }); gearOut.textContent = TIER_NAME[k]; drawBig(); });
    var det = h('details', { class: 'card hq-preview' }, h('summary', {}, '🔍 Preview higher levels and gear'),
      h('p', { class: 'muted small' }, 'Changes only the drawing on this page. Your progress is not touched.'),
      h('label', { class: 'row' }, h('span', {}, 'Level '), lvOut, lvIn),
      h('label', { class: 'row' }, h('span', {}, 'Gear '), gearOut, gearIn),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onclick: function () { var fake = { level: plevel, title: RANKS[rankOf(plevel)], rank: look.rank, tiers: look.tiers }; banner(fake, SLOTS.map(function (s) { return s.id; }).filter(function (k) { return look.tiers[k] > 0; }), true); } }, 'Play the level-up banner'),
        h('button', { class: 'btn', onclick: function () { lvIn.value = String(now.level); gearIn.value = '0'; plevel = now.level; look = { rank: now.rank, tiers: Object.assign({}, now.tiers) }; lvOut.textContent = String(now.level); gearOut.textContent = 'yours'; drawBig(); } }, 'Back to my hero')));
    det.open = preview;
    det.addEventListener('toggle', function () { preview = det.open; drawChron(); drawBig(); });
    main.appendChild(det);
  }

  /* ---------- Start ---------- */
  // Called once progress and content are loaded and the first page is drawn.
  function start() {
    rec = loadRec();
    var now = current();
    if (!rec.seen) {
      // First time on this device: start from the progress as it is (no flood of level-ups), unlock the chapters it
      // has already earned for reading later, and open with the prologue.
      rec.seen = { level: now.level, tiers: now.tiers };
      rec.resetAt = SD.state.resetAt;
      var got = earned(now);
      Object.keys(got).forEach(function (id) { if (id !== 'prologue') rec.beats[id] = SD.today(); });
      saveRec();
      queueBeat('prologue');
    }
    if (rec.resetAt !== SD.state.resetAt && !SD.state.xp) { rec.resetAt = SD.state.resetAt; rec.beats = {}; rec.seen = { level: now.level, tiers: now.tiers }; queueBeat('prologue'); }
    started = true;
    SD.on(function () { clearTimeout(checkTimer); checkTimer = setTimeout(check, 250); });
    window.addEventListener('hashchange', function () { setTimeout(onRoute, 0); });
    onRoute();
  }

  SD.hero = {
    start: start, view: view, band: band, hudButton: hudButton,
    get ready() { return !!rec; },
    current: current, chapters: chapters, SLOTS: SLOTS, RANKS: RANKS
  };
})(window.SD);
