// ================= boss: the volcano dragon =================
// Five good shots, four phases. The only warnings are in the world itself: how the dragon moves, what colour it glows, what the ground does.
const phaseOf = L => Math.min(4, L.hits + 1);
const HEART_Y = 200, MOUTH_Y = 318;
const BOSS_GAP = [0.7, 0.6, 0.5, 0.4];                  // breathing room between attacks, by phase
const STONE = [1, 0.85, 0.72, 0.62, 0.54];               // every wound makes the heart-stone smaller, drawn and hit zone alike
const BT_ROAM = [60, 75, 90, 105, 115], BT_SWING = 1.9;  // how far (px) and how fast (rad/s) the dragon swoops while you aim, by wounds dealt
const stoneScale = L => STONE[Math.min(L.hits, STONE.length - 1)];
const BOSS_PACE = [1, 0.95, 0.9, 0.85];                  // warnings get a little shorter
const WARN_MIN = 1.0;
const LAIR_TOP = 420;                                    // in the lair the ship may fly anywhere below this line
const BOSS_NEW = [['volley', 'rings', 'lines', 'closing', 'hunter', 'meteors'], ['charge', 'walls', 'pinwheel'], ['wisps', 'black'], []];   // what each phase adds
const BOSS_COMBOS = [['volley', 'meteors'], ['rings', 'hunter'], ['walls', 'meteors'], ['pinwheel', 'meteors'], ['lines', 'volley'], ['charge', 'hunter']];
const lairMouth = L => ({ x: L.dx + L.bx, y: MOUTH_Y + L.by });
function weakPos(L) { return { x: L.dx + L.bx, y: HEART_Y + Math.sin(L.clock * 1.8) * 5 + L.by - L.recoil * 18 }; }   // the heart-stone

function enterLair(retry) {
  const s = state;
  if (!retry) { s.lockedScore = Math.floor(s.distScore) + s.coinScore; s.lockedNorm = Math.floor(s.normScore); }   // score is locked from here on
  s.lair = { hits: 0, meter: 0, bt: null, atk: null, wait: 2.5, bag: [], bagPhase: 0, n: 0, last: '', chainT: 0.3, clock: 0, sway: 0, dx: W / 2, bx: 0, by: 0, recoil: 0, roar: null,
             pose: { hx: 0, hr: 0, hy: 0, jaw: 0, wing: 1, lean: 0, size: 1, glow: 0 }, look: 'calm', dive: 0, diveX: W / 2, diveY: 600, card: !retry, cardT: 0 };
  s.biome = BIOMES.lair; s.prev = null; s.fade = 1;
  s.hp = s.maxHp; s.armor = 0; s.inv = 2; s.over = false; s.ts = 1; s.speed = 280; s.px = W / 2; s.py = 700; s.vx = s.vy = 0; s.trail = [];
  s.cp = { tier: 'lair', restartHp: s.maxHp };
  clearField();
  if (retry) showBanner('The Volcano', 'score -' + Math.round(penalty() * 100) + '%'); else if (s.banner) s.banner.t = 99;   // the card speaks first
}

function bossChain() {                                   // diamonds charge the shot
  const s = state, cx = 50 + Math.random() * (W - 100), wave = 40 * Math.random();
  const chain = { total: 5, got: 0, earned: 0, earnedN: 0, broken: false, done: false };
  for (let i = 0; i < chain.total; i++) {
    const kind = Math.random() < 0.05 ? 'gold' : 'blue';
    s.coins.push({ x: clamp(cx + Math.sin(i * 0.5) * wave, 24, W - 24), y: -30 - i * 38, r: kind === 'blue' ? 8 : 11, kind, got: false, missed: false, ph: i * 0.5, chain });
  }
}

// ---------- the attacks ----------
// The ship is free in the lower half here, so every attack is a shape on that floor. Events: ball (a moving circle), disc (a patch),
// ring (grows, with openings), line (a lit seam), out (everything outside a circle), wall (sweeps with a gap), spoke (turning arms), wisp (hunts).
// The same list drives the hits, the pictures, and a check that a way through exists.
const smooth = u => u * u * (3 - 2 * u);
const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
const TOP = LAIR_TOP, BOT = H - 40;                                      // where the ship may go in the lair
const inX = x => clamp(x, 30, W - 30), inY = y => clamp(y, TOP, BOT);
const angGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const disc = (t0, t1, x, y, R, look, dmg) => ({ k: 'disc', t0, t1, x, y, R, look, dmg });
function fly(t0, T, x0, y0, tx, ty, speed, R, look, dmg) {               // a ball thrown from x0,y0 through tx,ty
  const d = Math.hypot(tx - x0, ty - y0) || 1;
  return { k: 'ball', t0, t1: t0 + T, x0, y0, vx: (tx - x0) / d * speed, vy: (ty - y0) / d * speed, R, look, dmg };
}
function ringAt(ev, t0, x, y, px, py, look, dmg, speed = 260) {          // a growing ring with two openings, never where you already stand
  const mine = Math.atan2(py - y, px - x);
  let gaps;
  for (let i = 0; i < 300; i++) { gaps = [Math.PI / 2 - rnd(0.18, 0.72), Math.PI / 2 + rnd(0.18, 0.72)]; if (gaps.every(g => angGap(g, mine) > 0.23)) break; }
  ev.push({ k: 'ring', t0, t1: t0 + 560 / speed, x, y, v: speed, gaps, h: 0.17, look, dmg });
}

function hitsAt(e, t, x, y, pad) {                                       // would a ship of size pad at x,y be hurt at time t?
  if (e.off || e.wait || t < e.t0 || t > e.t1) return false;
  const u = t - e.t0;
  switch (e.k) {
    case 'disc': return Math.hypot(x - e.x, y - e.y) < e.R + pad * 0.5;
    case 'ball': return Math.hypot(x - e.x0 - e.vx * u, y - e.y0 - e.vy * u) < e.R + pad;
    case 'ring': { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy);
      if (Math.abs(d - e.v * u) > 9 + pad) return false;
      const a = Math.atan2(dy, dx); return !e.gaps.some(g => angGap(a, g) < e.h - pad / d); }
    case 'line': return Math.abs((x - e.x) * e.ny - (y - e.y) * e.nx) < e.R + pad;
    case 'out': { const c = outAt(e, t); return Math.hypot(x - c.x, y - c.y) > c.R - pad * 0.5; }
    case 'wall': { const p = e.p0 + e.v * u; return Math.abs((e.axis === 'y' ? y : x) - p) < 12 + pad && Math.abs((e.axis === 'y' ? x : y) - e.gap) > e.gh - pad; }
    case 'spoke': { const dx = x - e.x, dy = y - e.y; if (Math.hypot(dx, dy) < 24 + pad) return true;
      for (let i = 0; i < e.n; i++) { const a = e.a0 + e.w * u + i * TAU / e.n, al = dx * Math.cos(a) + dy * Math.sin(a);
        if (al > 0 && al < 440 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < 9 + pad) return true; }
      return false; }
  }
  return false;
}
function outAt(e, t) {                                                   // the closing floor: a safe circle that shrinks, holds, then drifts
  const u = t - e.t0, c = smooth(clamp((u - e.hold) / 1.4, 0, 1));
  return { x: e.x + (e.x2 - e.x) * c, y: e.y + (e.y2 - e.y) * c, R: u < e.shrink ? 560 - (560 - e.R) * (u / e.shrink) : e.R };
}
const lineAt = (t0, x, y, ang, look, dmg) => ({ k: 'line', t0, t1: t0 + 0.45, x, y, nx: Math.cos(ang), ny: Math.sin(ang), R: 15, look, dmg });

// Some events choose their place only shortly before they strike (at), so they follow where you are.
const later = (at, make) => ({ k: 'later', at, make, t0: at, t1: at + 2.4, wait: true });

const ATTACKS = {                                        // warn = seconds of hints before anything can hurt; dmg in half-hearts: the harder to dodge, the less it hurts
  volley: { warn: 1.1, build(ev, w, p) {                 // aimed spreads of fire from the jaws
    for (let i = 0; i < 3 + (p >= 3 ? 1 : 0); i++) ev.push(later(w + i * 0.62, (s, L, out, t) => { const m = lairMouth(L), a = Math.atan2(s.py - m.y, s.px - m.x);
      for (let j = -2; j <= 2; j++) out.push(fly(t, 2, m.x, m.y, m.x + Math.cos(a + j * 0.23), m.y + Math.sin(a + j * 0.23), 320, 10, 'fire', 1)); }));
  } },
  rings: { warn: 1.3, build(ev, w, p, px, py, L) {       // rings of fire rolling out from the dragon
    for (let i = 0; i < 2 + (p >= 2 ? 1 : 0) + (p >= 4 ? 1 : 0); i++) ringAt(ev, w - 0.45 + i * 0.8, L.dx, MOUTH_Y - 40, i ? -999 : px, i ? -999 : py, 'ring', 1);
  } },
  lines: { warn: 1.0, build(ev, w, p) {                  // seams in the floor that cross where you are
    for (let i = 0; i < 3 + (p >= 3 ? 1 : 0); i++) ev.push(later(w - 0.85 + i * 0.95, (s, L, out, t) => { const a = rnd(0, Math.PI);
      out.push(lineAt(t + 0.85, s.px, s.py, a, 'seam', 2), lineAt(t + 0.85, inX(s.px + rnd(-150, 150)), inY(s.py + rnd(-110, 110)), a + rnd(1, 2.1), 'seam', 2)); }));
  } },
  closing: { warn: 1.2, build(ev, w, p, px, py) {        // the floor burns in from all sides, leaving one round island that then moves
    const pick = (ax, ay, far) => { let x, y; for (let i = 0; i < 40; i++) { x = rnd(120, W - 120); y = rnd(TOP + 70, BOT - 70); if (Math.hypot(x - ax, y - ay) > far) break; } return [x, y]; };
    const [x, y] = pick(px, py, 140); let x2, y2; for (let i = 0; i < 40; i++) { [x2, y2] = pick(x, y, 80); if (Math.hypot(x2 - x, y2 - y) < 190) break; }
    const hold = 2.3; ev.push({ k: 'out', t0: w, t1: w + hold + 2, x, y, x2, y2, R: 92 - 4 * p, shrink: 1.9, hold, look: 'lava', dmg: 2 });
  } },
  hunter: { warn: 1.0, build(ev, w, p) {                 // fire bursts up wherever you just were: standing still burns
    for (let i = 0; i < 9 + p; i++) ev.push(later(w - 0.7 + i * 0.34, (s, L, out, t) => out.push(disc(t + 0.7, t + 1.7, s.px, s.py, 40, 'pool', 1))));
  } },
  meteors: { warn: 1.1, build(ev, w, p) {
    for (let i = 0; i < 12 + 2 * p; i++) ev.push(later(Math.max(0.1, w - 0.9 + i * 0.2), (s, L, out, t) => {
      out.push(disc(t + 0.9, t + 1.15, i % 3 ? rnd(30, W - 30) : s.px, i % 3 ? rnd(TOP, BOT) : s.py, 36, 'meteor', 1)); }));
  } },
  charge: { warn: 1.3, build(ev, w, p) {                 // the whole dragon tears across the floor: get out of its road and around it
    for (let i = 0; i < 2 + (p >= 3 ? 1 : 0); i++) ev.push(later(w - 1 + i * 1.5, (s, L, out, t) => {
      const a = i % 2 ? (s.px < W / 2 ? Math.PI - rnd(-0.25, 0.45) : rnd(-0.25, 0.45)) : Math.PI / 2 + rnd(-0.7, 0.7), x0 = s.px - Math.cos(a) * 520, y0 = s.py - Math.sin(a) * 520;
      out.push(fly(t + 1, 1.7, x0, y0, s.px, s.py, 620, 58, 'charge', 2)); }));
  } },
  walls: { warn: 1.3, build(ev, w, p) {                  // walls of flame sweep the floor, each with one opening
    for (let i = 0; i < 2 + (p >= 3 ? 1 : 0); i++) ev.push(later(w - 0.7 + i * 1.7, (s, L, out, t) => {
      const y = i % 2 === 0, at = y ? s.px : s.py, lo = y ? 80 : TOP + 40, hi = y ? W - 80 : BOT - 40;
      let gap; for (let j = 0; j < 30; j++) { gap = rnd(lo, hi); const d = Math.abs(gap - at); if (d > 90 && d < 230) break; }
      const fromLow = y ? s.py > (TOP + BOT) / 2 : s.px > W / 2;          // starts on the far side from you
      const p0 = y ? (fromLow ? TOP - 70 : BOT + 60) : (fromLow ? -30 : W + 30), v = (fromLow ? 1 : -1) * (y ? 190 : 220);
      out.push({ k: 'wall', t0: t + 0.7, t1: t + 0.7 + (y ? 2.6 : 2.5), axis: y ? 'y' : 'x', p0, v, gap, gh: 62, look: 'wall', dmg: 2 }); }));
  } },
  pinwheel: { warn: 1.3, build(ev, w, p, px, py) {       // arms of flame turning about a point: circle with them
    const x = clamp(px + (px < W / 2 ? 110 : -110), 130, W - 130), y = clamp(py + rnd(-60, 60), TOP + 80, BOT - 80), n = p >= 3 ? 4 : 3, dir = Math.random() < 0.5 ? -1 : 1;
    ev.push({ k: 'spoke', t0: w, t1: w + 3.6, x, y, n, a0: Math.atan2(py - y, px - x) + Math.PI / n, w: dir * (0.75 + 0.05 * p), look: 'spoke', dmg: 1 });
  } },
  wisps: { warn: 1.1, build(ev, w, p) {
    for (let i = 0; i < 2 + p; i++) ev.push({ k: 'wisp', t0: w - 0.3 + i * 0.55, t1: w - 0.3 + i * 0.55 + 3.6, x: i % 2 ? W - 20 : 20, y: 330, vx: 0, vy: 0, look: 'wisp', dmg: 1, born: false });
  } },
  black: { warn: 1.5, build(ev, w, p) {                  // black fire gathers under you, then spits a ring
    for (let i = 0; i < 1 + (p >= 4 ? 1 : 0); i++) ev.push(later(w - 0.75 + i * 1.5, (s, L, out, t) => {
      out.push(disc(t + 0.75, t + 1.35, s.px, s.py, 70, 'black', 4));
      ringAt(out, t + 1.35, s.px, s.py, -999, -999, 'ring', 1, 190); const r = out[out.length - 1], a = rnd(0, TAU); r.gaps = [a, a + 2.1, a + 4.2]; r.h = 0.5; }));
  } },
};

// Is there a way through, for a ship no faster than a sluggish Tank, after a moment to react? Returns the reachable places step by step, or null.
const PDT = 0.08, PCW = 20;
function planSafe(a, r, x0, y0, delay, margin = 2, from = a.t) {
  const M = Math.floor((W - 2 * r) / PCW) + 1, R = Math.floor((BOT - TOP) / PCW) + 1, pad = r * 0.7 + margin;
  const live = a.ev.filter(e => !e.off && !e.wait && e.k !== 'wisp' && e.t1 > from);
  const N = Math.max(2, Math.ceil((Math.max(from + delay, ...live.map(e => e.t1)) - from) / PDT) + 2);
  const i0 = clamp(Math.round((x0 - r) / PCW), 0, M - 1), j0 = clamp(Math.round((y0 - TOP) / PCW), 0, R - 1);
  let cur = [j0 * M + i0]; const back = [], delayN = Math.round(delay / PDT);
  for (let n = 1; n < N; n++) {
    const t = from + n * PDT, now = live.filter(e => e.t1 >= t - PDT && e.t0 <= t), par = new Int16Array(M * R).fill(-1), next = [];
    for (const c of cur) { const ci = c % M, cj = c / M | 0;
      for (let d = 0; d < (n <= delayN ? 1 : 5); d++) {
        const i = ci + [0, 1, -1, 0, 0][d], j = cj + [0, 0, 0, 1, -1][d]; if (i < 0 || i >= M || j < 0 || j >= R) continue;
        const k = j * M + i; if (par[k] >= 0) continue;
        const x = r + i * PCW, y = TOP + j * PCW; let bad = false;
        const mx = (x + r + ci * PCW) / 2, my = (y + TOP + cj * PCW) / 2;          // the point passed halfway there counts too
        for (const e of now) if (hitsAt(e, t, x, y, pad) || hitsAt(e, t - PDT / 2, x, y, pad) || hitsAt(e, t - PDT / 2, mx, my, pad)) { bad = true; break; }
        if (now.some(e => e.t0 > t - PDT && hitsAt(e, Math.max(e.t0, t - PDT / 2), r + ci * PCW, TOP + cj * PCW, pad))) continue;      // it goes off before the ship has left
        if (bad) continue;
        par[k] = c; next.push(k);
      } }
    if (!next.length) return null;
    back.push(par); cur = next;
  }
  return { back, last: cur, M, from, r };
}

function makeAttack(types, p, px, py) {
  const L = state.lair, a = { types, t: 0, ev: [], side: px < W / 2 ? -1 : 1, warn: 0, end: 0 };
  let offset = 0;
  for (const type of types) {
    const def = ATTACKS[type], w = Math.max(WARN_MIN, def.warn * BOSS_PACE[p - 1]), ev = [];
    def.build(ev, w, p, px, py, L);
    for (const e of ev) { e.t0 += offset; e.t1 += offset; if (e.at !== undefined) e.at += offset; e.type = type; }
    a.ev.push(...ev);
    if (!offset) a.warn = w;
    offset += 0.9;
  }
  a.end = Math.max(...a.ev.map(e => e.t1)) + 0.1;
  return a;
}
function fairAttack(types, p) {                          // only ever send an attack that leaves a way through
  const s = state;
  for (let i = 0; i < 10; i++) {
    const a = makeAttack(i < 7 ? types : types.slice(0, 1), p, s.px, s.py);
    if (planSafe(a, s.r, s.px, s.py, 0.45, 7, 0)) return a;
  }
  return makeAttack(['meteors'], 1, s.px, s.py);
}

function bossAttack() {                                  // new tricks first in each phase, then everything learned, and pairs at the end
  const s = state, L = s.lair, p = phaseOf(L);
  L.n++;
  if (L.bagPhase !== p) { L.bagPhase = p; L.bag = BOSS_NEW[p - 1].slice().sort(() => Math.random() - 0.5); }
  if (!L.bag.length) {
    const known = BOSS_NEW.slice(0, p).flat().sort(() => Math.random() - 0.5);
    L.bag = p < 4 ? known : known.slice(0, 6).concat(BOSS_COMBOS).sort(() => Math.random() - 0.5);
    if (L.bag[L.bag.length - 1] === L.last) L.bag.unshift(L.bag.pop());      // never the same trick twice running
  }
  const pick = L.bag.pop(), types = Array.isArray(pick) ? pick : [pick];
  L.last = types[0];
  return fairAttack(types, p);
}

function bossHurt(units) {
  const s = state, L = s.lair;
  if (s.inv > 0 || s.over || s.win) return false;
  takeHit(units); s.inv = Math.max(build.inv, 1.1) + HIT_GRACE; s.hurt = 0.35;
  L.meter = Math.max(0, L.meter + (units >= 4 ? METER.heavy : METER.hit));
  s.bursts.push({ x: s.px, y: s.py, t: 0, big: true });
  return true;
}

function stepAttack(a, dt) {
  const s = state, L = s.lair;
  a.t += dt;
  const due = a.ev.filter(e => e.k === 'later' && !e.done && a.t >= e.at);
  for (const e of due) {                                 // choose places now; anything that would leave no way through is simply not sent
    e.done = true; const out = []; e.make(s, L, out, a.t);
    for (const o of out) o.type = e.type;
    a.ev.push(...out);
    if (planSafe(a, s.r, s.px, s.py, 0.3)) { for (const o of out) a.end = Math.max(a.end, o.t1 + 0.1); }
    else for (const o of out) o.off = true;
  }
  const pad = s.r * 0.7;
  for (const e of a.ev) {
    if (e.k === 'wisp') {
      const age = a.t - e.t0; if (age < 0 || e.dead) continue;
      e.born = true;
      if (age < 2.1) { const dx = s.px - e.x, dy = s.py - e.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 3); e.vx += (dx / d * 170 - e.vx) * k; e.vy += (dy / d * 170 - e.vy) * k; }   // hunts, then commits
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (Math.hypot(e.x - s.px, e.y - s.py) < 11 + pad && bossHurt(e.dmg)) e.dead = true;
      if (age > 3.6) e.dead = true;
      continue;
    }
    if (e.k === 'later' || e.hit) continue;
    if (hitsAt(e, a.t, s.px, s.py, pad) && bossHurt(e.dmg) && e.k !== 'out') e.hit = true;
  }
}

// how the dragon holds itself before and during each attack: the warning you learn to read
const POSES = {
  calm:     { eye: '#ffc61a', throat: null,      jaw: 0.1, hx: 0,  hr: 0,    hy: 0,   wing: 1,    lean: 0,     size: 1 },
  volley:   { eye: '#ff9a1a', throat: '#ff8a1a', jaw: 1,   hx: 0,  hr: 0,    hy: 8,   wing: 1.05, lean: 0,     size: 1.03 },
  rings:    { eye: '#ff3040', throat: '#ff5020', jaw: 0,   hx: 0,  hr: 0,    hy: -18, wing: 0.7,  lean: 0,     size: 0.86 },
  lines:    { eye: '#ffe680', throat: '#fff0a0', jaw: 0.4, hx: 40, hr: 0.45, hy: 14,  wing: 1,    lean: 0,     size: 1, sway: true },
  closing:  { eye: '#ffb000', throat: '#c8200a', jaw: 0.5, hx: 0,  hr: 0,    hy: 30,  wing: 1.35, lean: 0,     size: 1.05 },
  hunter:   { eye: '#ff4a1a', throat: null,      jaw: 0.2, hx: 30, hr: 0.2,  hy: 20,  wing: 0.8,  lean: 0.12,  size: 1, sided: true },
  meteors:  { eye: '#ffffff', throat: '#ffb070', jaw: 0.6, hx: 0,  hr: 0,    hy: -30, wing: 1.3,  lean: 0,     size: 1 },
  charge:   { eye: '#ff2a2a', throat: null,      jaw: 0.3, hx: 0,  hr: 0,    hy: 10,  wing: 1.3,  lean: 0,     size: 1.1 },
  walls:    { eye: '#bfe8ff', throat: null,      jaw: 0.3, hx: 0,  hr: 0,    hy: -8,  wing: 1.35, lean: 0.07,  size: 1, sided: true, flap: true },
  pinwheel: { eye: '#ff6ad0', throat: '#ff4aa0', jaw: 0.7, hx: 26, hr: 0.25, hy: 0,   wing: 1,    lean: 0,     size: 1, sway: true },
  wisps:    { eye: '#4affc0', throat: '#20d090', jaw: 0.4, hx: 0,  hr: 0,    hy: -4,  wing: 1.15, lean: 0,     size: 1 },
  black:    { eye: '#b04aff', throat: '#3a0060', jaw: 1,   hx: 0,  hr: 0,    hy: -6,  wing: 0.55, lean: 0,     size: 0.96 },
};
function stepPose(L, rdt) {
  const a = L.atk; L.look = a ? a.types[a.types.length > 1 && a.t > a.warn ? 1 : 0] : 'calm';
  const P = POSES[L.look], k = Math.min(1, rdt * 5), q = L.pose, d = P.sided ? a.side : 1;
  const sway = P.sway ? Math.sin(L.clock * 6) : 1;
  const want = { hx: P.hx * d * sway, hr: -P.hr * d * sway, hy: P.hy, jaw: L.roar ? 1 : P.jaw, wing: P.wing + (P.flap ? 0.25 * Math.sin(L.clock * 11) : 0), lean: P.lean * d, size: P.size, glow: P.throat ? 1 : 0 };
  for (const key in want) q[key] += (want[key] - q[key]) * k;
  const c = a && a.ev.find(e => e.look === 'charge' && !e.off && a.t > e.t0 - 0.3 && a.t < e.t1);      // during a charge the dragon itself is what crosses the floor
  if (c) { const u = clamp(a.t - c.t0, 0, c.t1 - c.t0); L.diveX = c.x0 + c.vx * u; L.diveY = c.y0 + c.vy * u; L.dive = a.t < c.t0 ? smooth((a.t - c.t0 + 0.3) / 0.3) : 1; }
  else L.dive = Math.max(0, L.dive - rdt * 3);
}

function updateLair(dt, rdt) {
  const s = state, L = s.lair, p = phaseOf(L);
  L.clock += rdt; L.sway += dt * (0.4 + 0.12 * p);
  L.dx = W / 2 + 50 * Math.sin(L.sway);
  L.recoil = Math.max(0, L.recoil - rdt * 1.6);
  stepPose(L, rdt);
  if (L.bt) {
    L.bt.t += rdt;
    const amp = smooth(Math.min(1, L.bt.t * 2)) * BT_ROAM[Math.min(L.hits, 4)], u = L.bt.t * BT_SWING;   // the whole dragon swoops, carrying the stone: a smooth, readable figure
    L.bx = L.bt.dir * amp * Math.sin(u); L.by = amp * 0.22 * Math.sin(u * 2);
    if (L.bt.t >= BT_TIME) fireShot();
    return;
  }
  const k = Math.min(1, rdt * 4); L.bx -= L.bx * k; L.by -= L.by * k;
  L.chainT -= dt;
  if (L.chainT <= 0) { bossChain(); L.chainT = 2.1; }
  if (L.roar) { L.roar.t += rdt; if (L.roar.t >= L.roar.dur) L.roar = null; return; }
  if (L.atk) {
    stepAttack(L.atk, dt);
    if (L.atk.t >= L.atk.end) { L.atk = null; L.wait = BOSS_GAP[p - 1]; }
  } else if (L.meter >= 1 && s.hp > 0) startBT();          // a full charge waits for the attack in progress to finish
  else { L.wait -= dt; if (L.wait <= 0) L.atk = bossAttack(); }
}
function startBT() { state.lair.bt = { t: 0, dir: Math.random() < 0.5 ? -1 : 1 }; }
function fireShot() {
  const s = state, L = s.lair; if (!L || !L.bt) return;
  const wp = weakPos(L), d = Math.hypot(aimX - wp.x, aimY - wp.y);
  const sc = stoneScale(L);
  L.bt = null; mouseX = null; s.vx = s.vy = 0;          // the ship holds still until you steer again, rather than flying off to where you aimed
  if (d > R_HIT * sc) { L.meter = METER.miss; L.wait = 0.8; s.floats.push({ x: aimX, y: aimY, t: 0, text: 'MISS', color: '#f88' }); return; }
  L.hits++; L.meter = 0; L.recoil = 1; L.atk = null; L.roar = { t: 0, dur: 2.2 };
  s.floats.push({ x: wp.x, y: 280, t: 0, text: d <= R_PERFECT * sc ? 'PERFECT' : 'HIT', color: d <= R_PERFECT * sc ? '#ffe066' : '#ffd2a8' });
  s.bursts.push({ x: wp.x, y: wp.y, t: 0, big: true }, { x: wp.x, y: wp.y, t: 0, gold: true });
  if (L.hits >= BOSS_HITS) { s.win = true; s.winT = 0; return; }
  L.wait = 0.6;
  if (s.hp < s.maxHp) { s.hp = Math.min(s.maxHp, s.hp + 2); s.floats.push({ x: s.px, y: s.py - 30, t: 0, text: '+1 heart', color: '#ff8aa0' }); }
}

