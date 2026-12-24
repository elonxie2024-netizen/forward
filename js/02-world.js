// ================= obstacles =================
// Static solid blocks: a list of rects relative to the obstacle's (x, y) top-left. tier sets damage (half-hearts) and look.
const DMG = { small: 1, normal: 2, heavy: 4, deadly: 6 };
const PIECES = [            // cells as [col,row]
  [[0,0]],                                      // single block
  [[0,0],[1,0],[0,1],[1,1]],                    // square
  [[0,0],[0,1],[0,2],[0,3]],                    // tall bar
  [[0,0],[1,0],[2,0],[1,1]],                    // T
  [[0,0],[0,1],[0,2],[1,2]],                    // L
  [[1,0],[1,1],[1,2],[0,2]],                    // J
  [[1,0],[2,0],[0,1],[1,1]],                    // S
];
const levelMult = d => Math.min(4, 1 + d / 88000);   // all points scale up gradually the further you get
const rect = (x, y, w, h) => ({ x, y, w, h });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeObstacle(rects, x, tier = 'normal') {
  const h = Math.max(...rects.map(r => r.y + r.h)), B = state.biome;
  return { x, y: -h, h, rects, tier, spent: false, art: B.id, seed: Math.floor(Math.random() * 1e9) };
}
function pieceObstacle(tier, minIdx = 0) {
  const cells = PIECES[minIdx + Math.floor(Math.random() * (PIECES.length - minIdx))];
  const rects = cells.map(([c, r]) => rect(c * CELL, r * CELL, CELL, CELL));
  const w = (Math.max(...cells.map(c => c[0])) + 1) * CELL;
  return makeObstacle(rects, 20 + Math.random() * (W - 40 - w), tier);
}
function pickWeighted(mix) {
  let tot = 0; for (const k in mix) tot += mix[k];
  let r = Math.random() * tot;
  for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
  return Object.keys(mix)[0];
}

// Is there still a way through? Walks up through the static blocks in small steps, letting the ship drift sideways only as far as it really can at this speed.
function passable(list, fresh) {
  const s = state, solid = list.filter(o => !o.beh && !o.vx), mine = fresh.filter(o => !o.beh && !o.vx);
  if (!mine.length) return true;
  const C = 6, N = Math.floor((W - 24) / C) + 1, STEP = 10, pad = 16;
  const k = clamp(300 * (s.biome.steer || 1) / Math.max(200, s.speed || 0), .4, 1.5), move = Math.max(1, Math.round(k * STEP / C));
  const y0 = Math.max(...mine.map(o => o.y + o.h)) + 450, y1 = Math.min(...mine.map(o => o.y)) - 60;
  let reach = null;
  for (let y = y0; y >= y1; y -= STEP) {
    const wall = new Array(N).fill(false);
    for (const o of solid) for (const r of o.rects) {
      if (y < o.y + r.y - pad || y > o.y + r.y + r.h + pad) continue;
      const a = Math.max(0, Math.ceil((o.x + r.x - pad - 12) / C)), b = Math.min(N - 1, Math.floor((o.x + r.x + r.w + pad - 12) / C));
      for (let i = a; i <= b; i++) wall[i] = true;
    }
    if (!reach) reach = wall.map(v => !v);
    else {
      for (let m = 0; m < move; m++) reach = reach.map((v, i) => v || reach[i - 1] === true || reach[i + 1] === true).map((v, i) => v && !wall[i]);
      reach = reach.map((v, i) => v && !wall[i]);
    }
    if (!reach.includes(true)) return false;
  }
  return true;
}
const tooClose = (a, b) => (a.beh || a.vx || b.beh || b.vx) && a.y - 100 < b.y + b.h && b.y - 100 < a.y + a.h;   // moving blocks need room of their own
function spawnRow() {
  const s = state, B = s.biome, ti = Math.min(s.tier, 3);
  let tier = 'normal'; const tr = Math.random();
  const dif = diffNow(), pDead = pDeadlyAt(dif), pHeavy = pHeavyAt(dif);
  if (tr < pDead) tier = 'deadly';
  else if (tr < pDead + pHeavy) tier = 'heavy';

  const rows = [];
  if (tier === 'small') {                              // 1-3 little blocks
    const n = 1 + Math.floor(Math.random() * 3), sz = 26;
    const rects = Array.from({ length: n }, (_, i) => rect(i * sz, 0, sz, sz));
    rows.push(makeObstacle(rects, 20 + Math.random() * (W - 40 - n * sz), tier));
  } else if (tier === 'deadly') {                      // one lone block, easy to see and avoid
    const sz = Math.random() < .5 ? CELL : CELL * 2;
    rows.push(makeObstacle([rect(0, 0, sz, sz)], 20 + Math.random() * (W - 40 - sz), tier));
  } else if (tier === 'heavy') {
    rows.push(pieceObstacle(tier, 1));
  } else {
    const kind = pickWeighted(B.mix);
    if (kind === 'piece') rows.push(pieceObstacle(tier));
    else if (kind === 'cluster') { rows.push(pieceObstacle(tier)); s.clusterLeft = 2; }   // this row plus two quick follow-ups
    else if (kind === 'slab') {                        // slab jutting in from a side wall
      const w = 110 + Math.random() * 150, h = 40 + Math.floor(Math.random() * 2) * 40;
      rows.push(makeObstacle([rect(0, 0, w, h)], Math.random() < .5 ? 0 : W - w));
    } else if (kind === 'alt') {                       // alternating sides: weave left, right, left
      const w = 170 + Math.random() * 60; s.altSide ^= 1;
      rows.push(makeObstacle([rect(0, 0, w, 44)], s.altSide ? 0 : W - w));
    } else if (kind === 'pair') {                      // slabs from both sides and one in the middle: always two ways through
      const gap = pairGapAt(dif), solid = W - 2 * gap, left = solid * (.2 + Math.random() * .2), mid = solid * (.3 + Math.random() * .2), right = solid - left - mid, h = 50;
      rows.push(makeObstacle([rect(0, 0, left, h)], 0));
      rows.push(makeObstacle([rect(0, 0, mid, h)], left + gap));
      rows.push(makeObstacle([rect(0, 0, right, h)], W - right));
    } else {                                           // pillar in the middle
      const w = 60 + Math.random() * 80, h = 80 + Math.random() * 60;
      rows.push(makeObstacle([rect(0, 0, w, h)], 90 + Math.random() * (W - 180 - w)));
    }
  }
  if (rows.length === 1 && (tier === 'normal' || tier === 'heavy') && Math.random() < pSpecialAt(dif)) rows[0] = specialObstacle(tier, dif);   // shaped, blinking, gated or spinning
  if (rows.length === 1 && !rows[0].beh && (tier === 'normal' || tier === 'heavy') && Math.random() < (B.sweep || 0) + pSweepAt(dif)) {   // some blocks slide from side to side
    const o = rows[0], lo = Math.min(...o.rects.map(r => r.x)), hi = Math.max(...o.rects.map(r => r.x + r.w));
    if (hi - lo < 300) { o.vx = (Math.random() < .5 ? -1 : 1) * (55 + 22 * dif + Math.random() * 30); o.x = clamp(o.x, 6 - lo, W - 6 - hi); }
  }
  if (dif > 2.8 && rows.length === 1 && rows[0].rects.length <= 4 && Math.random() < 0.17 * (dif - 2.8)) {   // deep in the run, rows come doubled up
    const extra = pieceObstacle('normal'); extra.y = -extra.h - 150; rows.push(extra);
  }
  // never leave a section with no way through
  if (rows.length > 1 && !passable([...s.obstacles, ...rows], rows) && rows[1].y < -rows[1].h - 100) rows.length = 1;
  if (rows.some(n => s.obstacles.some(o => tooClose(n, o))) || !passable([...s.obstacles, ...rows], rows)) { s.retry = true; s.dropped = (s.dropped || 0) + 1; return; }      // no hole: another row is tried almost at once
  s.obstacles.push(...rows);

  // a new block can land on diamonds from an earlier chain; drop those so nothing is ever unreachable
  for (const o of rows)
    for (const c of s.coins.filter(c => !c.got && c.kind !== 'silver' && hitsObstacle(o, c.x, c.y, c.r + 6))) removeCoin(c);

  if (Math.random() < (B.chain ?? 0.7)) spawnChain();
}

// A chain is a run of diamonds that look identical. Collect every one to double that chain's points.
function spawnChain() {
  const s = state, B = s.biome, long = Math.random() < (B.long ?? LONG_CHAIN_RATE);
  const n = long ? 14 + Math.floor(Math.random() * 7) : 5 + Math.floor(Math.random() * 3);
  const cx0 = 40 + Math.random() * (W - 80);
  const wave = (long ? 100 : 60) * Math.random(), freq = long ? 0.2 : 0.33;   // gentle enough to steer through
  const chain = { total: 0, got: 0, earned: 0, earnedN: 0, broken: false, done: false };
  const healRate = HEAL_RATE * (B.heal ?? 1) * (1 + Math.min(1.5, s.dist / 29000)) * (s.chal && s.chal.healMul !== undefined ? s.chal.healMul : 1);   // pluses get a bit more common over time
  for (let i = 0; i < n; i++) {
    const kind = Math.random() < GOLD_RATE ? 'gold' : 'blue';
    const c = { x: clamp(cx0 + Math.sin(i * freq) * wave, 24, W - 24), y: -200 - i * 36, r: kind === 'blue' ? 8 : 11,
                kind, got: false, missed: false, ph: i * 0.5, chain };
    if (!s.obstacles.some(o => hitsObstacle(o, c.x, c.y, c.r + 6))) { s.coins.push(c); chain.total++; }
    // Heal pluses are separate from chains: they don't count toward a clean chain and never break one.
    if (Math.random() < healRate) {
      const h = { x: clamp(c.x + (Math.random() < .5 ? -1 : 1) * (50 + Math.random() * 120), 30, W - 30), y: -200 - i * 36, r: 12, kind: 'heal', got: false, missed: false, ph: i, chain: null };
      if (!s.obstacles.some(o => hitsObstacle(o, h.x, h.y, h.r + 6))) s.coins.push(h);
    }
    // Large silver plus: a full heart, same rarity as the small pluses. Ignores obstacles; it wakes up and runs once it's on screen.
    if (Math.random() < healRate)
      s.coins.push({ x: 60 + Math.random() * (W - 120), y: -200 - i * 36, r: 20, kind: 'silver', got: false, missed: false, ph: i, chain: null, active: false });
  }
}

function removeCoin(c) {
  state.coins = state.coins.filter(x => x !== c);
  if (c.chain) { c.chain.total--; checkChain(c.chain); }
}

function checkChain(ch) {
  if (ch.done || ch.broken || ch.total < 3 || ch.got < ch.total) return;
  ch.done = true;
  const s = state;
  if (s.lair) {                                        // in the lair there are no points: a clean chain fills the meter
    s.lair.meter = Math.min(1, s.lair.meter + METER.chain);
    s.floats.push({ x: s.px, y: s.py - 30, t: 0, text: 'CLEAN CHAIN', color: '#ffe066' });
  } else {
    s.coinScore += ch.earned; s.normScore += ch.earnedN; s.chainsDone = (s.chainsDone | 0) + 1;   // doubles the chain
    s.floats.push({ x: s.px, y: s.py - 30, t: 0, text: 'CLEAN CHAIN x2  +' + ch.earned, color: '#ffe066' });
  }
  s.bursts.push({ x: s.px, y: s.py, t: 0, gold: true });
}

// ===== obstacle behaviours: odd shapes, blinkers, closing gates and spinners =====
const SHAPES = {
  plus:     ['.X.', 'XXX', '.X.'],
  stairs:   ['X...', 'XX..', 'XXX.', 'XXXX'],
  diagonal: ['XX...', '.XX..', '..XX.', '...XX'],
  arrow:    ['..X..', '.XXX.', 'XXXXX', '..X..', '..X..'],
  zigzag:   ['XXX..', '..XXX', 'XXX..'],
  comb:     ['X.X.X.X', 'XXXXXXX'],
  diamond:  ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'],
  vee:      ['XX...XX', '.XX.XX.', '..XXX..'],
  crescent: ['XXXX', 'XX..', 'XX..', 'XXXX'],
  tee:      ['XXXXX', '..X..', '..X..'],
};
function shapeObstacle(tier, name) {
  const keys = Object.keys(SHAPES), grid = SHAPES[name || keys[Math.floor(Math.random() * keys.length)]], c = 34, rects = [];
  grid.forEach((row, ri) => { let ci = 0; while (ci < row.length) { if (row[ci] !== 'X') { ci++; continue; } let e = ci; while (e < row.length && row[e] === 'X') e++; rects.push(rect(ci * c, ri * c, (e - ci) * c, c)); ci = e; } });
  const w = Math.max(...grid.map(r => r.length)) * c;
  return makeObstacle(rects, 20 + Math.random() * (W - 40 - w), tier);
}
function gateObstacle(tier, dif) {
  const gc = 150 + Math.random() * (W - 300), gmin = dif < 2 ? 124 : 86, o = makeObstacle([rect(-300, 0, 300, 46), rect(0, 0, 300, 46)], 0, tier);
  o.beh = { kind: 'gate', gc, gmin, gmax: 236, per: Math.max(1.9, 3.1 - .25 * dif), ph: Math.random() * 6 }; return o;
}
function spinnerObstacle(tier, dif) {
  const R = 92, arms = dif > 2.4 && Math.random() < .5 ? 3 : 2, sz = 28, rects = [rect(R - 18, R - 18, 36, 36)];
  for (let a = 0; a < arms; a++) for (let k = 0; k < 3; k++) rects.push(rect(R, R, sz, sz));
  const o = makeObstacle(rects, 0, tier); o.h = 2 * R; o.y = -2 * R; o.x = R + 14 + Math.random() * (W - 2 * R - 28) - R;
  o.beh = { kind: 'spin', R, arms, sz, w: (.9 + .22 * dif) * (Math.random() < .5 ? -1 : 1), a0: Math.random() * TAU, ph: 0 }; return o;
}
function blinkObstacle(tier, dif) {
  const o = Math.random() < .5 ? shapeObstacle(tier) : pieceObstacle(tier), per = Math.max(1.7, 2.8 - .2 * dif);
  o.beh = { kind: 'blink', per, on: .55, ph: Math.random() * per }; return o;
}
function specialObstacle(tier, dif) {
  const r = Math.random();
  return r < .6 ? shapeObstacle(tier) : spinnerObstacle(tier, dif);   // no gate blocks (one way through) and no blinking blocks (near invisible)
}
function updateBeh(o, dt, s) {
  const b = o.beh; if (!b) return; b.age = (b.age || 0) + dt; const a = b.age + b.ph;
  if (b.kind === 'blink') {
    const u = (a % b.per) / b.per, on = u < b.on;
    if (on && o.off) { o.off = false; if (hitsObstacle(o, s.px, s.py, s.r + 8)) o.spent = true; }   // never snaps solid around the ship
    else if (!on) o.off = true;
    o.warn = !!o.off && u > .8;
  } else if (b.kind === 'gate') {
    const gap = b.gmin + (b.gmax - b.gmin) * (.5 + .5 * Math.sin(a * TAU / b.per));
    o.rects[0].x = b.gc - gap / 2 - 300; o.rects[1].x = b.gc + gap / 2; b.gap = gap;
  } else if (b.kind === 'spin') {
    const ang = b.a0 + b.w * a, R = b.R, h = b.sz / 2; let i = 1;
    for (let k = 0; k < b.arms; k++) { const an = ang + k * TAU / b.arms; for (let j = 0; j < 3; j++) { const rad = 40 + j * 26, r = o.rects[i++]; r.x = R + Math.cos(an) * rad - h; r.y = R + Math.sin(an) * rad - h; } }
  }
}
function hitsObstacle(o, cx, cy, cr) {
  if (o.off) return false;
  for (const r of o.rects) {
    const nx = Math.max(o.x + r.x, Math.min(cx, o.x + r.x + r.w));
    const ny = Math.max(o.y + r.y, Math.min(cy, o.y + r.y + r.h));
    if (Math.hypot(cx - nx, cy - ny) < cr) return true;
  }
  return false;
}

// ================= progression: biomes, checkpoints, deaths =================
function setBiome(B) {
  const s = state;
  if (s.biome !== B) {
    s.prev = s.biome; s.fade = 0;
    for (const h of s.haz || []) if (h.fade === undefined) h.fade = 0;   // every hazard of the old place starts fading the moment you cross over, and is harmless from then on
  }
  s.biome = B; showBanner(B.name, B.skill + (s.chal ? '' : '  ·  ' + 'Tier ' + (s.tier + 1))); }

function biomeHeal() {                                   // half a heart back at the start of every new biome
  const s = state; if (s.hp >= s.maxHp) return;
  s.hp = Math.min(s.maxHp, s.hp + 1); s.floats.push({ x: s.px, y: s.py - 40, t: 0, text: '+½ heart', color: '#7dffa0' });
}

function advanceSegment() {
  const s = state;
  s.bi++;
  if (s.bi >= s.order.length) { if (s.chal) challengeDone(); else reachCheckpoint(); return; }
  s.segEnd += s.chal && s.chal.segLen ? s.chal.segLen : SEG_LEN[s.tier]; setBiome(BIOMES[s.order[s.bi]]); biomeHeal();
  if (s.chal) chalSegment(s);
}

// Reached the end of a tier: save a checkpoint, show the debrief for everything coming next.
function reachCheckpoint() {
  const s = state, next = s.tier + 1;
  const floorHp = minHp(); s.hp = Math.max(s.hp, floorHp);        // arriving nearly dead is never worse than falling: you are topped up to the floor
  const entryHp = s.hp;
  s.cp = {
    tier: next, dist: s.dist, distScore: s.distScore, coinScore: s.coinScore, normScore: s.normScore, entryHp,
    restartHp: restartFor(entryHp),     // come back with half the hearts you arrived with, never fewer than half your maximum
    order: next < TIERS.length ? (s.nextOrder || pickOrder(next)) : null,
  };
  s.cp.entryArmor = s.armor || 0; s.floats = []; s.armor = 0; mode = 'debrief'; warmFloors(s.cp.order ? s.cp.order : ['lair']);
}

function continueFromDebrief() {
  const s = state, cp = s.cp;
  mode = 'play'; s.inv = 1.5; s.tier = cp.tier; s.wind = false; s.cause = null;
  s.nextOrder = cp.tier + 1 < TIERS.length ? pickOrder(cp.tier + 1) : null; warmFloors(s.nextOrder || ['lair']);   // decide the next tier now so its floors can be built in the background
  if (cp.tier >= TIERS.length) { enterLair(false); return; }
  s.order = cp.order.slice(); s.bi = 0; s.segEnd = s.dist + SEG_LEN[cp.tier];
  clearField(); setBiome(BIOMES[s.order[0]]); if (cp.tier > 0) biomeHeal();
}

// ====================== falling, retrying, ranking ======================
function penalty() { return Math.min(PENALTY_CAP, PENALTY_PER_RETRY * falls()); }
function falls() { return (state.falls || 0) + state.bossRetries; }
function finalScore() { return Math.round(state.lockedScore * (1 - penalty())); }
function rankFor(norm) { for (const [l, t] of RANKS) if (norm >= t) return l; return 'D'; }   // norm = score with half the build multiplier

function die() {
  const s = state;
  s.deaths++;
  if (s.chal) { s.over = true; s.deathKind = 'chal'; s.bursts.push({ x: s.px, y: s.py, t: 0, big: true }); return; }      // a challenge has no checkpoints: it simply starts again
  if (s.lair) { s.bossRetries++; s.over = true; s.deathKind = 'boss'; }
  else if (!s.wind) {                                  // second wind: one free respawn in place per tier attempt
    s.wind = true; s.armor = 0; s.hp = s.cp.restartHp; s.inv = SECOND_WIND_IMMUNITY; s.obstacles = []; s.haz = []; s.hurt = 0.5;
    showBanner('Second wind', 'Back up with ' + (s.hp / 2) + ' hearts');
    return;
  } else { s.over = true; s.deathKind = 'cp'; s.falls = (s.falls || 0) + 1; }
  s.bursts.push({ x: s.px, y: s.py, t: 0, big: true });
}

function respawn() {                                   // from the death screen: back to the checkpoint briefing, not straight into the run
  if (state.chal) { chalRespawn(); return; }
  const s = state, cp = s.cp;
  s.over = false; s.inv = 2; s.px = W / 2; s.vx = 0; s.trail = []; s.floats = [];
  if (s.lair) {                                        // the lair briefing again before the retry
    s.retryLair = true; s.cp = { tier: TIERS.length, entryHp: s.maxHp, restartHp: s.maxHp };
    mode = 'debrief'; dCp = s.cp; dPage = 0; return;
  }
  s.dist = cp.dist; s.distScore = cp.distScore; s.coinScore = cp.coinScore; s.normScore = cp.normScore || 0; s.hp = cp.restartHp; s.armor = 0;
  s.tier = cp.tier; s.order = cp.order.slice(); s.bi = 0; s.segEnd = s.dist + SEG_LEN[cp.tier]; s.wind = false;
  clearField(); warmFloors(cp.order);
  const at = s.cause && s.cause.hz ? briefPages(cp).findIndex(q => q.name === s.cause.hz && q.id === s.cause.biome) : -1;   // if a hazard got you, open its briefing
  cp.fell = true;
  mode = 'debrief'; dCp = cp; dPage = at >= 0 ? at + 1 : 0;
}

function flyShip(s, dt, st, fx, slick) {
  const px = s.px, py = s.py;
  if (mouseX !== null) {
    let dx = mouseX - px, dy = clamp(mouseY, LAIR_TOP, H - 40) - py;
    const k = Math.min(1, dt * 7 * st * (1 - .8 * slick)); dx *= k; dy *= k;
    const d = Math.hypot(dx, dy), cap = 380 * st * dt; if (d > cap) { dx *= cap / d; dy *= cap / d; }
    s.px += dx; s.py += dy; s.vx = dx / dt; s.vy = dy / dt;
  } else {
    const ix = ((keys.ArrowRight || keys.d) ? 1 : 0) - ((keys.ArrowLeft || keys.a) ? 1 : 0), iy = ((keys.ArrowDown || keys.s) ? 1 : 0) - ((keys.ArrowUp || keys.w) ? 1 : 0);
    const n = Math.hypot(ix, iy) || 1, rate = (ix || iy ? 1400 : 1000) * st * dt;
    let ax = ix / n * 330 * st - s.vx, ay = iy / n * 330 * st - (s.vy || 0); const d = Math.hypot(ax, ay); if (d > rate) { ax *= rate / d; ay *= rate / d; }
    s.vx += ax; s.vy = (s.vy || 0) + ay; s.px += s.vx * dt; s.py += s.vy * dt;
  }
  s.px = clamp(s.px, s.r, W - s.r); if (s.px === s.r || s.px === W - s.r) s.vx = 0;
  s.py = clamp(s.py, LAIR_TOP, H - 40); if (s.py === LAIR_TOP || s.py === H - 40) s.vy = 0;
}

