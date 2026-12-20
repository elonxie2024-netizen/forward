// ================= challenge modes: save data, master levels (record / replay), home screen, daily, archive =================
// A "master level" is a normal stretch of the game that was generated ONCE, recorded as plain data (every block, diamond chain and hazard, placed by
// distance) and stored in levels/*.js. Playing it back never generates anything, so everybody gets exactly the same level, whatever the build.
// Normal runs are untouched: they never set state.chal.

// ---------- save data (this browser only) ----------
const SAVE_KEY = 'fwd-save-v1';
const save = (() => {
  let d = {}; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) {}
  d.shards = d.shards | 0;
  d.daily = Object.assign({ streak: 0, last: -1, clears: {}, tries: {} }, d.daily);
  return d;
})();
const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

// ---------- which level is on which day (UTC, so the whole world changes at once) ----------
const DAY_MS = 864e5;
const hasDaily = () => typeof DAILY_LEVELS !== 'undefined' && DAILY_LEVELS.length > 0;
const dayNow = () => hasDaily() ? Math.floor((Date.now() - Date.parse(DAILY_EPOCH + 'T00:00:00Z')) / DAY_MS) : 0;
const dayLevel = d => DAILY_LEVELS[((d % DAILY_LEVELS.length) + DAILY_LEVELS.length) % DAILY_LEVELS.length];
const dayLabel = d => new Date(Date.parse(DAILY_EPOCH + 'T00:00:00Z') + d * DAY_MS).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const streakNow = () => save.daily.last >= dayNow() - 1 ? save.daily.streak : 0;
const levelFor = (kind, day) => dayLevel(day);
const biomeNames = lv => lv.order.map(id => BIOMES[id].name).join(' · ');
let pendingChal = null;                                   // set while the build menu is choosing a build for a challenge

// ---------- recording a master level ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dist0Of = tier => 4 * SEG_LEN.slice(0, tier).reduce((a, b) => a + b, 0);
const PLAIN_DROPS = new Set();                          // what could not be saved as plain data (the curator reports it)
function plain(v, depth = 0) {                            // keeps only plain data: numbers, strings, arrays, simple objects
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : isNaN(v) ? 0 : v > 0 ? 1e9 : -1e9;
  if (depth > 6 || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) return v.map(x => { const p = plain(x, depth + 1); return p === undefined ? null : p; });
  const proto = Object.getPrototypeOf(v); if (proto !== Object.prototype && proto !== null) return undefined;
  const o = {}; for (const k in v) { const p = plain(v[k], depth + 1); if (p !== undefined) o[k] = p; else if (typeof v[k] === 'function' || (v[k] && typeof v[k] === 'object')) PLAIN_DROPS.add((v.type || v.kind || '?') + '.' + k); }
  return o;
}
function recordLevel({ id, tier, order, seed }) {
  const keep = { state, build, mode, rnd: Math.random, rc: removeCoin };
  const ev = [], seenO = new WeakSet(), seenC = new WeakSet(), seenH = new WeakSet(), cids = new Map(), cev = new Map();
  let err = null;
  try {
    Math.random = mulberry(seed); build = BUILDS[0]; mode = 'play';
    reset(); const s = state; s.chal = { rec: true };
    s.tier = tier; s.order = order.slice(); s.bi = 0; s.dist = dist0Of(tier); s.segEnd = s.dist + SEG_LEN[tier];
    clearField(); setBiome(BIOMES[order[0]]);
    removeCoin = function (c) { const e = cev.get(c); if (e) e.dead = true; keep.rc(c); };
    for (let n = 0; !s.chal.finished && n < 60 * 600; n++) {
      s.hp = s.maxHp; s.over = false; s.inv = 9; s.armor = 0; s.px = W / 2 + 150 * Math.sin(s.t * .5);      // a ship that wanders, so aimed hazards are aimed somewhere
      update(1 / 60);
      for (const o of s.obstacles) if (!seenO.has(o)) { seenO.add(o); const v = plain(o); delete v.spent; ev.push({ d: s.dist, k: 'o', v }); }
      for (const c of s.coins) if (!seenC.has(c)) {
        seenC.add(c); const v = plain(Object.assign({}, c, { chain: undefined })); delete v.got; delete v.missed; const e = { d: s.dist, k: 'c', v };
        if (c.chain) { if (!cids.has(c.chain)) cids.set(c.chain, cids.size); e.cid = cids.get(c.chain); }
        cev.set(c, e); ev.push(e);
      }
      for (const h of s.haz) if (!seenH.has(h)) { seenH.add(h); ev.push({ d: s.dist, k: 'h', v: plain(h) }); }
    }
    if (!s.chal.finished) err = 'never finished';
  } catch (e) { err = e.message + ' ' + String(e.stack || '').split('\n')[1]; }
  finally { state = keep.state; build = keep.build; mode = keep.mode; Math.random = keep.rnd; removeCoin = keep.rc; }
  const counts = []; for (const e of ev) if (e.k === 'c' && !e.dead && e.cid !== undefined) counts[e.cid] = (counts[e.cid] || 0) + 1;
  const events = ev.filter(e => !e.dead).map(e => { const o = { d: Math.round(e.d * 10) / 10, k: e.k, v: e.v }; if (e.cid !== undefined) o.c = e.cid; return o; });
  return { err, level: { v: 1, id, tier, order: order.slice(), seed, dist0: dist0Of(tier), chains: counts.map(n => n || 0), ev: events } };
}

// ---------- playing one back ----------
const replaying = s => !!(s.chal && s.chal.level);
function replayEvents(s, dy) {                            // called once a frame, after the ground has moved on: brings in everything now due
  const c = s.chal, ev = c.level.ev;
  while (c.i < ev.length && ev[c.i].d <= s.dist) {
    const e = ev[c.i++], v = JSON.parse(JSON.stringify(e.v)), off = (s.dist - e.d) - dy;       // the frame's own scroll is added right after
    if (e.k === 'o') { v.y += off; v.spent = false; s.obstacles.push(v); }
    else if (e.k === 'c') {
      v.y += off; v.got = false; v.missed = false;
      if (e.c !== undefined) { c.chains[e.c] = c.chains[e.c] || { total: c.level.chains[e.c], got: 0, earned: 0, earnedN: 0, broken: false, done: false }; v.chain = c.chains[e.c]; } else v.chain = null;
      s.coins.push(v);
    } else {
      if (v.type === 'tornado') v.rn = mk(v.rnSeed | 0);                 // a seeded random function cannot be stored as data: make it again from its seed
      if (!v.fixed) v.y += off; s.haz.push(v);
    }
  }
}
function beginChallengeState(level, kind, day, extra) {   // builds the state for a run of this level with the current build
  reset(); const s = state;
  s.chal = Object.assign({ kind, day, level, i: 0, chains: [], dist0: level.dist0, len: level.order.length * SEG_LEN[level.tier], attempt: 1 }, extra);
  s.tier = level.tier; s.order = level.order.slice(); s.bi = 0; s.dist = level.dist0; s.segEnd = s.dist + SEG_LEN[level.tier];
  s.cp = { tier: level.tier, dist: s.dist, distScore: 0, coinScore: 0, normScore: 0, entryHp: s.maxHp, restartHp: s.maxHp, order: level.order.slice() };
  clearField(); setBiome(BIOMES[s.order[0]]); s.inv = 1.5;
  return s;
}
function startChallenge(kind, day) {
  const D = save.daily; D.tries[day] = (D.tries[day] || 0) + 1; writeSave();
  const level = levelFor(kind, day); warmFloors(level.order);
  const s = beginChallengeState(level, kind, day, { attempt: D.tries[day] });
  mode = 'play'; paused = false; resumeT = 0; return s;
}
function challengeDone() {                                // the last biome is finished
  const s = state, c = s.chal;
  if (c.rec || c.sim) { c.finished = true; return; }
  s.score = Math.floor(s.distScore) + s.coinScore; c.done = true; c.time = s.clock;
  recordClear(s); mode = 'result';
}
function recordClear(s) {
  const c = s.chal, D = save.daily, day = c.day, had = D.clears[day], rec = had || { best: 0, n: 0, build: build.id };
  const newBest = s.score > rec.best; if (newBest) { rec.best = s.score; rec.build = build.id; } rec.n++; D.clears[day] = rec;
  let reward = 2, streakUp = false;
  if (!had) {
    reward = 10;
    if (day === dayNow()) { D.streak = D.last === day - 1 ? D.streak + 1 : 1; D.last = day; streakUp = true; reward += 2 * Math.min(D.streak, 10); }
  }
  save.shards += reward; writeSave();
  c.result = { score: s.score, newBest, first: !had, reward, streak: streakNow(), streakUp };
}

// ---------- a stand-in player, used by the curator to judge how a level plays ----------
function botTarget(s) {
  const r = s.r + 12; let best = s.px, bs = -1e9;
  for (let x = 24; x <= W - 24; x += 8) {
    let clear = 420;
    for (const o of s.obstacles) {
      if (o.off) continue;
      for (const q of o.rects) {
        const top = o.y + q.y, bot = top + q.h;
        if (top > s.py + 30 || bot < s.py - 420 || x + r < o.x + q.x || x - r > o.x + q.x + q.w) continue;
        clear = Math.min(clear, Math.max(0, s.py - 20 - bot));
      }
    }
    const sc = clear - Math.abs(x - s.px) * .55;
    if (sc > bs) { bs = sc; best = x; }
  }
  return best;
}
function botPlay(level, b) {                              // returns damage taken in half-hearts, for a careful weaver that ignores hazards
  const keep = { state, build, mode, mx: mouseX }; let dmg = 0, frames = 0, used = 0;
  try {
    build = b; mode = 'play'; const s = beginChallengeState(level, 'sim', 0, { sim: true }); s.inv = 0;
    while (!s.chal.finished && frames < 60 * 600) {
      frames++; mouseX = botTarget(s);
      const before = s.hp + (s.armor || 0); update(1 / 60);
      const after = s.hp + (s.armor || 0); if (after < before) dmg += before - after;
      if (s.hp <= 4) s.hp = s.maxHp; s.over = false; s.wind = false;
    }
    used = s.chal.i;
  } finally { state = keep.state; build = keep.build; mode = keep.mode; mouseX = keep.mx; }
  return { dmg, seconds: Math.round(frames / 60), used, total: level.ev.length };
}

// ---------- screens: home, archive, result ----------
let homeSel = 0, archPage = 0;
const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const HOME_TILES = [
  { id: 'run',      x: 20,  y: 150, w: 440, h: 100, col: '#6df' },
  { id: 'daily',    x: 20,  y: 266, w: 216, h: 184, col: '#ffd23f' },
  { id: 'weekly',   x: 244, y: 266, w: 216, h: 184, col: '#a77bff', off: 'Coming soon' },
  { id: 'gauntlet', x: 20,  y: 466, w: 440, h: 84,  col: '#ff8a3a', off: 'Coming soon' },
  { id: 'archive',  x: 20,  y: 566, w: 216, h: 84,  col: '#9ff' },
  { id: 'skins',    x: 244, y: 566, w: 216, h: 84,  col: '#ff5ccf', off: 'Coming soon' },
];
function drawBackdrop(dt) {
  const s = state, g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'hsl(235 60% 6%)'); g.addColorStop(1, 'hsl(275 55% 14%)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const st of s.stars) { st.y += 40 * st.z * dt; if (st.y > H) { st.y = 0; st.x = Math.random() * W; } ctx.fillStyle = `rgba(255,255,255,${0.2 + st.z * 0.5})`; ctx.fillRect(st.x, st.y, 1 + st.z * 1.5, 2 + st.z * 3); }
}
function tileText(t, lines) {                            // left-aligned lines that wrap inside the tile
  ctx.textAlign = 'left'; let y = t.y + 34; const maxW = t.w - 34;
  for (const l of lines) {
    ctx.fillStyle = l.c || 'rgba(255,255,255,.7)'; ctx.font = l.f || '14px system-ui, sans-serif';
    const words = String(l.t).split(' '); let line = '';
    for (const w of words) { const test = line ? line + ' ' + w : w; if (line && ctx.measureText(test).width > maxW) { ctx.fillText(line, t.x + 18, y); y += (l.dy || 24) - 6; line = w; } else line = test; }
    ctx.fillText(line, t.x + 18, y); y += l.dy || 24;
  }
}
function drawHome(dt) {
  drawBackdrop(dt);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '700 46px system-ui, sans-serif'; ctx.fillText('FORWARD', W / 2, 84);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText('a runner that never stops', W / 2, 112);
  ctx.textAlign = 'right'; ctx.fillStyle = '#9ff'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText('Shards  ' + save.shards, W - 20, 30);
  const hov = HOME_TILES.findIndex(t => mouseX !== null && inRect(t, mouseX, mouseY) && !t.off); if (hov >= 0) homeSel = hov;
  const D = save.daily, today = dayNow(), cl = D.clears[today], day = hasDaily() ? dayLevel(today) : null;
  HOME_TILES.forEach((t, i) => {
    const sel = i === homeSel && !t.off;
    ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 14); ctx.fillStyle = t.off ? 'rgba(255,255,255,.03)' : sel ? 'rgba(255,255,255,.11)' : 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = t.off ? 'rgba(255,255,255,.1)' : sel ? t.col : 'rgba(255,255,255,.2)'; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
    const dim = t.off ? .35 : 1; ctx.globalAlpha = dim;
    if (t.id === 'run') tileText(t, [{ t: 'Normal Run', f: '700 26px system-ui, sans-serif', c: '#fff', dy: 28 }, { t: 'Random every time. Five tiers, then the dragon.' }, { t: 'Press 1', f: '12px system-ui, sans-serif', c: t.col }]);
    else if (t.id === 'daily') tileText(t, day ? [{ t: 'Daily Challenge', f: '700 22px system-ui, sans-serif', c: '#fff', dy: 26 }, { t: dayLabel(today) + '  ·  Tier ' + (day.tier + 1), c: t.col }, { t: day.order.map(id => BIOMES[id].name).join(', '), f: '12px system-ui, sans-serif', dy: 22 },
      { t: cl ? 'Cleared  ·  best ' + cl.best : 'Not played yet', c: cl ? '#7dffa0' : '#fff', dy: 24 }, { t: streakNow() ? 'Streak: ' + streakNow() + (streakNow() === 1 ? ' day' : ' days') : 'Clear it to start a streak', c: streakNow() ? '#ffb24a' : 'rgba(255,255,255,.5)', f: '600 14px system-ui, sans-serif', dy: 22 }, { t: 'Press 2', f: '12px system-ui, sans-serif', c: t.col }] : [{ t: 'Daily Challenge', f: '700 22px system-ui, sans-serif', c: '#fff' }, { t: 'Not available' }]);
    else if (t.id === 'weekly') tileText(t, [{ t: 'Weekly Challenge', f: '700 20px system-ui, sans-serif', c: '#fff', dy: 28 }, { t: 'A longer course with a rule of its own', f: '12px system-ui, sans-serif', dy: 22 }]);
    else if (t.id === 'gauntlet') tileText(t, [{ t: 'Weekly Gauntlet', f: '700 22px system-ui, sans-serif', c: '#fff', dy: 28 }, { t: 'One huge themed biome, easy to brutal', f: '13px system-ui, sans-serif' }]);
    else if (t.id === 'archive') tileText(t, [{ t: 'Archive', f: '700 22px system-ui, sans-serif', c: '#fff', dy: 28 }, { t: 'Every past daily. Press 3', f: '13px system-ui, sans-serif' }]);
    else tileText(t, [{ t: 'Skins', f: '700 22px system-ui, sans-serif', c: '#fff', dy: 28 }, { t: 'Look only, never gameplay', f: '13px system-ui, sans-serif' }]);
    ctx.globalAlpha = 1;
    if (t.off) { ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText(t.off, t.x + t.w - 14, t.h < 120 ? t.y + 24 : t.y + t.h - 14); }
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Daily challenges change at midnight UTC. Your progress is saved in this browser.', W / 2, 690);
}
const ARCH_ROWS = 8, ARCH_Y = 120, ARCH_H = 62, ARCH_BACK = { x: W / 2 - 60, y: H - 64, w: 120, h: 38 };
const archDays = () => { const n = dayNow(), a = []; for (let d = n; d >= 0; d--) a.push(d); return a; };
const archRow = i => ({ x: 20, y: ARCH_Y + i * (ARCH_H + 6), w: W - 40, h: ARCH_H });
function drawArchive(dt) {
  drawBackdrop(dt); const days = archDays(), pages = Math.max(1, Math.ceil(days.length / ARCH_ROWS)); archPage = clamp(archPage, 0, pages - 1);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 30px system-ui, sans-serif'; ctx.fillText('Archive', W / 2, 52);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText('Every daily so far. Each one is the same level for everyone.', W / 2, 78);
  ctx.fillText('Page ' + (archPage + 1) + ' of ' + pages + '   (arrow keys or mouse wheel)', W / 2, 98);
  const shown = days.slice(archPage * ARCH_ROWS, archPage * ARCH_ROWS + ARCH_ROWS);
  shown.forEach((d, i) => {
    const r = archRow(i), lv = dayLevel(d), cl = save.daily.clears[d], hov = mouseX !== null && inRect(r, mouseX, mouseY);
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fillStyle = hov ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.05)'; ctx.fill();
    ctx.strokeStyle = d === dayNow() ? '#ffd23f' : 'rgba(255,255,255,.15)'; ctx.lineWidth = d === dayNow() ? 2 : 1; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui, sans-serif'; ctx.fillText((d === dayNow() ? 'Today  ' : '') + dayLabel(d), r.x + 16, r.y + 26);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText('Tier ' + (lv.tier + 1) + '  ·  ' + biomeNames(lv), r.x + 16, r.y + 48);
    ctx.textAlign = 'right'; ctx.fillStyle = cl ? '#7dffa0' : 'rgba(255,255,255,.4)'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText(cl ? 'Cleared  ' + cl.best : 'Not cleared', r.x + r.w - 16, r.y + 36);
  });
  const b = ARCH_BACK; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 15px system-ui, sans-serif'; ctx.fillText('Back', W / 2, b.y + 24);
}
const RES_BTNS = [{ id: 'menu', x: 40, y: H - 130, w: 190, h: 44, t: 'Menu' }, { id: 'again', x: 250, y: H - 130, w: 190, h: 44, t: 'Play again' }];
function drawResult() {
  const s = state, c = s.chal, r = c.result || {};
  ctx.fillStyle = 'rgba(3,4,10,.82)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066'; ctx.font = '600 34px system-ui, sans-serif'; ctx.fillText('Challenge cleared', W / 2, 120);
  ctx.fillStyle = '#fff'; ctx.font = '700 64px system-ui, sans-serif'; ctx.fillText(String(r.score), W / 2, 220);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = r.newBest ? '#7dffa0' : 'rgba(255,255,255,.55)'; ctx.fillText(r.newBest ? (r.first ? 'First clear' : 'New best') : 'Your best here is ' + (save.daily.clears[c.day] || {}).best, W / 2, 250);
  const rows = [['Level', dayLabel(c.day) + '  ·  Tier ' + (c.level.tier + 1)], ['Build', build.name], ['Time', Math.floor(c.time / 60) + ':' + String(Math.floor(c.time % 60)).padStart(2, '0')], ['Falls this run', s.deaths], ['Attempts today', c.attempt], ['Shards earned', '+' + r.reward], ['Streak', r.streak ? r.streak + (r.streak === 1 ? ' day' : ' days') + (r.streakUp ? '  (extended)' : '') : 'none']];
  ctx.font = '17px system-ui, sans-serif'; rows.forEach((q, i) => { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.textAlign = 'left'; ctx.fillText(q[0], 100, 320 + i * 34); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(String(q[1]), W - 100, 320 + i * 34); });
  for (const b of RES_BTNS) { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke(); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.fillText(b.t, b.x + b.w / 2, b.y + 28); }
}
function drawChalOver(s) {                                // the death screen inside a challenge: straight back to the start of the same level
  const c = s.chal, pct = Math.floor(clamp((s.dist - c.dist0) / c.len, 0, 1) * 100);
  ctx.fillStyle = 'rgba(3,4,10,.72)'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '600 36px system-ui, sans-serif'; ctx.fillText('Sent back', W / 2, H / 2 - 50);
  ctx.font = '19px system-ui, sans-serif'; ctx.fillText('You reached ' + pct + '% of the level  ·  attempt ' + c.attempt, W / 2, H / 2 - 10);
  const k = s.cause, bn = k && BIOMES[k.biome] ? BIOMES[k.biome].name : '';
  const what = !k ? '' : k.hz ? (HZ[k.hz] && HZ[k.hz].label || k.hz) + ' in ' + bn : k.blk ? (k.blk === 'deadly' ? 'A black block' : k.blk === 'heavy' ? 'A heavy red block' : 'A block') + ' in ' + bn : (k.text || '') + ' in ' + bn;
  if (what) { ctx.fillStyle = '#ffb27a'; ctx.fillText('What got you: ' + what, W / 2, H / 2 + 22); ctx.fillStyle = '#fff'; }
  ctx.fillText('Same level, same layout, full hearts.', W / 2, H / 2 + 56);
  ctx.font = '600 18px system-ui, sans-serif'; ctx.fillText('Click or press Space to retry  ·  Esc for the menu', W / 2, H - 50);
}
function drawChalProgress(s) {                            // top bar inside a challenge: one segment per biome
  const c = s.chal, n = c.level.order.length, y = 67, h = 10, x0 = 8, gap = 3, w = (W - 16 - gap * (n - 1)) / n, accent = (s.biome.amb && s.biome.amb.color) || '#fff';
  ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, y - 3, W, h + 6);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (w + gap), f = clamp((s.dist - c.dist0 - i * SEG_LEN[c.level.tier]) / SEG_LEN[c.level.tier], 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = i === s.bi ? accent : 'rgba(255,255,255,.75)'; ctx.fillRect(x, y, w * f, h);
  }
}

// ---------- input for those screens (the normal modes keep their own handlers) ----------
function homeAction(id) {
  if (id === 'run') { pendingChal = null; swapMode = false; menuSel = BUILDS.indexOf(build); mode = 'menu'; }
  else if (id === 'daily' && hasDaily()) chooseChallenge('daily', dayNow());
  else if (id === 'archive') { mode = 'archive'; archPage = 0; }
}
function chooseChallenge(kind, day) { pendingChal = { kind, day }; swapMode = false; menuSel = BUILDS.indexOf(build); mode = 'menu'; }
function modesKey(k) {                                    // returns true if it handled the key
  if (mode === 'home') {
    const on = HOME_TILES.map((t, i) => t.off ? -1 : i).filter(i => i >= 0);
    if (k === '1') homeAction('run'); else if (k === '2') homeAction('daily'); else if (k === '3') homeAction('archive');
    else if (k === 'ArrowDown' || k === 's' || k === 'ArrowRight' || k === 'd') homeSel = on[(on.indexOf(homeSel) + 1) % on.length];
    else if (k === 'ArrowUp' || k === 'w' || k === 'ArrowLeft' || k === 'a') homeSel = on[(on.indexOf(homeSel) + on.length - 1) % on.length];
    else if (k === ' ' || k === 'Enter') homeAction(HOME_TILES[homeSel].id);
    return true;
  }
  if (mode === 'archive') {
    if (k === 'Escape' || k === 'Backspace') mode = 'home'; else if (k === 'ArrowRight' || k === 'ArrowDown') archPage++; else if (k === 'ArrowLeft' || k === 'ArrowUp') archPage = Math.max(0, archPage - 1);
    return true;
  }
  if (mode === 'result') {
    if (k === ' ' || k === 'Enter' || k === 'Escape') mode = 'home'; else if (k === 'r') startChallenge(state.chal.kind, state.chal.day);
    return true;
  }
  return false;
}
function modesClick(x, y) {
  if (mode === 'home') { const t = HOME_TILES.find(t => !t.off && inRect(t, x, y)); if (t) homeAction(t.id); }
  else if (mode === 'archive') {
    if (inRect(ARCH_BACK, x, y)) { mode = 'home'; return; }
    const days = archDays(), shown = days.slice(archPage * ARCH_ROWS, archPage * ARCH_ROWS + ARCH_ROWS);
    shown.forEach((d, i) => { if (inRect(archRow(i), x, y)) chooseChallenge('daily', d); });
  } else if (mode === 'result') {
    const b = RES_BTNS.find(b => inRect(b, x, y)); if (b) { if (b.id === 'menu') mode = 'home'; else startChallenge(state.chal.kind, state.chal.day); }
  }
}
cv.addEventListener('wheel', e => { if (mode === 'archive') { archPage = Math.max(0, archPage + (e.deltaY > 0 ? 1 : -1)); e.preventDefault(); } }, { passive: false });
