// ================= challenge engine: save data, master levels (record / replay), objectives, medals, modifiers =================
// A "spec" is one challenge: { kind, title, blurb, goal:{type, ...}, stats, level }. Its `level` is a master level: a stretch of the game generated ONCE,
// recorded as plain data (every block, diamond chain and hazard, placed by distance) and stored in levels/*.js. Playing it back never generates anything,
// so everybody gets exactly the same level whatever their build. Normal runs never set state.chal and are untouched.
// Kinds: daily (one objective on one biome), weekly (three acts with a shared twist), gauntlet (one huge themed descent with zone checkpoints).

const KINDS = ['daily', 'weekly', 'gauntlet'];
const ASSET_V = 14;                                       // keep in step with the ?v= on the script tags (used when levels load on demand)

// ---------- save data (this browser only) ----------
const SAVE_KEY = 'fwd-save-v2';
const save = (() => {
  let d = {}; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) {}
  if (!d.migrated) { try { d.shards = (d.shards | 0) || (JSON.parse(localStorage.getItem('fwd-save-v1') || '{}').shards | 0); } catch (e) {} d.migrated = 1; }
  d.shards |= 0; d.done = d.done || {}; d.tries = d.tries || {};
  if (!d.streak) { const o = (d.streaks || {}).daily || {}; d.streak = { n: o.streak | 0, last: o.last == null ? -1 : o.last, freezes: 0 }; }   // one streak, counted in days, with up to 3 banked freezes
  delete d.streaks;
  return d;
})();
const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

// ---------- which challenge is live when (UTC, so the whole world changes at once) ----------
const DAY_MS = 864e5, EPOCH_MS = Date.parse('2026-12-20T00:00:00Z');      // a Sunday: weeks run Sunday to Saturday
const dayNow = () => Math.floor((Date.now() - EPOCH_MS) / DAY_MS), weekNow = () => Math.floor(dayNow() / 7);
const slotNow = kind => kind === 'daily' ? dayNow() : weekNow();
const dayLabel = d => new Date(EPOCH_MS + d * DAY_MS).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const slotLabel = (kind, slot) => kind === 'daily' ? dayLabel(slot) : 'Week of ' + dayLabel(slot * 7);
const DATA = { daily: () => typeof DAILY_SPECS !== 'undefined' ? DAILY_SPECS : null, weekly: () => typeof WEEKLY_SPECS !== 'undefined' ? WEEKLY_SPECS : null, gauntlet: () => typeof GAUNTLET_SPECS !== 'undefined' ? GAUNTLET_SPECS : null };
const hasData = kind => { const l = DATA[kind](); return !!(l && l.length); };
function loadData(kind) {                                 // the weekly and gauntlet levels are big: fetched in the background, not at start-up
  if (hasData(kind) || loadData.busy[kind]) return; loadData.busy[kind] = true;
  const el = document.createElement('script'); el.src = 'levels/' + kind + '.js?v=' + ASSET_V; document.head.appendChild(el);
}
loadData.busy = {};
const pickSlot = (kind, slot) => { const l = DATA[kind](); return l ? l[((slot % l.length) + l.length) % l.length] : null; };
const specFor = (kind, slot, act) => { const sp = pickSlot(kind, slot); return sp ? (kind === 'weekly' ? sp.acts[act || 0] : sp) : null; };
const keyOf = (kind, slot, act) => kind + ':' + slot + (kind === 'weekly' ? ':' + (act || 0) : '');
const MAX_FREEZES = 3, FREEZE_PRICE = 50;                  // freezes are only bought with shards, never won
const canBuyFreeze = () => save.streak.freezes < MAX_FREEZES && save.shards >= FREEZE_PRICE;
const buyFreeze = () => { if (!canBuyFreeze()) return false; save.shards -= FREEZE_PRICE; save.streak.freezes++; writeSave(); return true; };
const streakNow = () => { const s = save.streak, gap = dayNow() - s.last - 1; return s.last < 0 ? 0 : gap <= 0 ? s.n : gap <= s.freezes ? s.n : 0; };   // a missed day spends a freeze
const streakGap = () => Math.max(0, dayNow() - save.streak.last - 1);
const biomeNames = lv => lv.order.map(id => BIOMES[id] ? BIOMES[id].name : id).join(' · ');
let pendingChal = null;                                   // set while the build menu is choosing a build for a challenge

// ---------- modifiers: rules that change how a challenge plays ----------
const MODS = {
  dark:   { name: 'Lights out',   text: 'You can only see near the ship.' },
  swift:  { name: 'Fast forward', text: 'Everything moves 20% faster.' },
  slick:  { name: 'Slippery',     text: 'Steering glides, like ice.' },
  mirror: { name: 'Mirror',       text: 'Left and right are swapped.' },
  onehit: { name: 'One heart',    text: 'A single hit ends the attempt.' },
  noheal: { name: 'No healing',   text: 'No pluses appear.' },
};
function applyMods(s) {                                   // runs every frame after the hazards: writes next frame's effects
  const m = s.chal && s.chal.mods; if (!m || !m.length) return;
  if (m.includes('dark')) s.fx.dark = Math.max(s.fx.dark, .55);
  if (m.includes('swift')) s.fx.speed *= 1.2;
  if (m.includes('slick')) s.fx.slick = Math.max(s.fx.slick, .55);
  if (m.includes('mirror')) s.fx.reverse = true;
}

// ---------- objectives and medals ----------
// value(s): what the attempt achieved. low: lower is better. thr(spec, b): [bronze, silver, gold] for build b.
const GOALS = {
  score:  { word: 'Score',        unit: 'pts',    value: s => chalScore(s), thr: (sp, b) => { const k = sp.stats.botScore * b.score, cap = .93 * sp.stats.maxScore * b.score; return [.8, 1, 1.2].map(f => Math.round(Math.min(cap, k * f) / 50) * 50); } },
  hits:   { word: 'Hits taken',   unit: 'hits',   value: s => s.hits | 0, low: true, thr: () => [5, 2, 0] },
  chains: { word: 'Clean chains', unit: 'chains', value: s => s.chainsDone | 0, thr: sp => { const t = sp.stats.chainsTotal, b = sp.stats.botChains; return [Math.max(1, Math.round(b * .6)), Math.max(2, Math.round(b * .85)), Math.max(3, Math.round(b * 1.1))].map(v => Math.min(v, t)); } },
  gems:   { word: 'Diamonds',     unit: 'diamonds', value: s => s.gemsGot | 0, thr: sp => { const t = sp.stats.gemsTotal, b = sp.stats.botGems; return [.7, .85, 1].map(f => Math.min(t, Math.round(b * f))); } },
  silver: { word: 'Silver pluses', unit: 'caught', value: s => s.silvers | 0, thr: sp => { const n = sp.stats.silvers; return [Math.max(1, Math.ceil(n * .2)), Math.max(2, Math.ceil(n * .4)), Math.max(3, Math.ceil(n * .6))].map(v => Math.min(v, n)); } },
  time:   { word: 'Time',         unit: 's',      value: s => Math.round(s.clock * 10) / 10, low: true, thr: sp => [1, .92, .85].map(f => Math.round(sp.stats.botSecs * f * 10) / 10) },
};
function chalScore(s) { const raw = Math.floor(s.distScore) + s.coinScore; return s.chal && s.chal.kind === 'gauntlet' ? Math.round(raw * (1 - penalty())) : raw; }   // falls cost score in a gauntlet
const goalOf = sp => GOALS[sp.goal.type];
const thrOf = (sp, b) => {                                // always strictly better from bronze to gold, whatever the data says
  const g = goalOf(sp), t = g.thr(sp, b || build).slice(), step = sp.goal.type === 'score' ? 50 : sp.goal.type === 'time' ? .1 : 1;
  if (sp.goal.type !== 'hits') for (let i = 1; i < 3; i++) t[i] = g.low ? Math.min(t[i], t[i - 1] - step) : Math.max(t[i], t[i - 1] + step);
  return t;
};
const medalFor = (sp, v, b) => { const g = goalOf(sp), t = thrOf(sp, b); let m = 0; for (let i = 0; i < 3; i++) if (g.low ? v <= t[i] : v >= t[i]) m = i + 1; return m; };
const MEDAL_NAMES = ['No medal', 'Bronze', 'Silver', 'Gold'], MEDAL_COL = ['#555', '#cd8a4b', '#c8d0da', '#ffd23f'];
const fmtVal = (sp, v) => sp.goal.type === 'time' ? v.toFixed(1) + 's' : String(v);

// ---------- recording a master level ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dist0Of = tier => 4 * SEG_LEN.slice(0, tier).reduce((a, b) => a + b, 0);
const tierOfDif = d => clamp(Math.round(d / .92 - .5), 0, TIERS.length - 1);
const PLAIN_DROPS = new Set();                            // what could not be saved as plain data (the curator reports it)
function plain(v, depth = 0) {                            // keeps only plain data: numbers, strings, arrays, simple objects
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : isNaN(v) ? 0 : v > 0 ? 1e9 : -1e9;
  if (depth > 6 || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) return v.map(x => { const p = plain(x, depth + 1); return p === undefined ? null : p; });
  const proto = Object.getPrototypeOf(v); if (proto !== Object.prototype && proto !== null) return undefined;
  const o = {}; for (const k in v) { const p = plain(v[k], depth + 1); if (p !== undefined) o[k] = p; else if (typeof v[k] === 'function' || (v[k] && typeof v[k] === 'object')) PLAIN_DROPS.add((v.type || v.kind || '?') + '.' + k); }
  return o;
}
// opts: id, order[], seed, dist0, len, dif:[from,to], mods[], healMul, hazOnly[], hazMul, blockMul, cps (zone checkpoints)
function recordLevel(opts) {
  const keep = { state, build, mode, rnd: Math.random, rc: removeCoin }, o = opts, segLen = o.len / o.order.length;
  const ev = [], seenO = new WeakSet(), seenC = new WeakSet(), seenH = new WeakSet(), cids = new Map(), cev = new Map();
  let err = null, hazOld = null;
  try {
    Math.random = mulberry(o.seed); build = BUILDS[0]; mode = 'play';
    if (o.hazOnly) { hazOld = BIOMES[o.order[0]].haz; BIOMES[o.order[0]].haz = o.hazOnly; }
    reset(); const s = state;
    s.chal = { rec: true, dist0: o.dist0, len: o.len, segLen, dif: o.dif, hazMul: o.hazMul, blockMul: o.blockMul, healMul: o.healMul, mods: o.mods || [] };
    s.tier = tierOfDif(o.dif[0]); s.order = o.order.slice(); s.bi = 0; s.dist = o.dist0; s.segEnd = s.dist + segLen;
    clearField(); setBiome(BIOMES[o.order[0]]);
    removeCoin = function (c) { const e = cev.get(c); if (e) e.dead = true; keep.rc(c); };
    for (let n = 0; !s.chal.finished && n < 60 * 900; n++) {
      s.hp = s.maxHp; s.over = false; s.inv = 9; s.armor = 0; s.px = W / 2 + 150 * Math.sin(s.t * .5);      // a ship that wanders, so aimed hazards are aimed somewhere
      update(1 / 60);
      for (const b of s.obstacles) if (!seenO.has(b)) { seenO.add(b); const v = plain(b); delete v.spent; ev.push({ d: s.dist, k: 'o', v }); }
      for (const c of s.coins) if (!seenC.has(c)) {
        seenC.add(c); const v = plain(Object.assign({}, c, { chain: undefined })); delete v.got; delete v.missed; const e = { d: s.dist, k: 'c', v };
        if (c.chain) { if (!cids.has(c.chain)) cids.set(c.chain, cids.size); e.cid = cids.get(c.chain); }
        cev.set(c, e); ev.push(e);
      }
      for (const h of s.haz) if (!seenH.has(h)) { seenH.add(h); ev.push({ d: s.dist, k: 'h', v: plain(h) }); }
    }
    if (!s.chal.finished) err = 'never finished';
  } catch (e) { err = e.message + ' ' + String(e.stack || '').split('\n')[1]; }
  finally { state = keep.state; build = keep.build; mode = keep.mode; Math.random = keep.rnd; removeCoin = keep.rc; if (hazOld) BIOMES[o.order[0]].haz = hazOld; }
  const counts = []; for (const e of ev) if (e.k === 'c' && !e.dead && e.cid !== undefined) counts[e.cid] = (counts[e.cid] || 0) + 1;
  const events = ev.filter(e => !e.dead).map(e => { const q = { d: Math.round(e.d * 10) / 10, k: e.k, v: e.v }; if (e.cid !== undefined) q.c = e.cid; return q; });
  const level = { v: 2, id: o.id, order: o.order.slice(), dist0: o.dist0, len: o.len, segLen, dif: o.dif, mods: o.mods || [], cps: !!o.cps, seed: o.seed, chains: counts.map(n => n || 0), ev: events };
  return { err, level, stats: levelStats(level) };
}
function levelStats(level) {                              // what a perfect player could get, from the recording itself
  let dist = 0, coins = 0, bonus = 0, silvers = 0, gems = 0, chains = 0; const ch = {};
  for (let d = level.dist0; d < level.dist0 + level.len; d += 10) dist += levelMult(d);
  for (const e of level.ev) if (e.k === 'c') {
    if (e.v.kind === 'silver') silvers++;
    else if (e.v.kind === 'blue' || e.v.kind === 'gold') { const p = Math.round((e.v.kind === 'gold' ? 250 : 50) * levelMult(e.d + 800)); gems++; coins += p; if (e.c !== undefined) ch[e.c] = (ch[e.c] || 0) + p; }
  }
  for (const k in ch) if (level.chains[k] >= 3) { bonus += ch[k]; chains++; }
  return { maxScore: Math.round(dist + coins + bonus), silvers, gemsTotal: gems, chainsTotal: chains };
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
const firstEventAt = (ev, d) => { let lo = 0, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m].d < d) lo = m + 1; else hi = m; } return lo; };
function snapshotCp(s) { const c = s.chal; c.cp = { dist: s.dist, bi: s.bi, segEnd: s.segEnd, distScore: s.distScore, coinScore: s.coinScore, normScore: s.normScore, hits: s.hits | 0, chainsDone: s.chainsDone | 0, gemsGot: s.gemsGot | 0, silvers: s.silvers | 0 }; }
function chalSegment(s) { if (s.chal.level && s.chal.level.cps) snapshotCp(s); }          // called as each new zone begins
function chalRespawn() {                                  // after a death: gauntlets resume at the start of the zone, the rest start again
  const s = state, c = s.chal;
  if (!(c.level && c.level.cps && c.cp)) { startChallenge(c.kind, c.slot, c.act, true); return; }
  const p = c.cp; s.falls = (s.falls | 0) + 1;
  s.over = false; s.wind = false; s.dist = p.dist; s.bi = p.bi; s.segEnd = p.segEnd; s.distScore = p.distScore; s.coinScore = p.coinScore; s.normScore = p.normScore;
  s.hits = p.hits; s.chainsDone = p.chainsDone; s.gemsGot = p.gemsGot; s.silvers = p.silvers; s.biome = BIOMES[s.order[s.bi]]; s.prev = null; s.fade = 1;
  s.sky = { top: s.biome.sky[0].slice(), bot: s.biome.sky[1].slice() }; s.bsp = s.biome.speed || 1; s.boost = 1;
  s.hp = Math.min(s.maxHp, Math.max(4, Math.ceil(s.maxHp / 2))); s.armor = 0; s.inv = 2.5; s.px = W / 2; s.vx = 0; s.trail = []; s.floats = [];
  clearField(); c.i = firstEventAt(c.level.ev, s.dist); c.chains = [];
  showBanner(s.biome.name, 'Back to the start of this zone  ·  falls ' + (s.falls | 0) + '  ·  score -' + Math.round(penalty() * 100) + '%');
}
function beginChallengeState(spec, kind, slot, act, extra) {   // builds the state for a run of this challenge with the current build
  reset(); const s = state, L = spec.level;
  s.chal = Object.assign({ kind, slot, act: act || 0, spec, level: L, i: 0, chains: [], dist0: L.dist0, len: L.len, segLen: L.segLen, dif: L.dif, mods: L.mods || [], attempt: 1, card: false, cardT: 0, cp: null }, extra);
  s.tier = tierOfDif(L.dif[0]); s.order = L.order.slice(); s.bi = 0; s.dist = L.dist0; s.segEnd = s.dist + L.segLen;
  s.hits = 0; s.chainsDone = 0; s.gemsGot = 0; s.silvers = 0; s.falls = 0;
  if (s.chal.mods.includes('onehit')) { s.maxHp = 2; s.hp = 2; }
  s.cp = { tier: s.tier, dist: s.dist, distScore: 0, coinScore: 0, normScore: 0, entryHp: s.maxHp, restartHp: s.maxHp, order: L.order.slice() };
  clearField(); setBiome(BIOMES[s.order[0]]); s.inv = 1.5; if (L.cps) snapshotCp(s);
  return s;
}
function startChallenge(kind, slot, act, retry) {
  const spec = specFor(kind, slot, act); if (!spec) return null;
  const key = keyOf(kind, slot, act); save.tries[key] = (save.tries[key] | 0) + 1; writeSave();
  warmFloors(spec.level.order);
  const s = beginChallengeState(spec, kind, slot, act, { attempt: save.tries[key] });
  s.chal.card = !retry; mode = 'play'; paused = false; resumeT = 0; return s;
}
function closeChalCard() { const c = state.chal; if (c.cardT > .35) { c.card = false; state.clock = 0; showBanner(state.biome.name, ''); } }
function challengeDone() {                                // the last biome is finished
  const s = state, c = s.chal;
  if (c.rec || c.sim) { c.finished = true; return; }
  c.done = true; c.time = s.clock; recordClear(s); mode = 'result';
}
const MEDAL_PAY = [0, 6, 10, 16];
function recordClear(s) {
  const c = s.chal, sp = c.spec, kind = c.kind, key = keyOf(kind, c.slot, c.act), g = goalOf(sp);
  const value = g.value(s), medal = medalFor(sp, value), prev = save.done[key], pm = prev ? prev.medal : 0;
  const rec = prev || { medal: 0, value: null, n: 0, build: build.id }; rec.n++;
  const better = rec.value === null || (g.low ? value < rec.value : value > rec.value); if (better) { rec.value = value; rec.build = build.id; }
  rec.medal = Math.max(rec.medal, medal); save.done[key] = rec;
  let reward = Math.max(0, MEDAL_PAY[medal] - MEDAL_PAY[pm]) * (kind === 'weekly' ? 2 : kind === 'gauntlet' ? 3 : 1), streakUp = false, weeklyDone = false;
  const st = save.streak, today = dayNow(); let froze = 0;
  if (c.slot === slotNow(kind) && medal > 0 && st.last !== today) {                       // any live challenge cleared today keeps the one streak going (a weekly needs all three acts)
    if (kind !== 'weekly' || [0, 1, 2].every(a => ((save.done[keyOf('weekly', c.slot, a)] || {}).medal | 0) > 0)) {
      const gap = st.last < 0 ? 0 : today - st.last - 1;
      if (st.last >= 0 && gap > 0 && gap <= st.freezes) { st.freezes -= gap; froze = gap; st.n++; } else if (st.last >= 0 && gap <= 0) st.n++; else st.n = 1;
      st.last = today; streakUp = true; weeklyDone = kind === 'weekly';
      reward += 2 * Math.min(st.n, 10);
    }
  }
  save.shards += reward; writeSave();
  c.result = { value, medal, pm, reward, streak: streakNow(), freezes: save.streak.freezes, froze, streakUp, weeklyDone, cleared: medal > 0, better };
}

// ---------- a stand-in player, used by the curator to judge how a level plays ----------
function botTarget(s) {
  const r = s.r + 12; let best = s.px, bs = -1e9;
  for (let x = 24; x <= W - 24; x += 8) {
    let clear = 420, pull = 0;
    for (const o of s.obstacles) {
      if (o.off) continue;
      for (const q of o.rects) {
        const top = o.y + q.y, bot = top + q.h;
        if (top > s.py + 30 || bot < s.py - 420 || x + r < o.x + q.x || x - r > o.x + q.x + q.w) continue;
        clear = Math.min(clear, Math.max(0, s.py - 20 - bot));
      }
    }
    for (const c of s.coins) if (!c.got && c.kind !== 'heal' && c.y > s.py - 330 && c.y < s.py - 20 && Math.abs(c.x - x) < 20) pull += 55;
    const sc = Math.min(clear, 300) * 1.2 - Math.abs(x - s.px) * .5 + (clear > 160 ? pull : 0);
    if (sc > bs) { bs = sc; best = x; }
  }
  return best;
}
function botPlay(level, b, goalType) {                    // returns what a careful weaver gets; it ignores hazards and does not chase healing pluses
  const keep = { state, build, mode, mx: mouseX }; let frames = 0, out = null;
  try {
    build = b; mode = 'play'; const spec = { level, goal: { type: goalType || 'score' } };
    const s = beginChallengeState(spec, 'sim', 0, 0, { sim: true }); s.inv = 0; s.chal.mods = []; let dmg = 0;
    while (!s.chal.finished && frames < 60 * 900) {
      frames++; mouseX = botTarget(s);
      const before = s.hp + (s.armor || 0); update(1 / 60);
      const after = s.hp + (s.armor || 0); if (after < before) dmg += before - after;
      if (s.hp <= 4) s.hp = s.maxHp; s.over = false; s.wind = false;
    }
    out = { dmg, secs: Math.round(frames / 6) / 10, score: Math.floor(s.distScore) + s.coinScore, gems: s.gemsGot | 0, chains: s.chainsDone | 0, hits: s.hits | 0, used: s.chal.i, total: level.ev.length };
  } finally { state = keep.state; build = keep.build; mode = keep.mode; mouseX = keep.mx; }
  return out;
}
