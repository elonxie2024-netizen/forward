// ================= THE MINESHAFT: biomes and hazards =================
// DESIGN NOTE
// A long weekly gauntlet, one descent in four zones. The zones are ordinary BIOMES entries that no TIERS pool lists, so normal runs never
// meet them; a master level strings them together in order (the framework supplies the difficulty ramp, 0.6 up to about 5.6).
//   mine1  Timber Gallery    warm lantern light, rails and props.     cavein, minecart, fuse
//   mine2  Flooded Drift     black water, planks, rotten air.         current, gas
//   mine3  Crystal Vein      glittering dark, beams of light.         prism, blackout, drill
//   mine4  The Deep Seam     basalt and magma, the heat of the earth. magmaflow, eruption, cavein
// Hazard rules kept here: every hazard shows what it will do before it can hurt (a shadow, a flashing lamp, a lit fuse, a ring, a crack),
// damage is 1 or 2 half-hearts (never more) and drops to 1 when the hazard is harder to read, and every parameter grows with `dif`.
// Hazard objects are plain data (numbers, strings, booleans, arrays, plain objects) so a level can be recorded and replayed:
// everything random is rolled in spawn() from a seed and stored; sprites live in module-level caches, never on the hazard.
// Art: the floors, block skins, edge props and ground scenery are registered from js/13-mineshaft-art.js into the existing tables.
// Nothing here uses blur filters, shadow blur, additive blending or full-screen flashes while playing; sprites are painted once.

BIOMES.mine1 = { name: 'Timber Gallery', skill: 'Rails, rockfalls and lit fuses', sky: [[28,35,12],[26,38,18]], blk: [28,40,33], skin: 'wood', amb: { kind: 'dot', color: '#ffcf8a' },
  mix: { piece: .4, slab: .2, pillar: .25, alt: .15 }, gap: 1, haz: ['cavein', 'minecart', 'fuse'] };
BIOMES.mine2 = { name: 'Flooded Drift', skill: 'Currents, gas and slippery going', sky: [[190,40,10],[185,45,16]], blk: [190,30,30], skin: 'rock', amb: { kind: 'bubble', color: '#8fe8e0' },
  mix: { piece: .35, slab: .25, pillar: .2, pair: .2 }, gap: .95, speed: .96, steer: .92, heal: 1.4, haz: ['current', 'gas'] };
BIOMES.mine3 = { name: 'Crystal Vein', skill: 'Light, dark and burrowing things', sky: [[250,40,10],[255,38,15]], blk: [255,30,36], skin: 'rock', amb: { kind: 'dot', color: '#a6f4ff' },
  mix: { pair: .3, piece: .3, cluster: .2, pillar: .2 }, gap: .88, speed: 1.05, heal: 1.4, haz: ['prism', 'blackout', 'drill'] };
BIOMES.mine4 = { name: 'The Deep Seam', skill: 'Magma, bombs and falling basalt', sky: [[8,60,8],[12,65,14]], blk: [10,30,28], skin: 'rock', amb: { kind: 'ember', color: '#ff9a4a' },
  mix: { cluster: .3, pair: .25, alt: .2, piece: .15, pillar: .1 }, gap: .78, speed: 1.1, sweep: .12, heal: 1.4, haz: ['magmaflow', 'eruption', 'cavein'] };
for (const k of ['mine1', 'mine2', 'mine3', 'mine4']) BIOMES[k].id = k;
const MINE_ZONES = ['mine1', 'mine2', 'mine3', 'mine4'];

// ---------- shared helpers (all named mn*) ----------
const MNPAL = {
  mine1: { rock: [[54,42,32], [156,128,98]], hot: '255,176,70' },
  mine2: { rock: [[22,46,50], [108,148,136]], hot: '110,230,215' },
  mine3: { rock: [[32,28,78], [136,126,196]], hot: '170,150,255' },
  mine4: { rock: [[28,14,12], [126,80,58]], hot: '255,110,40' },
};
const MNC = {};                                                     // sprite cache: canvases live here, never on a hazard
function mnSprite(key, w, h, fn) { let c = MNC[key]; if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); MNC[key] = c; } return c; }
const mnRgb = c => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
const mnZone = s => MNPAL[s.biome && s.biome.id] || MNPAL.mine1;
const mnSeed = () => (Math.random() * 1e9) | 0;
const mnR2 = v => Math.round(v * 100) / 100;
const mnLead = (s, sec) => s.py - Math.max(240, s.speed) * sec;      // where an anchor must be so that what happens `sec` seconds later happens as the ship arrives
function mnGlow(x, y, r, rgb, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; circ(x, y, r); ctx.fill(); }
function mnShade(x, y, r, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.72, `rgba(0,0,0,${a * .7})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; circ(x, y, r); ctx.fill(); }
function mnRing(x, y, r, rgb, a, t, dash) {                          // a warning ring that reads on any floor: dark underline, bright dashes
  ctx.lineWidth = 5; ctx.strokeStyle = `rgba(0,0,0,${.4 * a})`; circ(x, y, r); ctx.stroke();
  ctx.setLineDash(dash || [10, 7]); ctx.lineDashOffset = -t * 40; ctx.lineWidth = 2.4; ctx.strokeStyle = `rgba(${rgb},${a})`; circ(x, y, r); ctx.stroke(); ctx.setLineDash([]);
}
function mnSegDist(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, u = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1); return Math.hypot(px - (x1 + dx * u), py - (y1 + dy * u)); }
function mnLamp(x, y, rgb, a, r) { mnGlow(x, y, r || 34, rgb, .55 * a); ctx.fillStyle = '#17120e'; circ(x, y, 6.5); ctx.fill(); ctx.fillStyle = `rgba(${rgb},${.55 + .45 * a})`; circ(x, y, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; circ(x - 1, y - 1, 1.4); ctx.fill(); }

// ---------- sprites, painted once ----------
function mnRockSprite(id) {
  return mnSprite('rock' + id, 132, 132, g => {
    const P = (MNPAL[id] || MNPAL.mine1).rock, rn = mk(hashStr(id) + 5), N = 9, pts = [], inn = [];
    for (let i = 0; i < N; i++) { const a = i / N * TAU + (rn() - .5) * .3, r = 46 + rn() * 14; pts.push([66 + Math.cos(a) * r, 66 + Math.sin(a) * r]); inn.push([66 + Math.cos(a + .25) * r * (.45 + rn() * .2), 66 + Math.sin(a + .25) * r * (.45 + rn() * .2)]); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + 5, p[1] + 7) : g.moveTo(p[0] + 5, p[1] + 7)); g.closePath(); g.fill();
    const shade = (a, b, c, amp) => { const cx = (a[0] + b[0] + c[0]) / 3 - 66, cy = (a[1] + b[1] + c[1]) / 3 - 66, l = clamp(.5 + .5 * Math.cos(Math.atan2(cy, cx) - LIGHT) * amp + (rn() - .5) * .22, 0, 1); g.fillStyle = mnRgb(mixc(P[0], P[1], l)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1; g.stroke(); };
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; shade(pts[i], pts[j], inn[i], .85); shade(pts[j], inn[j], inn[i], .85); }
    for (let i = 1; i < N - 1; i++) shade(inn[0], inn[i], inn[i + 1], .55);
    g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(pts[6][0], pts[6][1]); g.lineTo(pts[7][0], pts[7][1]); g.lineTo(pts[8][0], pts[8][1]); g.stroke();
  });
}
function mnCartSprite() {
  return mnSprite('cart', 56, 84, g => {
    const cx = 28, cy = 42, rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    g.fillStyle = 'rgba(0,0,0,.4)'; rr(cx - 19 + 4, cy - 31 + 7, 38, 62, 7); g.fill();
    g.fillStyle = '#14100c'; for (const sx of [-24, 18]) for (const sy of [-24, 12]) { rr(cx + sx, cy + sy, 6, 13, 2); g.fill(); }
    const gr2 = g.createLinearGradient(cx - 19, 0, cx + 19, 0); gr2.addColorStop(0, '#a56a3a'); gr2.addColorStop(.5, '#7d4c28'); gr2.addColorStop(1, '#4d2c16');
    g.fillStyle = gr2; rr(cx - 19, cy - 31, 38, 62, 7); g.fill(); g.strokeStyle = '#1e120a'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#17110c'; rr(cx - 13.5, cy - 25, 27, 50, 4); g.fill();
    const rn = mk(31); for (let i = 0; i < 26; i++) { g.fillStyle = i % 5 === 0 ? '#e8c04a' : i % 3 ? '#5b5047' : '#3b332d'; g.beginPath(); g.arc(cx - 11 + rn() * 22, cy - 22 + rn() * 44, 1.4 + rn() * 3.2, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,230,190,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 16, cy - 27); g.lineTo(cx + 15, cy - 27); g.stroke();
    g.fillStyle = '#2b2b30'; for (const sy of [-27, 24]) { g.beginPath(); g.arc(cx - 15, cy + sy, 1.8, 0, TAU); g.arc(cx + 15, cy + sy, 1.8, 0, TAU); g.fill(); }
    g.fillStyle = '#26262b'; rr(cx - 3, cy + 31, 6, 9, 2); g.fill();
  });
}
function mnKegSprite(wet) {
  return mnSprite('keg' + (wet ? 'w' : ''), 48, 48, g => {
    const c = 24, wood = wet ? ['#6b7d6a', '#3c4a40'] : ['#b5763e', '#6a4020'];
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c + 3, c + 5, 19, 17, 0, 0, TAU); g.fill();
    const gg = g.createRadialGradient(c - 6, c - 7, 2, c, c, 19); gg.addColorStop(0, wood[0]); gg.addColorStop(1, wood[1]);
    g.fillStyle = gg; g.beginPath(); g.arc(c, c, 18, 0, TAU); g.fill(); g.strokeStyle = '#1c1008'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(30,16,6,.55)'; g.lineWidth = 1; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(c + i * 6, c - 15); g.lineTo(c + i * 6, c + 15); g.stroke(); }
    g.strokeStyle = '#2a2d33'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, 14, 0, TAU); g.stroke(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(c, c, 14, 3.6, 5.5); g.stroke();
    if (!wet) { g.fillStyle = '#c82020'; g.fillRect(c - 9, c - 3, 18, 6); g.fillStyle = '#fff'; g.fillRect(c - 7, c - 1, 14, 2); g.fillStyle = '#16100a'; g.fillRect(c - 1.5, c - 15, 3, 6); }
    else { g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(c - 6, c - 7, 7, 3, -.5, 0, TAU); g.fill(); }
  });
}
function mnCrystalSprite() {
  return mnSprite('node', 150, 150, g => {
    const c = 75, rn = mk(909), cols = [['#e8ffff', '#5ff0ff', '#1b86c8'], ['#fff0fb', '#ff7ae8', '#a02a9a'], ['#f4fff0', '#9dff9d', '#2a9a52']];
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c + 5, c + 9, 40, 34, 0, 0, TAU); g.fill();
    const shard = (a, len, wd, col) => {
      const ax = Math.cos(a), ay = Math.sin(a), px = -ay, py = ax, bx = c + ax * 6, by = c + ay * 6, tx = c + ax * len, ty = c + ay * len;
      const gg = g.createLinearGradient(bx, by, tx, ty); gg.addColorStop(0, col[2]); gg.addColorStop(.55, col[1]); gg.addColorStop(1, col[0]);
      g.fillStyle = gg; g.beginPath(); g.moveTo(bx + px * wd, by + py * wd); g.lineTo(c + ax * len * .8 + px * wd * .6, c + ay * len * .8 + py * wd * .6); g.lineTo(tx, ty); g.lineTo(c + ax * len * .8 - px * wd * .6, c + ay * len * .8 - py * wd * .6); g.lineTo(bx - px * wd, by - py * wd); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(10,0,30,.7)'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + px * wd * .4, by + py * wd * .4); g.lineTo(tx, ty); g.stroke();
    };
    for (let i = 0; i < 9; i++) shard(i / 9 * TAU + rn() * .3, 42 + rn() * 22, 8 + rn() * 5, cols[i % 3]);
    for (let i = 0; i < 4; i++) shard(i / 4 * TAU + .4, 22 + rn() * 8, 7, cols[(i + 1) % 3]);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(c, c, 6, 0, TAU); g.fill();
  });
}
function mnBombSprite() {
  return mnSprite('bomb', 40, 40, g => {
    const gg = g.createRadialGradient(20, 20, 1, 20, 20, 19); gg.addColorStop(0, '#fff3b0'); gg.addColorStop(.3, '#ffb030'); gg.addColorStop(.7, '#e03a10'); gg.addColorStop(1, 'rgba(120,10,0,0)');
    g.fillStyle = gg; g.beginPath(); g.arc(20, 20, 19, 0, TAU); g.fill();
    g.fillStyle = '#2a0c06'; g.beginPath(); g.arc(20, 20, 8, 0, TAU); g.fill(); g.fillStyle = '#ff7a20'; g.beginPath(); g.arc(18, 18, 4, 0, TAU); g.fill();
  });
}
function mnCloudSprite(red) {
  return mnSprite('cloud' + (red ? 'r' : ''), 200, 200, g => {
    const rn = mk(red ? 77 : 78), rgb = red ? '255,90,40' : '200,214,80';
    for (let i = 0; i < 9; i++) { const a = rn() * TAU, d = rn() * 46, x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d, r = 36 + rn() * 26; const gg = g.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, `rgba(${rgb},.32)`); gg.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  });
}

// ================= mine1: CAVE-IN =================
HZ.cavein = {
  label: 'Cave-in', tip: 'A shadow grows on the floor, then a rock crashes down on it. Leave the dashed circles before the shadow is full.',
  w: 1.2, max: 2, minDif: 0, gap: .85,
  spawn(s, dif) {
    const rn = mk(mnSeed()), n = Math.min(9, 3 + Math.floor(dif * 1.1)), R = 34 + 2.4 * dif, rocks = [];
    for (let tries = 0; rocks.length < n && tries < 160; tries++) {
      const x = 44 + rn() * (W - 88), y = (rn() - .5) * 340;
      if (rocks.every(r => Math.hypot(r.x - x, r.y - y) > R * 2 + 26)) rocks.push({ x: Math.round(x), y: Math.round(y), r: Math.round(R * (.85 + rn() * .3)), d: 0, hit: false, ut: 0, rot: mnR2(rn() * TAU) });
    }
    for (const r of rocks) r.d = mnR2(.85 * (1 - (r.y + 170) / 340) + rn() * .25);   // the rocks nearest the ship fall first and the collapse rolls away from it
    addHaz('cavein', { x: W / 2, y: -240, tel: mnR2(Math.max(.75, 1.25 - .09 * dif)), rocks, st: 0, t0: 0, dmg: dif > 3.4 ? 1 : 2, margin: 280 });
  },
  update(h, s) {
    if (h.st === 0) { if (h.y >= mnLead(s, h.tel + .45)) { h.st = 1; h.t0 = h.age; } return; }
    for (const k of h.rocks) if (!k.hit && h.age - h.t0 - k.d >= h.tel) { k.hit = true; k.ut = h.age; if (hitCircle(k.x, h.y + k.y, k.r * .94)) damagePlayer(h.dmg, k.x, h.y + k.y); }
  },
  drawUnder(h, t) {
    if (h.st === 0) return;
    for (const k of h.rocks) {
      const u = h.age - h.t0 - k.d, y = h.y + k.y; if (u < 0 || y < -100 || y > H + 100) continue;
      if (!k.hit) { const f = clamp(u / h.tel, 0, 1); mnShade(k.x, y, k.r * (.4 + .65 * ss(0, 1, f)), .16 + .5 * f); mnRing(k.x, y, k.r, '255,226,150', .45 + .5 * f, t); }
      else { const a = 1 - ss(.4, 2.6, h.age - k.ut); if (a <= 0) continue; mnShade(k.x, y, k.r * 1.05, .6 * a); ctx.strokeStyle = `rgba(0,0,0,${.6 * a})`; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const an = k.rot + i * 1.05; ctx.beginPath(); ctx.moveTo(k.x + Math.cos(an) * k.r * .3, y + Math.sin(an) * k.r * .3); ctx.lineTo(k.x + Math.cos(an) * k.r * 1.05, y + Math.sin(an + .2) * k.r * 1.05); ctx.stroke(); } }
    }
  },
  drawOver(h, t, s) {
    if (h.st === 0) return;
    const sp = mnRockSprite(s.biome.id);
    for (const k of h.rocks) {
      const u = h.age - h.t0 - k.d, y = h.y + k.y; if (u < 0 || y < -200 || y > H + 100) continue;
      if (!k.hit) { const f = clamp(u / h.tel, 0, 1), alt = 520 * Math.pow(1 - f, 2.1), sc = k.r * 2.25 / 132 * (1 + alt * .0024);
        ctx.save(); ctx.globalAlpha = clamp(f * 4, 0, 1); ctx.translate(k.x, y - alt); ctx.rotate(k.rot + (1 - f) * .6); ctx.scale(sc, sc); ctx.drawImage(sp, -66, -66); ctx.restore(); }
      else { const v = h.age - k.ut; if (v > .6) continue; ctx.save(); ctx.globalAlpha = 1 - v / .6; ctx.translate(k.x, y); ctx.rotate(k.rot); const sc = k.r * 2.25 / 132; ctx.scale(sc, sc * (1 - .1 * Math.min(1, v * 8))); ctx.drawImage(sp, -66, -66); ctx.restore();
        ctx.fillStyle = `rgba(190,170,140,${.4 * (1 - v / .6)})`; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + k.rot, dd = k.r * (.7 + v * 1.6); circ(k.x + Math.cos(an) * dd, y + Math.sin(an) * dd, 6 + 12 * v); ctx.fill(); } }
    }
  },
};

// ================= mine1: RUNAWAY CARTS =================
HZ.minecart = {
  label: 'Runaway carts', tip: 'The lamp at the top of a rail flashes red, then an ore cart thunders down that rail. Stay off the rail that is flashing.',
  w: 1.1, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const rn = mk(mnSeed()), nl = dif < 1.7 ? 1 : dif < 3.6 ? 2 : 3, xs = [], L = 800;
    for (let t = 0; xs.length < nl && t < 80; t++) { const x = 60 + rn() * (W - 120); if (xs.every(q => Math.abs(q - x) > 130)) xs.push(Math.round(x)); }
    const lanes = xs.map((x, i) => ({ x, d: mnR2(i * (.35 + rn() * .3)), g: -1 }));
    addHaz('minecart', { x: 0, y: -L - 30, L, lanes, v: Math.round(210 + 30 * dif), tel: mnR2(Math.max(.8, 1.2 - .07 * dif)), st: 0, t0: 0, dmg: nl >= 3 ? 1 : 2, margin: 80 });
  },
  update(h, s) {
    if (h.st === 0) { if (h.y >= 30) { h.st = 1; h.t0 = h.age; } return; }
    for (const k of h.lanes) {
      const u = h.age - h.t0 - h.tel - k.d; k.g = u < 0 ? -1 : h.v * u;
      if (k.g >= 0 && k.g < h.L + 60 && hitRect(k.x - 19, h.y + k.g - 30, 38, 60)) damagePlayer(h.dmg, k.x, h.y + k.g);
    }
  },
  drawUnder(h, t) {
    const y0 = Math.max(h.y, -30), y1 = Math.min(h.y + h.L, H + 30); if (y1 <= y0) return;
    for (const k of h.lanes) {
      const armed = h.st === 1 && k.g < 0, pul = .5 + .5 * Math.sin(t * 16);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(k.x - 22, y0, 44, y1 - y0);
      ctx.fillStyle = '#4a3220'; for (let y = Math.ceil((y0 - h.y) / 24) * 24 + h.y; y < y1; y += 24) { ctx.fillRect(k.x - 22, y, 44, 6); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(k.x - 22, y + 6, 44, 2); ctx.fillStyle = '#4a3220'; }
      for (const dx of [-11, 11]) { ctx.fillStyle = '#1b1c20'; ctx.fillRect(k.x + dx - 2.5, y0, 5, y1 - y0); ctx.fillStyle = '#8c939e'; ctx.fillRect(k.x + dx - 1.2, y0, 2.4, y1 - y0); }
      if (armed) { ctx.fillStyle = `rgba(255,50,40,${.12 + .14 * pul})`; ctx.fillRect(k.x - 24, y0, 48, y1 - y0);
        ctx.fillStyle = `rgba(255,90,60,${.5 + .4 * pul})`; for (let y = y0 - ((t * 140) % 80); y < y1; y += 80) { if (y < y0) continue; ctx.beginPath(); ctx.moveTo(k.x - 9, y); ctx.lineTo(k.x + 9, y); ctx.lineTo(k.x, y + 14); ctx.closePath(); ctx.fill(); } }
    }
  },
  drawOver(h, t) {
    const sp = mnCartSprite();
    for (const k of h.lanes) {
      const ly = h.y;
      if (ly > -40 && ly < H + 40) { const armed = h.st === 1 && k.g < 0, rolling = k.g >= 0; mnLamp(k.x, ly, rolling ? '255,60,50' : armed ? (Math.sin(t * 18) > 0 ? '255,60,50' : '120,30,26') : '255,190,90', rolling ? 1 : armed ? 1 : .45, 38); }
      if (k.g >= 0 && k.g < h.L + 50) {
        const cy = h.y + k.g; if (cy < -60 || cy > H + 60) continue;
        ctx.drawImage(sp, k.x - 28, cy - 42 + (Math.sin(t * 50 + k.x) * .8));
        ctx.strokeStyle = 'rgba(255,214,120,.8)'; ctx.lineWidth = 1.6; for (let i = 0; i < 4; i++) { const sx = k.x + (i % 2 ? 12 : -12), sy = cy - 34 - ((t * 9 + i * .31) % 1) * 22; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (i % 2 ? 4 : -4), sy - 6); ctx.stroke(); }
      }
    }
  },
};

// ================= mine1: POWDER FUSE =================
const mnFuseT = (h, row, x) => (row.dir > 0 ? x + 20 : W + 20 - x) / h.vs + h.delay;   // seconds after a row is lit until the keg at x goes off
HZ.fuse = {
  label: 'Powder fuse', tip: 'A spark runs along the black powder line. A keg flashes just before it blows; its dashed ring is the blast.',
  w: 1.1, max: 1, minDif: .4, gap: 1.1,
  spawn(s, dif) {
    const rn = mk(mnSeed()), nr = dif < 1.8 ? 1 : dif < 3.6 ? 2 : 3, R = Math.round(Math.min(92, 58 + 6 * dif)), rows = [];
    let dir = rn() < .5 ? 1 : -1;
    for (let k = 0; k < nr; k++) {
      const nk = Math.min(4, 2 + Math.floor((dif + k * .6) * .5)), xs = [];
      for (let t = 0; xs.length < nk && t < 80; t++) { const x = 46 + rn() * (W - 92); if (xs.every(q => Math.abs(q - x) > R * 1.45)) xs.push(Math.round(x)); }
      rows.push({ y: -k * 250, dir, xs: xs.sort((a, b) => a - b), st: 0, t0: 0, boom: xs.map(() => -1) }); dir = -dir;
    }
    addHaz('fuse', { x: 0, y: -60, rows, vs: Math.round(300 + 26 * dif), R, delay: mnR2(Math.max(.5, .75 - .04 * dif)), dmg: dif > 3.2 ? 1 : 2, margin: R + 90 });
  },
  update(h, s) {
    for (const row of h.rows) {
      const ry = h.y + row.y;
      if (row.st === 0) { if (ry >= mnLead(s, h.delay + .75)) { row.st = 1; row.t0 = h.age; } continue; }
      const u = h.age - row.t0;
      row.xs.forEach((x, i) => {
        const bt = mnFuseT(h, row, x);
        if (row.boom[i] < 0 && u >= bt) row.boom[i] = h.age;
        if (row.boom[i] >= 0) { const q = h.age - row.boom[i]; if (q < .32 && hitCircle(x, ry, h.R * ss(0, .14, q))) damagePlayer(h.dmg, x, ry); }
      });
    }
  },
  drawUnder(h, t) {
    for (const row of h.rows) {
      const ry = h.y + row.y; if (ry < -120 || ry > H + 120) continue;
      const u = row.st ? h.age - row.t0 : -1, sx = u < 0 ? (row.dir > 0 ? -20 : W + 20) : row.dir > 0 ? -20 + h.vs * u : W + 20 - h.vs * u;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, ry - 2, W, 5);
      ctx.fillStyle = '#6b6258'; for (let x = 0; x < W; x += 7) ctx.fillRect(x, ry - 1, 3, 2);      // the powder trail
      if (u >= 0) { ctx.fillStyle = '#1a1512'; if (row.dir > 0) ctx.fillRect(0, ry - 2, clamp(sx, 0, W), 4); else ctx.fillRect(clamp(sx, 0, W), ry - 2, W - clamp(sx, 0, W), 4); }
      row.xs.forEach((x, i) => {
        const bt = u >= 0 ? mnFuseT(h, row, x) - u : 9, q = row.boom[i] >= 0 ? h.age - row.boom[i] : -1;
        if (q >= 0) {
          const a = 1 - ss(.25, .9, q); if (a > 0) { mnShade(x, ry, h.R * .8, .5 * a); }
          const rr = h.R * ss(0, .14, q), f = 1 - ss(.1, .34, q); if (f > 0) { ctx.fillStyle = `rgba(255,150,40,${.55 * f})`; circ(x, ry, rr); ctx.fill(); ctx.fillStyle = `rgba(255,236,170,${.7 * f})`; circ(x, ry, rr * .6); ctx.fill(); }
        } else {
          const near = bt < h.delay + .1 ? 1 : 0; mnRing(x, ry, h.R, near ? '255,90,60' : '255,236,190', near ? .55 + .4 * Math.sin(t * 22) : .32, t);
        }
      });
    }
  },
  drawOver(h, t) {
    const sp = mnKegSprite(false);
    for (const row of h.rows) {
      const ry = h.y + row.y; if (ry < -60 || ry > H + 60) continue;
      const u = row.st ? h.age - row.t0 : -1;
      row.xs.forEach((x, i) => {
        if (row.boom[i] >= 0 && h.age - row.boom[i] > .08) return;
        const bt = u >= 0 ? mnFuseT(h, row, x) - u : 9, hot = bt < h.delay + .1 && bt > 0;
        ctx.drawImage(sp, x - 24, ry - 24); if (hot) { ctx.fillStyle = `rgba(255,255,255,${.5 * (.5 + .5 * Math.sin(t * 30))})`; circ(x, ry, 17); ctx.fill(); ctx.fillStyle = `rgba(255,${160 + 80 * Math.sin(t * 40) | 0},60,.9)`; circ(x, ry - 15, 3.4 + Math.sin(t * 40)); ctx.fill(); }
      });
      if (u >= 0) { const sx = row.dir > 0 ? -20 + h.vs * u : W + 20 - h.vs * u; if (sx > -10 && sx < W + 10) { mnGlow(sx, ry, 22, '255,190,70', .8); ctx.fillStyle = '#fff6c8'; circ(sx, ry, 3.4); ctx.fill(); ctx.strokeStyle = 'rgba(255,220,120,.8)'; ctx.lineWidth = 1.4; for (let i = 0; i < 5; i++) { const an = t * 20 + i * 1.3; ctx.beginPath(); ctx.moveTo(sx, ry); ctx.lineTo(sx + Math.cos(an) * 9, ry + Math.sin(an) * 9); ctx.stroke(); } } }
    }
  },
};

// ================= mine2: FLASH FLOOD =================
HZ.current = {
  label: 'Flash flood', tip: 'Water floods across the passage and drags you along. Floating barrels drift in it: slip between them, or cross before it fills.',
  w: 1.15, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const rn = mk(mnSeed()), nb = dif < 2.4 ? 2 : 3, BH = 118, d0 = rn() < .5 ? 1 : -1, bands = [];
    for (let i = 0; i < nb; i++) {
      const n = Math.min(4, 2 + Math.floor(dif * .45)), bars = [];
      for (let k = 0; k < n; k++) bars.push({ x: Math.round((k + rn() * .8) / n * W), dy: Math.round((rn() - .5) * 46), r: Math.round(14 + rn() * 4), ph: mnR2(rn() * 6) });
      bands.push({ dir: d0 * (i % 2 ? -1 : 1), bars });
    }
    addHaz('current', { x: 0, y: -nb * BH - 20, nb, BH, push: Math.round(150 + 24 * dif), vb: Math.round(120 + 18 * dif), tel: mnR2(Math.max(.8, 1.1 - .05 * dif)), bands, st: 0, t0: 0, margin: 80 });
  },
  update(h, s, dt) {
    if (h.st === 0) { if (h.y + h.nb * h.BH >= 120) { h.st = 1; h.t0 = h.age; } return; }
    if (h.age - h.t0 < h.tel) return;
    h.bands.forEach((b, i) => {
      const y0 = h.y + i * h.BH;
      for (const q of b.bars) { q.x += b.dir * h.vb * dt; if (b.dir > 0 && q.x > W + 30) q.x = -30; else if (b.dir < 0 && q.x < -30) q.x = W + 30; }
      if (s.py > y0 - 4 && s.py < y0 + h.BH + 4) { s.fx.push += b.dir * h.push; s.fx.slick = Math.max(s.fx.slick, .45); }
      for (const q of b.bars) if (hitCircle(q.x, y0 + h.BH / 2 + q.dy, q.r)) damagePlayer(1, q.x, y0 + h.BH / 2);
    });
  },
  drawUnder(h, t) {
    if (h.st === 0) return;
    const f = ss(0, 1, (h.age - h.t0) / h.tel);
    h.bands.forEach((b, i) => {
      const y0 = h.y + i * h.BH; if (y0 > H + 10 || y0 + h.BH < -10) return;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + h.BH); g.addColorStop(0, `rgba(10,50,66,${.78 * f})`); g.addColorStop(.5, `rgba(18,86,104,${.82 * f})`); g.addColorStop(1, `rgba(10,50,66,${.78 * f})`);
      ctx.fillStyle = g; ctx.fillRect(0, y0, W, h.BH);
      ctx.strokeStyle = `rgba(210,250,250,${.6 * f})`; ctx.lineWidth = 3; for (const yy of [y0 + 1, y0 + h.BH - 1]) { ctx.beginPath(); for (let x = 0; x <= W; x += 16) { const yq = yy + Math.sin(x * .08 + t * 3) * 2; x ? ctx.lineTo(x, yq) : ctx.moveTo(x, yq); } ctx.stroke(); }
      ctx.strokeStyle = `rgba(200,244,246,${.28 * f})`; ctx.lineWidth = 2; const off = (h.age * h.vb * b.dir) % 60;
      for (let k = 0; k < 4; k++) for (let x = -60 + off; x < W + 60; x += 60) { const yy = y0 + 18 + k * 27 + (k % 2) * 8; ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 10, yy - 4, x + 20, yy); ctx.stroke(); }
      ctx.fillStyle = `rgba(255,255,255,${.5 * f})`; const cs = 110, co = (h.age * h.push * b.dir * .8) % cs;
      for (let x = -cs + co; x < W + cs; x += cs) { const cy = y0 + h.BH / 2; ctx.beginPath(); ctx.moveTo(x - 8 * b.dir, cy - 15); ctx.lineTo(x + 8 * b.dir, cy); ctx.lineTo(x - 8 * b.dir, cy + 15); ctx.lineTo(x - 2 * b.dir, cy); ctx.closePath(); ctx.fill(); }
      if (f < 1) { ctx.strokeStyle = `rgba(255,255,255,${.5 * (1 - f)})`; ctx.lineWidth = 2; ctx.setLineDash([12, 10]); ctx.strokeRect(1, y0 + 1, W - 2, h.BH - 2); ctx.setLineDash([]); }
    });
  },
  drawOver(h, t) {
    if (h.st === 0 || h.age - h.t0 < h.tel * .6) return;
    const sp = mnKegSprite(true);
    h.bands.forEach((b, i) => {
      const y0 = h.y + i * h.BH; if (y0 > H + 40 || y0 + h.BH < -40) return;
      for (const q of b.bars) { const cy = y0 + h.BH / 2 + q.dy + Math.sin(t * 2 + q.ph) * 2, sz = q.r * 2.9; ctx.save(); ctx.translate(q.x, cy); ctx.rotate(t * .5 * b.dir + q.ph); ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
    });
  },
};

// ================= mine2: FIREDAMP =================
HZ.gas = {
  label: 'Firedamp pockets', tip: 'Drifting gas fogs the view and makes the ship sluggish. A pocket flickers red, then bursts into flame: be out of it before it does.',
  w: 1.1, max: 2, minDif: 0, gap: 1,
  spawn(s, dif) {
    const rn = mk(mnSeed()), n = Math.min(3, 1 + Math.floor(dif / 2.2)), R = Math.min(96, 68 + 4.5 * dif), cl = [];
    for (let i = 0; i < n; i++) cl.push({ x: Math.round(70 + rn() * 340), y: Math.round(-i * 210 + (rn() - .5) * 60), R: Math.round(R * (.9 + rn() * .2)), vx: Math.round((rn() < .5 ? -1 : 1) * (18 + rn() * 22)), ig: mnR2(.2 + rn() * .5), ph: mnR2(rn() * 60), st: 0, t0: 0, burn: -1 });
    addHaz('gas', { x: 0, y: -150, cl, warn: mnR2(Math.max(.85, 1.1 - .05 * dif)), margin: 300 });
  },
  update(h, s, dt) {
    for (const c of h.cl) {
      const cy = h.y + c.y;
      if (c.burn < 0) {
        c.x += c.vx * dt; if (c.x < 60) c.vx = Math.abs(c.vx); else if (c.x > W - 60) c.vx = -Math.abs(c.vx);
        if (c.st === 0 && cy >= mnLead(s, c.ig + h.warn + .1)) { c.st = 1; c.t0 = h.age; }
        const d = Math.hypot(s.px - c.x, s.py - cy);
        if (d < c.R) { s.fx.grip = Math.min(s.fx.grip, .7); s.fx.blind = Math.max(s.fx.blind, .28); s.fx.tint = [170, 180, 70]; s.fx.push += Math.sign(c.vx) * 36; }
        if (c.st === 1 && h.age - c.t0 >= c.ig + h.warn) { c.burn = h.age; }
      } else if (h.age - c.burn < .5 && Math.hypot(s.px - c.x, s.py - cy) < c.R * .95 + s.r * .6) damagePlayer(1, c.x, cy);
    }
  },
  drawUnder(h, t) {
    const sp = mnCloudSprite(false), sr = mnCloudSprite(true);
    for (const c of h.cl) {
      const cy = h.y + c.y; if (cy < -140 || cy > H + 140) continue;
      const sz = c.R * 2.7;
      if (c.burn < 0) {
        const warn = c.st === 1 ? clamp((h.age - c.t0 - c.ig) / h.warn, 0, 1) : 0, rot = t * .15 + c.ph;
        ctx.save(); ctx.translate(c.x, cy); ctx.rotate(rot); ctx.globalAlpha = .9; ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz);
        if (warn > 0) { ctx.globalAlpha = warn * (.35 + .65 * Math.max(0, Math.sin(t * (10 + 14 * warn)))); ctx.drawImage(sr, -sz / 2, -sz / 2, sz, sz); }
        ctx.restore(); if (warn > 0) mnRing(c.x, cy, c.R, '255,110,70', .35 + .6 * warn, t);
      } else { const q = h.age - c.burn, a = 1 - ss(.5, 1.6, q); if (a > 0) mnGlow(c.x, cy, c.R * 1.1, '60,30,10', .35 * a); }
    }
  },
  drawOver(h, t) {
    for (const c of h.cl) {
      if (c.burn < 0) continue; const q = h.age - c.burn, cy = h.y + c.y; if (q > 1.1) continue;
      const a = q < .5 ? 1 : 1 - ss(.5, 1.1, q), r = c.R * (.6 + .45 * ss(0, .25, q));
      mnGlow(c.x, cy, r * 1.15, '255,120,30', .75 * a); mnGlow(c.x, cy, r * .75, '255,200,80', .85 * a); mnGlow(c.x, cy, r * .35, '255,250,200', .9 * a);
      ctx.fillStyle = `rgba(255,150,40,${.7 * a})`; for (let i = 0; i < 9; i++) { const an = i / 9 * TAU + c.ph, rr = r * (.6 + .4 * Math.sin(t * 12 + i * 2)); ctx.beginPath(); ctx.ellipse(c.x + Math.cos(an) * rr * .6, cy + Math.sin(an) * rr * .6, 7, 14 * a, an + 1.57, 0, TAU); ctx.fill(); }
    }
  },
};

// ================= mine3: PRISM (resonant crystal) =================
HZ.prism = {
  label: 'Resonant crystal', tip: 'A crystal hums and glows, then fires a star of beams that turns. Dashed lines show where the beams start; slip between them.',
  w: 1.2, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const rn = mk(mnSeed()), nn = dif < 2.6 ? 1 : 2, ns = 3 + (dif > 2.4 ? 1 : 0) + (dif > 4.4 ? 1 : 0), nodes = [];
    for (let i = 0; i < nn; i++) {
      let x = 100 + rn() * 280; if (i && Math.abs(x - nodes[0].x) < 190) x = nodes[0].x < 240 ? nodes[0].x + 200 : nodes[0].x - 200;
      nodes.push({ x: Math.round(x), y: -i * 250, a0: mnR2(rn() * TAU), dir: rn() < .5 ? -1 : 1, st: 0, t0: 0 });
    }
    addHaz('prism', { x: 0, y: -120, nodes, ns, w: mnR2(Math.min(1.35, .75 + .1 * dif)), len: Math.round(240 + 8 * dif), tel: mnR2(Math.max(.9, 1.4 - .09 * dif)), dur: 1.7, margin: 330 });
  },
  update(h, s) {
    for (const n of h.nodes) {
      const ny = h.y + n.y;
      if (n.st === 0) { if (ny >= mnLead(s, h.tel + .5)) { n.st = 1; n.t0 = h.age; } continue; }
      const u = h.age - n.t0 - h.tel; if (u < .15 || u > h.dur) continue;
      const a = n.a0 + n.dir * h.w * u;
      for (let i = 0; i < h.ns; i++) { const an = a + i * TAU / h.ns; if (mnSegDist(s.px, s.py, n.x, ny, n.x + Math.cos(an) * h.len, ny + Math.sin(an) * h.len) < 7 + s.r * .8) { damagePlayer(1, n.x, ny); break; } }
    }
  },
  drawUnder(h, t) {
    for (const n of h.nodes) {
      const ny = h.y + n.y; if (ny < -h.len - 40 || ny > H + h.len + 40 || n.st === 0) continue;
      const u = h.age - n.t0, f = clamp(u / h.tel, 0, 1);
      if (u < h.tel) {
        mnGlow(n.x, ny, 60 + 70 * f, '150,240,255', .18 + .25 * f);
        ctx.setLineDash([9, 8]); ctx.lineDashOffset = -t * 30; ctx.lineWidth = 2; ctx.strokeStyle = `rgba(190,250,255,${.25 + .55 * f})`;
        for (let i = 0; i < h.ns; i++) { const an = n.a0 + i * TAU / h.ns; ctx.beginPath(); ctx.moveTo(n.x, ny); ctx.lineTo(n.x + Math.cos(an) * h.len, ny + Math.sin(an) * h.len); ctx.stroke(); }
        ctx.setLineDash([]); ctx.fillStyle = `rgba(255,255,255,${.35 + .4 * f})`;
        for (let i = 0; i < h.ns; i++) { const an = n.a0 + i * TAU / h.ns + n.dir * .28, rr = h.len * .72; const bx = n.x + Math.cos(an) * rr, by = ny + Math.sin(an) * rr, tx = -Math.sin(an) * n.dir, ty = Math.cos(an) * n.dir; ctx.beginPath(); ctx.moveTo(bx + tx * 9, by + ty * 9); ctx.lineTo(bx - ty * 5 - tx * 4, by + tx * 5 - ty * 4); ctx.lineTo(bx + ty * 5 - tx * 4, by - tx * 5 - ty * 4); ctx.closePath(); ctx.fill(); }
        mnRing(n.x, ny, h.len, '190,250,255', .18 + .3 * f, t, [4, 12]);
      }
    }
  },
  drawOver(h, t) {
    const sp = mnCrystalSprite();
    for (const n of h.nodes) {
      const ny = h.y + n.y; if (ny < -h.len - 40 || ny > H + h.len + 40) continue;
      const u = h.age - n.t0 - h.tel, on = n.st === 1 && u >= .15 && u <= h.dur;
      if (on) {
        const a = n.a0 + n.dir * h.w * u, fade = Math.min(1, (u - .15) * 8, (h.dur - u) * 4);
        for (let i = 0; i < h.ns; i++) {
          const an = a + i * TAU / h.ns, ex = n.x + Math.cos(an) * h.len, ey = ny + Math.sin(an) * h.len;
          ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(80,210,255,${.3 * fade})`; ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(n.x, ny); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = `rgba(255,120,235,${.55 * fade})`; ctx.lineWidth = 12; ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${.95 * fade})`; ctx.lineWidth = 4.5; ctx.stroke(); ctx.lineCap = 'butt';
        }
      }
      const pulse = n.st === 1 && u < 0 ? 1 + .06 * Math.sin(t * (14 + 20 * clamp((h.age - n.t0) / h.tel, 0, 1))) : 1;
      ctx.save(); ctx.translate(n.x, ny); ctx.scale(pulse, pulse); ctx.drawImage(sp, -75, -75); ctx.restore();
      if (on) mnGlow(n.x, ny, 46, '200,250,255', .6);
    }
  },
};

// ================= mine3: LAMP FAILURE =================
HZ.blackout = {
  label: 'Lamp failure', tip: 'The lamps die and only a small light follows the ship. Fewer blocks come, but you see them late. Fly through a lantern to flare the light.',
  w: .9, max: 1, minDif: .3, gap: 1.05,
  spawn(s, dif) {
    const rn = mk(mnSeed()), Ld = Math.round(760 + 110 * dif), lan = [{ x: Math.round(80 + rn() * 320), y: -Math.round(Ld * .55), lit: false }];
    if (Ld > 1000) { lan[0].y = -Math.round(Ld * .38); lan.push({ x: Math.round(80 + rn() * 320), y: -Math.round(Ld * .78), lit: false }); }
    addHaz('blackout', { x: 0, y: -30, Ld, lan, R: Math.round(Math.max(150, 225 - 16 * dif)), k: 0, relit: 0, margin: Ld + 80 });
  },
  update(h, s, dt, dy) {
    const top = h.y - h.Ld, bot = h.y; h.k = clamp(Math.min(bot - s.py + 40, s.py - top + 40) / 200, 0, 1);
    if (h.k > 0 && !(typeof replaying === 'function' && replaying(s))) s.nextSpawn += dy * .4 * h.k;     // thinner blocks while the light is low
    for (const l of h.lan) if (!l.lit && Math.hypot(s.px - l.x, s.py - (h.y + l.y)) < 46) { l.lit = true; h.relit = 3.4; }
    if (h.relit > 0) h.relit -= dt;
  },
  drawUnder(h, t) {
    const top = h.y - h.Ld, bot = h.y; if (bot < -10 || top > H + 10) return;
    ctx.fillStyle = 'rgba(0,0,8,.2)'; ctx.fillRect(0, Math.max(top, 0), W, Math.min(bot, H) - Math.max(top, 0));
    ctx.setLineDash([16, 10]); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,190,90,${.55 + .25 * Math.sin(t * 6)})`;
    for (const y of [bot - 3, top + 3]) if (y > -10 && y < H + 10) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.setLineDash([]);
  },
  drawOver(h, t, s) {
    if (h.k > 0) {
      const R = h.R * (1 + .95 * clamp(h.relit / 1.2, 0, 1)) * (1 - .04 * Math.sin(t * 9)), cx = s.px, cy = s.py - 110, g = ctx.createRadialGradient(cx, cy, R * .3, cx, cy, R);
      g.addColorStop(0, 'rgba(2,3,14,0)'); g.addColorStop(.55, `rgba(2,3,14,${.32 * h.k})`); g.addColorStop(1, `rgba(2,3,14,${.95 * h.k})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    for (const l of h.lan) {
      const ly = h.y + l.y; if (ly < -60 || ly > H + 60) continue;
      mnGlow(l.x, ly, l.lit ? 70 : 52, '255,190,90', l.lit ? .5 : .7 + .15 * Math.sin(t * 5));
      ctx.fillStyle = '#2a1c10'; circ(l.x, ly, 8); ctx.fill(); ctx.fillStyle = l.lit ? '#fff3c0' : '#ffd070'; circ(l.x, ly, 5); ctx.fill();
      if (!l.lit) mnRing(l.x, ly, 46, '255,214,120', .45, t, [5, 6]);
    }
  },
};

// ================= mine3: BURROWER (rock drill) =================
HZ.drill = {
  label: 'Burrowing drill', tip: 'A mound of loose rock creeps toward you underground. When it stops and the ring cracks, the drill bursts out: step out of the ring.',
  w: 1.1, max: 2, minDif: 0, gap: 1,
  spawn(s, dif) {
    const rn = mk(mnSeed()), two = dif > 2.8, R = mnR2(50 + 3.5 * dif);
    for (let i = 0; i < (two ? 2 : 1); i++)
      addHaz('drill', { x: Math.round(60 + rn() * 360), y: -90 - i * 280, st: 0, vt: Math.round(95 + 14 * dif), tel: mnR2(Math.max(.62, .88 - .04 * dif)), R, dmg: dif > 2.8 ? 1 : 2, tr: [], t1: 0, t2: 0, rot: mnR2(rn() * TAU), margin: 200 });
  },
  update(h, s, dt, dy) {
    for (const p of h.tr) p.y += dy;
    if (h.st === 0) {
      h.x = clamp(h.x + clamp(s.px - h.x, -h.vt * dt, h.vt * dt), 40, W - 40);
      h.tr.push({ x: Math.round(h.x), y: h.y }); if (h.tr.length > 34) h.tr.shift();
      if (h.y >= mnLead(s, h.tel + .1)) { h.st = 1; h.t1 = h.age; }
    } else if (h.st === 1) { if (h.age - h.t1 >= h.tel) { h.st = 2; h.t2 = h.age; if (hitCircle(h.x, h.y, h.R)) damagePlayer(h.dmg, h.x, h.y); } }
    else if (h.age - h.t2 < 1.2 && hitCircle(h.x, h.y, 24)) damagePlayer(h.dmg, h.x, h.y);
  },
  drawUnder(h, t) {
    if (h.y < -300 || h.y > H + 160) return;
    if (h.st === 0 && h.tr.length > 1) { ctx.strokeStyle = 'rgba(20,12,6,.5)'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); h.tr.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineCap = 'butt'; }
    if (h.st === 1) {
      const f = clamp((h.age - h.t1) / h.tel, 0, 1); mnShade(h.x, h.y, h.R * (.6 + .5 * f), .2 + .35 * f); mnRing(h.x, h.y, h.R, '255,226,150', .45 + .5 * f, t);
      ctx.strokeStyle = `rgba(0,0,0,${.5 * f})`; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const an = h.rot + i * .785, r0 = h.R * .25 * (1 - f * .3), r1 = h.R * (.55 + .4 * f); ctx.beginPath(); ctx.moveTo(h.x + Math.cos(an) * r0, h.y + Math.sin(an) * r0); ctx.lineTo(h.x + Math.cos(an + .2) * r1 * .7, h.y + Math.sin(an + .2) * r1 * .7); ctx.lineTo(h.x + Math.cos(an) * r1, h.y + Math.sin(an) * r1); ctx.stroke(); }
    } else if (h.st === 2) { const a = 1 - ss(.9, 2.6, h.age - h.t2); if (a > 0) { mnShade(h.x, h.y, 34, .7 * a); } }
  },
  drawOver(h, t) {
    if (h.y < -120 || h.y > H + 120) return;
    if (h.st === 0 || h.st === 1) {
      const sh = h.st === 1 ? Math.sin(t * 70) * 2.2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(h.x + sh + 4, h.y + 7, 26, 18); ctx.fill();
      const g = ctx.createRadialGradient(h.x + sh - 6, h.y - 8, 3, h.x + sh, h.y, 28); g.addColorStop(0, '#9a8a78'); g.addColorStop(.7, '#5a4c40'); g.addColorStop(1, '#2a221c'); ctx.fillStyle = g; ell(h.x + sh, h.y, 26, 19); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 5; i++) { circ(h.x + sh + Math.cos(h.rot + i * 1.9) * 14, h.y + Math.sin(h.rot + i * 1.9) * 9, 3 + (i % 2) * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(190,170,140,.35)'; for (let i = 0; i < 3; i++) circ(h.x + Math.sin(t * 3 + i * 2) * 20, h.y + 18 + ((t * 30 + i * 9) % 18), 3 + i), ctx.fill();
    } else {
      const q = h.age - h.t2, up = ss(0, .18, q) * (1 - ss(.95, 1.25, q)), sc = up;
      if (sc <= 0) return;
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(sc, sc);
      ctx.fillStyle = '#18130f'; circ(0, 0, 30); ctx.fill();
      const g = ctx.createRadialGradient(-8, -8, 2, 0, 0, 26); g.addColorStop(0, '#f1f4f8'); g.addColorStop(.5, '#8f98a6'); g.addColorStop(1, '#3a4048'); ctx.fillStyle = g; circ(0, 0, 24); ctx.fill();
      ctx.strokeStyle = '#1c2026'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) { const an = t * 30 + i * 1.571; ctx.strokeStyle = i % 2 ? '#555d68' : '#d8dee6'; ctx.beginPath(); for (let r = 2; r <= 23; r += 2) { const a2 = an + r * .16; ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); } ctx.stroke(); }
      ctx.fillStyle = '#ffd24a'; circ(0, 0, 4); ctx.fill(); ctx.restore();
      ctx.fillStyle = 'rgba(150,130,110,.8)'; for (let i = 0; i < 7; i++) { const an = h.rot + i * .9, dd = 26 + 70 * ss(0, .5, q), a = 1 - ss(.3, 1.1, q); if (a > 0) { ctx.globalAlpha = a; ctx.save(); ctx.translate(h.x + Math.cos(an) * dd, h.y + Math.sin(an) * dd); ctx.rotate(an + t); ctx.fillRect(-4, -3, 8, 6); ctx.restore(); ctx.globalAlpha = 1; } }
    }
  },
};

// ================= mine4: MAGMA RIVER =================
const mnRiverY = (rv, x) => rv.a * Math.sin(x * rv.f + rv.ph);
HZ.magmaflow = {
  label: 'Magma river', tip: 'Cracks glow across the floor and then the rock melts into a river. Only the dark crusted fords are safe to cross.',
  w: 1.2, max: 1, minDif: 0, gap: .95,
  spawn(s, dif) {
    const rn = mk(mnSeed()), nr = dif < 2.6 ? 1 : dif < 4.4 ? 2 : 3, fw = Math.round(Math.max(96, 172 - 14 * dif)), rivers = [];
    let lastF = -999;
    for (let i = 0; i < nr; i++) {
      let fx = 90 + rn() * 300; for (let t = 0; t < 20 && Math.abs(fx - lastF) < 150; t++) fx = 90 + rn() * 300; lastF = fx;
      const rv = { o: -i * 235, a: Math.round(22 + 4 * dif), f: mnR2(.012 + rn() * .01), ph: mnR2(rn() * TAU), T: 60, fx: [Math.round(fx)], fw, st: 0, t0: 0 };
      if (dif > 4 && rn() < .5) { let f2 = 70 + rn() * 340; for (let t = 0; t < 20 && Math.abs(f2 - fx) < 190; t++) f2 = 70 + rn() * 340; rv.fx.push(Math.round(f2)); }
      rivers.push(rv);
    }
    addHaz('magmaflow', { x: 0, y: -60 - 40, rivers, tel: mnR2(Math.max(.8, 1.15 - .06 * dif)), dmg: dif > 3 ? 1 : 2, margin: 90 });
  },
  update(h, s) {
    for (const rv of h.rivers) {
      const ry = h.y + rv.o;
      if (rv.st === 0) { if (ry >= 20) { rv.st = 1; rv.t0 = h.age; } continue; }
      if (h.age - rv.t0 < h.tel) continue;
      if (rv.fx.some(f => Math.abs(s.px - f) < rv.fw / 2)) continue;
      if (Math.abs(s.py - (ry + mnRiverY(rv, s.px))) < rv.T / 2 + 2) damagePlayer(h.dmg, s.px, s.py);
    }
  },
  drawUnder(h, t) {
    for (const rv of h.rivers) {
      const ry = h.y + rv.o; if (rv.st === 0 || ry < -rv.a - 90 || ry > H + rv.a + 90) continue;
      const u = h.age - rv.t0, f = clamp(u / h.tel, 0, 1), hot = u >= h.tel, hw = rv.T / 2, N = 36;
      const edge = (off) => { ctx.beginPath(); for (let i = 0; i <= N; i++) { const x = i / N * W, y = ry + mnRiverY(rv, x) + off; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
      if (!hot) {
        ctx.strokeStyle = `rgba(0,0,0,${.4 * f})`; ctx.lineWidth = 6; edge(-hw); ctx.stroke(); edge(hw); ctx.stroke();
        ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 30; ctx.lineWidth = 2.6; ctx.strokeStyle = `rgba(255,${120 + 80 * Math.sin(t * 14) | 0},40,${.25 + .7 * f})`; edge(-hw); ctx.stroke(); edge(hw); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = `rgba(255,90,20,${.12 * f})`;
      } else {
        ctx.beginPath(); for (let i = 0; i <= N; i++) { const x = i / N * W, y = ry + mnRiverY(rv, x) - hw; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } for (let i = N; i >= 0; i--) { const x = i / N * W, y = ry + mnRiverY(rv, x) + hw; ctx.lineTo(x, y); } ctx.closePath();
        ctx.fillStyle = '#7a1a06'; ctx.fill(); ctx.strokeStyle = '#2a0c06'; ctx.lineWidth = 4; ctx.stroke();
        ctx.save(); ctx.clip();
        for (let i = 0; i < 6; i++) { ctx.strokeStyle = i % 2 ? 'rgba(255,200,80,.85)' : 'rgba(255,120,30,.9)'; ctx.lineWidth = 7 - i; ctx.beginPath(); for (let k = 0; k <= N; k++) { const x = k / N * W, y = ry + mnRiverY(rv, x) + Math.sin(x * .03 + t * 1.5 + i * 2) * (hw * .45) * (1 - i * .12); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        ctx.restore();
      }
      for (const fx of rv.fx) {                                  // the fords: a bridge of cooled crust
        const y0 = ry + mnRiverY(rv, fx) - hw - 8, sw = rv.fw;
        const fg = ctx.createLinearGradient(0, y0, 0, y0 + rv.T + 16); fg.addColorStop(0, '#5a5d6a'); fg.addColorStop(.5, '#383a46'); fg.addColorStop(1, '#5a5d6a');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.roundRect(fx - sw / 2, y0, sw, rv.T + 16, 8); ctx.fill(); ctx.setLineDash([7, 5]); ctx.strokeStyle = 'rgba(150,235,255,.9)'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.4; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(fx - sw / 2 + i * sw / 4, y0 + 3); ctx.lineTo(fx - sw / 2 + i * sw / 4 + (i % 2 ? 6 : -6), y0 + rv.T + 13); ctx.stroke(); }
        ctx.fillStyle = 'rgba(190,245,255,.8)'; for (const dx of [-1, 0, 1]) { const bx = fx + dx * sw * .28, by = y0 + (rv.T + 16) / 2; ctx.beginPath(); ctx.moveTo(bx - 6, by - 7); ctx.lineTo(bx, by + 2); ctx.lineTo(bx + 6, by - 7); ctx.lineTo(bx + 6, by - 3); ctx.lineTo(bx, by + 6); ctx.lineTo(bx - 6, by - 3); ctx.closePath(); ctx.fill(); }
      }
    }
  },
};

// ================= mine4: VENT ERUPTION =================
HZ.eruption = {
  label: 'Magma vent', tip: 'A vent swells three times and rings mark where lava bombs will land. Each bomb leaves a lava pool for a moment: stay out of the rings.',
  w: 1.15, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const rn = mk(mnSeed()), n = Math.min(9, 4 + Math.floor(dif * .9)), rb = Math.round(34 + 1.2 * dif), bombs = [];
    for (let t = 0; bombs.length < n && t < 200; t++) {
      const a = rn() * TAU, d = 70 + rn() * 170, x = clamp(Math.round(Math.cos(a) * d), -400, 400), y = Math.round(Math.sin(a) * d * .8);
      if (bombs.every(b => Math.hypot(b.dx - x, b.dy - y) > rb * 2 + 16)) bombs.push({ dx: x, dy: y, d: mnR2(rn() * .5), hit: false, ut: 0 });
    }
    addHaz('eruption', { x: Math.round(110 + rn() * 260), y: -130, bombs, rb, tel: mnR2(Math.max(.85, 1.1 - .05 * dif)), ft: .85, pool: 1.7, st: 0, t0: 0, margin: 280 });
  },
  update(h, s) {
    if (h.st === 0) { if (h.y >= mnLead(s, h.tel + h.ft * .5 + .3)) { h.st = 1; h.t0 = h.age; } return; }
    for (const b of h.bombs) {
      if (!b.hit && h.age - h.t0 >= h.tel + b.d + h.ft) { b.hit = true; b.ut = h.age; }
      if (b.hit && h.age - b.ut < h.pool && hitCircle(h.x + b.dx, h.y + b.dy, h.rb * .9)) damagePlayer(1, h.x + b.dx, h.y + b.dy);
    }
  },
  drawUnder(h, t) {
    if (h.st === 0) return;
    const u = h.age - h.t0;
    for (const b of h.bombs) {
      const x = h.x + b.dx, y = h.y + b.dy; if (y < -80 || y > H + 80) continue;
      if (!b.hit) { const f = clamp(u / (h.tel + b.d + h.ft), 0, 1); mnShade(x, y, h.rb, .12 + .25 * f); mnRing(x, y, h.rb, '255,226,150', .35 + .55 * f, t); }
      else { const q = h.age - b.ut, a = 1 - ss(h.pool - .3, h.pool + .5, q); if (a <= 0) continue; mnGlow(x, y, h.rb * 1.3, '255,80,20', .45 * a); ctx.fillStyle = `rgba(150,30,8,${.95 * a})`; circ(x, y, h.rb * .92); ctx.fill(); ctx.fillStyle = `rgba(255,140,40,${.9 * a})`; circ(x, y, h.rb * .66); ctx.fill(); ctx.fillStyle = `rgba(255,230,140,${.9 * a})`; circ(x + Math.sin(t * 5) * 3, y, h.rb * .3); ctx.fill(); }
    }
    const vy = h.y; if (vy > -80 && vy < H + 80) { const sw = u < h.tel ? Math.max(0, Math.sin(u / h.tel * TAU * 1.5 - 1.2)) : 0; mnGlow(h.x, vy, 40 + 22 * sw, '255,100,30', .5 + .4 * sw); ctx.fillStyle = '#0c0504'; circ(h.x, vy, 17 + 4 * sw); ctx.fill(); ctx.fillStyle = `rgba(255,${120 + 90 * sw | 0},30,${.8})`; circ(h.x, vy, 11 + 3 * sw); ctx.fill(); }
  },
  drawOver(h, t) {
    if (h.st === 0) return;
    const sp = mnBombSprite(), u = h.age - h.t0;
    for (const b of h.bombs) {
      const q = u - h.tel - b.d; if (q < 0 || b.hit) continue;
      const f = clamp(q / h.ft, 0, 1), bx = h.x + b.dx * f, by = h.y + b.dy * f - 150 * Math.sin(f * Math.PI), sz = 34 + 20 * Math.sin(f * Math.PI);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ell(h.x + b.dx * f, h.y + b.dy * f + 4, 12, 6); ctx.fill();
      ctx.drawImage(sp, bx - sz / 2, by - sz / 2, sz, sz);
    }
  },
};
