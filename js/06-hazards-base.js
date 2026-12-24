// ================= BIOME HAZARDS: framework =================
// Every biome lists two or three hazards in its `haz` array. Each name is an entry in HZ (the definitions are in the block below).
// A definition is { label, tip, w, max, minDif, gap, spawn(s, dif), update(h, s, dt, dy), drawUnder(h, t, s), drawOver(h, t, s) }.
// The framework scrolls every hazard down with the ground (h.y += dy) before update, unless h.fixed is set (screen-space hazards).
const HZ = {};
const newFx = () => ({ push: 0, speed: 1, reverse: false, grip: 1, slick: 0, blind: 0, dark: 0, tint: null });
function addHaz(type, props) { const h = Object.assign({ type, x: W / 2, y: -120, age: 0, margin: 220 }, props); state.haz.push(h); return h; }
function damagePlayer(units, ox, oy) {                   // units are half hearts. Respects recovery time. Infinity kills outright.
  if (state.sandbox) { state.sbHit = true; return false; }                       // the briefing previews never hurt anything
  const s = state;
  if (units === Infinity || (s.inv <= 0 && !s.over)) s.cause = s.curHaz ? { hz: s.curHaz, biome: s.biome.id } : { text: 'a hazard', biome: s.biome.id };
  if (units === Infinity) { s.hp = 0; s.hurt = .4; s.bursts.push({ x: s.px, y: s.py, t: 0, big: true }); return true; }
  if (s.inv > 0 || s.over) return false;
  takeHit(Math.min(units, 2)); s.inv = build.inv + HIT_GRACE;       // hazards never take more than one heart at once
  s.hurt = .35; s.bursts.push({ x: s.px, y: s.py, t: 0, big: true });
  return true;
}
const hitCircle = (x, y, r) => Math.hypot(x - state.px, y - state.py) < r + state.r * .8;
function hitRect(x, y, w, h) { const s = state, nx = clamp(s.px, x, x + w), ny = clamp(s.py, y, y + h); return Math.hypot(s.px - nx, s.py - ny) < s.r * .8; }
const HAZ_CLEAR = 380;   // ground distance with no new blocks after a hazard starts
const HAZ_FADE = .8;   // seconds an old biome's hazards take to fade out
const hazGap = dif => Math.max(900, 2450 - 210 * dif);   // ground distance between hazard spawns
function updateHazards(dt, dy) {
  const s = state, B = s.biome;
  if (s.lair) { s.haz = []; return; }
  if (!replaying(s) && B.haz && B.haz.length) {
    s.hzNext -= dy;
    if (s.hzNext <= 0 && s.obstacles.some(o => o.y < 140)) s.hzNext = 40;      // a row has only just appeared: wait, so the two never share a gap
    if (s.hzNext <= 0) {
      const dif = diffNow(), pool = B.haz.filter(n => HZ[n] && (HZ[n].minDif || 0) <= dif && s.haz.filter(h => h.type === n).length < (HZ[n].max || 2));
      if (pool.length) {
        let tot = 0; for (const n of pool) tot += HZ[n].w || 1;
        let r = Math.random() * tot, name = pool[0]; for (const n of pool) { r -= HZ[n].w || 1; if (r <= 0) { name = n; break; } }
        HZ[name].spawn(s, dif); s.nextSpawn = Math.max(s.nextSpawn, HAZ_CLEAR); s.hzNext = hazGap(dif) * (HZ[name].gap || 1) * (.75 + Math.random() * .5) / (s.chal && s.chal.hazMul || 1);
      } else s.hzNext = 200;
    }
  }
  for (const h of s.haz) {
    const def = HZ[h.type]; if (!h.fixed) h.y += dy; h.age += dt;
    if (h.fade !== undefined) { h.fade += dt / HAZ_FADE; if (h.fade >= 1) h.dead = true; }
    else { s.curHaz = h.type; if (def && def.update) def.update(h, s, dt, dy); s.curHaz = null; }   // a fading hazard does nothing
    if (!h.fixed && h.y > H + h.margin) h.dead = true;
  }
  s.haz = s.haz.filter(h => !h.dead);
}
function drawHazards(layer) {
  const s = state, key = 'draw' + layer;
  for (const h of s.haz) { const def = HZ[h.type]; if (def && def[key]) { ctx.save(); if (h.fade !== undefined) ctx.globalAlpha = Math.max(0, 1 - h.fade); def[key](h, s.t, s); ctx.restore(); } }
}
function drawFx() {                                      // screen-wide effects hazards asked for
  const s = state, f = s.fx; if (!f || s.over) return;
  if (f.blind > 0 || f.dark > 0) {
    const c = f.tint || [190, 180, 160], a = Math.max(f.blind, 0), g = ctx.createRadialGradient(s.px, s.py - 60, 70, s.px, s.py - 60, 330 + 260 * (1 - a));
    g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0)`); g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},${.92 * a})`);
    if (a > 0) { ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (f.dark > 0) { const d = ctx.createRadialGradient(s.px, s.py - 60, 60, s.px, s.py - 60, 420); d.addColorStop(0, 'rgba(0,0,10,0)'); d.addColorStop(1, `rgba(0,0,10,${.9 * f.dark})`); ctx.fillStyle = d; ctx.fillRect(0, 0, W, H); }
  }
  if (f.reverse) { ctx.fillStyle = 'rgba(255,90,200,.9)'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('\u21C4  CONTROLS REVERSED', W / 2, 86); }
}
// per-biome hazard lists
const HAZ_OF = { forest: ['limb', 'hornets'], orchard: ['sprinklers', 'crows'], meadow: ['gust', 'mower'], beach: ['surge', 'crabs'], mountains: ['rockslide', 'pinch'],
  desert: ['quicksand', 'sandstorm', 'mirage'], swamp: ['spores', 'gator'], city: ['traffic', 'redlight'], jungle: ['vines', 'darts', 'monkey'], ocean: ['swell', 'whale', 'jellies'],
  arctic: ['icecrack', 'snowball'], ruins: ['spikes', 'plates', 'portals'], storm: ['lightning', 'tornado'], cave: ['bats', 'puddle'], factory: ['conveyor', 'steam'],
  abyss: ['angler', 'tentacle'], moon: ['quake', 'flare'], space: ['comet', 'well', 'ribbons'], grid: ['laser', 'glitch', 'echo'], ashlands: ['meteor', 'mines'] };
for (const k in HAZ_OF) BIOMES[k].haz = HAZ_OF[k];

// ===== HAZARD DEFS BEGIN =====
// ---- A\hz_A.js ----
// ===== Biome hazards, batch A: forest, orchard, meadow, beach, mountains, desert =====
const hzaC = {};
function hzaSprite(key, w, hgt, fn) {
  let c = hzaC[key];
  if (!c) { c = document.createElement('canvas'); c.width = w; c.height = hgt; fn(c.getContext('2d'), w, hgt); hzaC[key] = c; }
  return c;
}
function hzaRnd(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hzaRand = (a, b) => a + Math.random() * (b - a);
const hzaF = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const hzaMod = (a, n) => ((a % n) + n) % n;
const hzaAd = (a, b) => hzaMod(a - b + Math.PI, TAU) - Math.PI;
const hzaLerp = (a, b, t) => a + (b - a) * t;
function hzaDash(x, y, r, col, lw, dash, off) { ctx.setLineDash(dash); ctx.lineDashOffset = off; ctx.strokeStyle = col; ctx.lineWidth = lw; circ(x, y, r); ctx.stroke(); ctx.setLineDash([]); }

// ---------------------------------------------------------------- FOREST: limb
function limbSprite() {
  return hzaSprite('limb', 240, 240, (g) => {
    const r = hzaRnd(11);
    const seg = (x0, y0, ang, len, w0, w1, bend) => { const n = 16, pts = []; let x = x0, y = y0, a = ang; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x, y, w0 + (w1 - w0) * u]); a += bend / n; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; } return pts; };
    const main = seg(34, 172, -0.5, 190, 14, 6, .55);
    const brs = [main, seg(main[5][0], main[5][1], -1.35, 84, 8, 3, -.3), seg(main[9][0], main[9][1], .25, 78, 7.5, 3, .3), seg(main[12][0], main[12][1], -1.0, 62, 6, 2.4, .2), seg(main[8][0], main[8][1], -1.7, 70, 6, 2.4, .5)];
    const paint = (pts, col, dx, dy, k) => { g.fillStyle = col; for (const p of pts) { g.beginPath(); g.arc(p[0] + dx, p[1] + dy, Math.max(1, p[2] * k), 0, TAU); g.fill(); } };
    for (const b of brs) { paint(b, '#1f1208', 1.5, 2, 1.28); paint(b, '#5b3a1f', 0, 0, 1); paint(b, '#7d5530', -1.2, -1.4, .62); paint(b, '#a77d49', -2, -2.2, .24); }
    g.strokeStyle = 'rgba(25,14,6,.7)'; g.lineWidth = 1.2;
    for (const b of brs) for (let i = 1; i < b.length - 1; i += 2) { const p = b[i], q = b[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2; g.beginPath(); g.moveTo(p[0] + Math.cos(a) * p[2] * .8, p[1] + Math.sin(a) * p[2] * .8); g.quadraticCurveTo(p[0], p[1], p[0] - Math.cos(a) * p[2] * .8, p[1] - Math.sin(a) * p[2] * .8); g.stroke(); }
    const cols = ['#2c6a2a', '#3a8433', '#4f9d3d', '#2a5a2d', '#66b04a'];
    const all = []; for (const b of brs) for (let i = 4; i < b.length; i++) all.push(b[i]);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 95; i++) {
      const p = all[(r() * all.length) | 0], a = r() * TAU, d = r() * 30, x = p[0] + Math.cos(a) * d, y = p[1] + Math.sin(a) * d, rot = r() * TAU, L = 9 + r() * 7;
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = pass ? cols[(r() * cols.length) | 0] : '#1c3b1d'; g.strokeStyle = 'rgba(14,34,16,.9)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * .62, L, 0); g.quadraticCurveTo(0, L * .62, -L, 0); g.fill(); if (pass) g.stroke();
      if (pass) { g.strokeStyle = 'rgba(190,240,140,.55)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-L * .8, 0); g.lineTo(L * .8, 0); g.stroke(); g.fillStyle = 'rgba(210,255,160,.22)'; g.beginPath(); g.ellipse(-L * .2, -L * .15, L * .5, L * .16, 0, 0, TAU); g.fill(); }
      g.restore();
    }
  });
}
HZ.limb = {
  label: 'Falling Limbs', tip: 'A growing shadow marks where a branch crashes down; leave the circle and the shock ring around it.',
  w: 1.15, max: 2, minDif: 0, gap: .85,
  spawn(s, dif) {
    const tel = Math.max(.85, 1.4 - .11 * dif), R = 46 + 5 * dif;
    addHaz('limb', { x: 240, y: -320, tel, R, shock: 58 + 7 * dif, state: 0, t0: 0, t1: 0, rot: hzaRand(-.6, .6), parts: [], seed: Math.random() * 99, dmg: dif > 3.6 ? 3 : 2, jit: hzaRand(-35, 35), margin: 300 });
  },
  update(h, s, dt, dy) {
    if (h.state === 0) { if (h.y >= 660 - Math.max(220, s.speed) * (h.tel + .05) + h.jit) { h.state = 1; h.t0 = h.age; h.x = clamp(s.px + hzaRand(-60, 60), h.R + 8, W - h.R - 8); } return; }
    if (h.state === 1 && h.age - h.t0 >= h.tel) {
      h.state = 2; h.t1 = h.age;
      if (hitCircle(h.x, h.y, h.R)) damagePlayer(h.dmg, h.x, h.y);
      for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, v = hzaRand(60, 220); h.parts.push({ x: h.x, y: h.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * TAU, vr: hzaRand(-8, 8), c: i % 3, L: hzaRand(5, 9) }); }
    }
    if (h.state === 2) {
      const u = h.age - h.t1, rr = h.R + 230 * u;
      if (rr < h.R + h.shock) { const d = Math.hypot(s.px - h.x, s.py - h.y); if (Math.abs(d - rr) < 8 + s.r * .8) damagePlayer(1, h.x, h.y); }
      for (const p of h.parts) { p.x += p.vx * dt; p.y += p.vy * dt + dy; p.vx *= .93; p.vy *= .93; p.rot += p.vr * dt; }
      if (u > 2.6) h.dead = true;
    }
  },
  drawUnder(h, t) {
    if (h.state === 0) return;
    const R = h.R;
    if (h.state === 1) {
      const k = clamp((h.age - h.t0) / h.tel, 0, 1), rr = R * (.28 + .78 * ss(0, 1, k));
      const gr = ctx.createRadialGradient(h.x + 4, h.y + 5, 0, h.x + 4, h.y + 5, rr);
      gr.addColorStop(0, `rgba(8,6,0,${.5 * k + .08})`); gr.addColorStop(.75, `rgba(8,6,0,${.34 * k + .05})`); gr.addColorStop(1, 'rgba(8,6,0,0)');
      ctx.fillStyle = gr; circ(h.x + 4, h.y + 5, rr); ctx.fill();
      hzaDash(h.x, h.y, R, `rgba(255,${(100 + 70 * Math.sin(t * 16)) | 0},40,${.28 + .65 * k})`, 2.6, [10, 7], -t * 40);
      hzaDash(h.x, h.y, R * (1 + .6 * (1 - k)), `rgba(255,220,150,${.5 * k})`, 1.5, [], 0);
      hzaDash(h.x, h.y, R + h.shock, `rgba(255,170,70,${.1 + .26 * k})`, 2, [3, 9], t * 20);
    } else {
      const u = h.age - h.t1, a = 1 - ss(1.2, 2.5, u);
      if (a <= 0) return;
      const gr = ctx.createRadialGradient(h.x, h.y, R * .1, h.x, h.y, R * 1.1);
      gr.addColorStop(0, `rgba(30,18,6,${.75 * a})`); gr.addColorStop(.7, `rgba(40,26,10,${.5 * a})`); gr.addColorStop(1, 'rgba(40,26,10,0)');
      ctx.fillStyle = gr; circ(h.x, h.y, R * 1.1); ctx.fill();
      ctx.strokeStyle = `rgba(20,12,4,${.6 * a})`; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) { const an = hzaF(h.seed + i) * TAU, L = R * (.55 + .5 * hzaF(h.seed + i + 40)); ctx.beginPath(); ctx.moveTo(h.x + Math.cos(an) * R * .3, h.y + Math.sin(an) * R * .3); ctx.lineTo(h.x + Math.cos(an + .15) * L * .75, h.y + Math.sin(an + .15) * L * .75); ctx.lineTo(h.x + Math.cos(an) * L, h.y + Math.sin(an) * L); ctx.stroke(); }
    }
  },
  drawOver(h, t) {
    if (h.state === 0) return;
    const R = h.R, sp = limbSprite();
    if (h.state === 1) {
      const k = clamp((h.age - h.t0) / h.tel, 0, 1), alt = 560 * Math.pow(1 - k, 2.1), sc = (R + 8) / 105 * (1 + alt * .0026);
      ctx.save(); ctx.globalAlpha = clamp(k * 5, 0, 1); ctx.translate(h.x, h.y - alt); ctx.rotate(h.rot + (1 - k) * .5); ctx.scale(sc, sc); ctx.drawImage(sp, -120, -120); ctx.restore();
    } else {
      const u = h.age - h.t1, ring = h.R + 230 * u;
      const la = 1 - ss(.25, 1.1, u);
      if (la > 0) { ctx.save(); ctx.globalAlpha = la; ctx.translate(h.x + Math.sin(u * 90) * 3 * (1 - u * 4 > 0 ? 1 - u * 4 : 0), h.y); ctx.rotate(h.rot); const sc = (R + 8) / 105; ctx.scale(sc, sc * (1 - .08 * Math.min(1, u * 6))); ctx.drawImage(sp, -120, -120); ctx.restore(); }
      if (ring < h.R + h.shock + 14) {
        const f = 1 - (ring - h.R) / (h.shock + 14);
        ctx.lineWidth = 3 + 7 * f; ctx.strokeStyle = `rgba(255,240,200,${.7 * f})`; circ(h.x, h.y, ring); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = `rgba(90,60,30,${.5 * f})`; circ(h.x, h.y, ring - 5 - 4 * f); ctx.stroke();
      }
      if (u < .8) { const d = clamp(u / .8, 0, 1); ctx.fillStyle = `rgba(150,120,80,${.4 * (1 - d)})`; for (let i = 0; i < 9; i++) { const an = i / 9 * TAU + hzaF(h.seed + i), dd = R * (.6 + d * .9); circ(h.x + Math.cos(an) * dd, h.y + Math.sin(an) * dd, 10 + 20 * d); ctx.fill(); } }
      const cols = ['#2f7030', '#4e9a3c', '#6bb34c'];
      for (const p of h.parts) { const a = 1 - ss(.6, 1.6, u); if (a <= 0) continue; ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = cols[p.c]; ctx.strokeStyle = 'rgba(14,34,16,.8)'; ctx.lineWidth = 1; ell(0, 0, p.L, p.L * .45); ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
  }
};

// ---------------------------------------------------------------- FOREST: hornets
function hornetsDraw(x, y, ang, t, glow, big) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (big) ctx.scale(1.55, 1.55);
  if (glow > 0) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 22); g.addColorStop(0, `rgba(255,70,20,${.8 * glow})`); g.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = g; ctx.fillRect(-22, -22, 44, 44); ctx.globalCompositeOperation = 'source-over'; }
  const fl = .55 + .45 * Math.sin(t * 90 + x);
  ctx.fillStyle = 'rgba(215,238,255,.55)'; ctx.strokeStyle = 'rgba(120,150,180,.5)'; ctx.lineWidth = .7;
  ell(0, 4.3 * fl, 5.8, 2.2, .5); ctx.fill(); ctx.stroke(); ell(0, -4.3 * fl, 5.8, 2.2, -.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f0b416'; ctx.strokeStyle = '#2a1a06'; ctx.lineWidth = 1.2; ell(-6.5, 0, 6.6, 3.9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2a1a06'; ell(-8.3, 0, 1.2, 3.5); ctx.fill(); ell(-4.6, 0, 1.2, 3.7); ctx.fill();
  ctx.fillStyle = '#ffe98a'; ell(-6.8, -1.6, 3, .9); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12.6, 0); ctx.lineTo(-16, -.8); ctx.lineTo(-16, .8); ctx.closePath(); ctx.fillStyle = '#2a1a06'; ctx.fill();
  ctx.fillStyle = '#4a2a10'; ctx.strokeStyle = '#1c1005'; ell(-.2, 0, 3.7, 3.3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8561a'; circ(4, 0, 2.7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = glow > 0 ? '#ffd0a0' : '#111'; circ(5, -1.5, .9); ctx.fill(); circ(5, 1.5, .9); ctx.fill();
  ctx.restore();
}
HZ.hornets = {
  label: 'Hornet Swarm', tip: 'They trail you and orbit; a hornet that glows red is about to dive. Outrun the swarm to lose them.',
  w: 1, max: 1, minDif: 0, gap: 1.1,
  spawn(s, dif) {
    const n = 4 + Math.floor(dif * 1.3), hs = [];
    for (let i = 0; i < n; i++) hs.push({ a: Math.random() * TAU, w: hzaRand(2.2, 4) * (Math.random() < .5 ? -1 : 1), r: hzaRand(28, 48), st: 0, tm: 0, cd: hzaRand(1.6, 3.8), sp: hzaRand(.85, 1.12), x: 0, y: 0, ang: 0, tx: 0, ty: 0, sx: 0, sy: 0 });
    addHaz('hornets', { fixed: true, x: hzaRand(110, 370), y: -100, vx: 0, vy: 0, hs, lost: 0, leaving: false, life: hzaRand(11, 14), top: 215 + 25 * dif, dv: dif, margin: 0 });
  },
  update(h, s, dt, dy) {
    const hot = h.age > 1.05;
    if (!hot) { h.y += 175 * dt; h.vy = 175; }
    else if (h.leaving) { h.vy += (-260 - h.vy) * Math.min(1, dt * 2); h.vx *= .98; h.x += h.vx * dt; h.y += h.vy * dt; if (h.y < -150) h.dead = true; }
    else {
      const dx = s.px - h.x, dyy = s.py - 25 - h.y, d = Math.hypot(dx, dyy) || 1;
      h.vx += (dx / d * h.top - h.vx) * Math.min(1, dt * 1.9); h.vy += (dyy / d * h.top - h.vy) * Math.min(1, dt * 1.9);
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (d > 300) h.lost += dt; else h.lost = Math.max(0, h.lost - dt * 1.5);
      if (h.lost > 1.7 || h.age > h.life) h.leaving = true;
    }
    for (let i = 0; i < h.hs.length; i++) {
      const q = h.hs[i]; q.a += q.w * dt * (q.st === 1 ? .35 : 1);
      const rr = q.r + 5 * Math.sin(h.age * 5 + i * 2), ox = h.x + Math.cos(q.a) * rr, oy = h.y + Math.sin(q.a) * rr * .86;
      let nx = ox, ny = oy;
      q.tm += dt;
      if (q.st === 0) { q.cd -= dt; if (q.cd <= 0 && hot && !h.leaving) { q.st = 1; q.tm = 0; } }
      else if (q.st === 1) { if (q.tm >= .85) { q.st = 2; q.tm = 0; q.tx = s.px; q.ty = s.py; q.sx = q.x; q.sy = q.y; } }
      else if (q.st === 2) { const u = clamp(q.tm / .26, 0, 1), e = u * u * (3 - 2 * u); nx = hzaLerp(q.sx, q.tx, e); ny = hzaLerp(q.sy, q.ty, e); if (hitCircle(nx, ny, 8)) damagePlayer(1, nx, ny); if (u >= 1) { q.st = 3; q.tm = 0; q.sx = nx; q.sy = ny; } }
      else { const u = clamp(q.tm / .5, 0, 1), e = u * u * (3 - 2 * u); nx = hzaLerp(q.sx, ox, e); ny = hzaLerp(q.sy, oy, e); if (u >= 1) { q.st = 0; q.cd = hzaRand(2.2, 4.4) / (1 + .15 * h.dv); } }
      if (q.x || q.y) q.ang = Math.atan2(ny - q.y, nx - q.x) + 0; else q.ang = 0;
      if (Math.hypot(nx - q.x, ny - q.y) > .3) q.ha = Math.atan2(ny - q.y, nx - q.x);
      q.x = nx; q.y = ny; q.ang = (q.ha === undefined ? 0 : q.ha);
    }
  },
  drawUnder(h, t) {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    for (const q of h.hs) { ell(q.x + 5, q.y + 13, 6, 2.6); ctx.fill(); }
  },
  drawOver(h, t) {
    if (h.age < 1.05) {
      const k = h.age / 1.05;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, 90); g.addColorStop(0, `rgba(255,120,30,${.3 * k})`); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.fillRect(h.x - 90, h.y - 90, 180, 180); ctx.restore();
      ctx.fillStyle = `rgba(255,${(90 + 60 * Math.sin(t * 14)) | 0},30,${.9})`; ctx.beginPath(); const ax = h.x, ay = Math.max(14, h.y + 70);
      ctx.moveTo(ax, ay + 12); ctx.lineTo(ax - 14, ay - 8); ctx.lineTo(ax + 14, ay - 8); ctx.closePath(); ctx.fill();
    }
    for (const q of h.hs) hornetsDraw(q.x, q.y, q.ang, t, q.st === 1 ? .4 + .6 * Math.abs(Math.sin(t * 16)) : q.st === 2 ? 1 : 0, true);
  }
};

// ---------------------------------------------------------------- ORCHARD: sprinklers
HZ.sprinklers = {
  label: 'Sprinklers', tip: 'Sweeping water arcs make the ship slippery while you are inside the spray.',
  w: 1.1, max: 2, minDif: 0, gap: .9,
  spawn(s, dif) {
    const two = dif > 2.2, xs = two ? [hzaRand(90, 170), hzaRand(310, 390)] : [hzaRand(110, 370)], arms = dif < 1.3 ? 1 : dif < 3.5 ? 2 : 3;
    xs.forEach((x, i) => addHaz('sprinklers', { x, y: -190 - i * 110, ph: Math.random() * TAU, dir: i ? -1 : 1, w: 1.0 + .13 * dif + hzaRand(0, .15), R: 150 + 15 * dif, hw: .36 + .015 * dif, arms, margin: 260 }));
  },
  update(h, s, dt) {
    const dx = s.px - h.x, dy = s.py - h.y, d = Math.hypot(dx, dy);
    if (d < h.R && d > 12) {
      const ang = Math.atan2(dy, dx), base = h.ph + h.dir * h.w * h.age;
      for (let k = 0; k < h.arms; k++) if (Math.abs(hzaAd(ang, base + k * TAU / h.arms)) < h.hw) { s.fx.slick = Math.max(s.fx.slick, .92); break; }
    }
  },
  drawUnder(h, t) {
    const base = h.ph + h.dir * h.w * h.age;
    // damp ground left behind the sweep
    for (let k = 0; k < h.arms; k++) for (let j = 1; j <= 6; j++) {
      const a0 = base + k * TAU / h.arms - h.dir * j * .3; ctx.fillStyle = `rgba(20,40,60,${.075 * (1 - j / 7)})`;
      ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.arc(h.x, h.y, h.R * .94, a0 - h.hw, a0 + h.hw); ctx.closePath(); ctx.fill();
    }
    // puddle around the head
    const pg = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, 34); pg.addColorStop(0, 'rgba(40,70,100,.5)'); pg.addColorStop(.8, 'rgba(60,100,140,.25)'); pg.addColorStop(1, 'rgba(60,100,140,0)'); ctx.fillStyle = pg; circ(h.x, h.y, 34); ctx.fill();
  },
  drawOver(h, t) {
    const base = h.ph + h.dir * h.w * h.age, R = h.R;
    for (let k = 0; k < h.arms; k++) {
      const a = base + k * TAU / h.arms;
      const g = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, R);
      g.addColorStop(0, 'rgba(130,200,255,.2)'); g.addColorStop(.55, 'rgba(110,190,255,.36)'); g.addColorStop(1, 'rgba(200,238,255,.55)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.arc(h.x, h.y, R, a - h.hw, a + h.hw); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(225,245,255,.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(h.x, h.y, R, a - h.hw, a + h.hw); ctx.stroke();
      ctx.strokeStyle = 'rgba(210,240,255,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(h.x + Math.cos(a - h.hw) * 16, h.y + Math.sin(a - h.hw) * 16); ctx.lineTo(h.x + Math.cos(a - h.hw) * R, h.y + Math.sin(a - h.hw) * R); ctx.moveTo(h.x + Math.cos(a + h.hw) * 16, h.y + Math.sin(a + h.hw) * 16); ctx.lineTo(h.x + Math.cos(a + h.hw) * R, h.y + Math.sin(a + h.hw) * R); ctx.stroke();
      for (let j = 0; j < 7; j++) { const aa = a + (j / 6 * 2 - 1) * h.hw * .85; ctx.strokeStyle = `rgba(235,250,255,${.16 + .12 * Math.sin(t * 9 + j * 2)})`; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(h.x + Math.cos(aa) * 14, h.y + Math.sin(aa) * 14); ctx.lineTo(h.x + Math.cos(aa) * R * .97, h.y + Math.sin(aa) * R * .97); ctx.stroke(); }
      for (let i = 0; i < 64; i++) {
        const sd = hzaF(i * 3.7 + k * 91), sa = hzaF(i * 5.1 + 7 + k), fr = hzaMod(sd + t * (.7 + .5 * hzaF(i)), 1), rr = 16 + (R - 16) * fr, an = a + (sa * 2 - 1) * h.hw * .92;
        const sz = 1.6 + 2.4 * hzaF(i + 3) * (1 - fr * .4);
        ctx.fillStyle = `rgba(235,250,255,${.85 * (1 - fr * .5)})`; circ(h.x + Math.cos(an) * rr, h.y + Math.sin(an) * rr - 3 * Math.sin(fr * Math.PI), sz); ctx.fill();
      }
    }
    // the sprinkler head: dark ring, green housing, brass nozzle arms
    hzaShadowHead(h, base);
  }
};
function hzaShadowHead(h, base) {
  ctx.fillStyle = 'rgba(0,0,0,.3)'; circ(h.x + 3, h.y + 4, 15); ctx.fill();
  ctx.fillStyle = '#20301c'; ctx.strokeStyle = '#0d170b'; ctx.lineWidth = 2; circ(h.x, h.y, 14); ctx.fill(); ctx.stroke();
  const g = ctx.createRadialGradient(h.x - 3, h.y - 4, 1, h.x, h.y, 11); g.addColorStop(0, '#9bd36a'); g.addColorStop(.6, '#4f8a35'); g.addColorStop(1, '#2d5522'); ctx.fillStyle = g; circ(h.x, h.y, 10.5); ctx.fill();
  for (let k = 0; k < h.arms; k++) { const a = base + k * TAU / h.arms; ctx.strokeStyle = '#6a5320'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(a) * 12, h.y + Math.sin(a) * 12); ctx.stroke(); ctx.strokeStyle = '#e0b84a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(a) * 12, h.y + Math.sin(a) * 12); ctx.stroke(); }
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#d8d1a0'; circ(h.x - 1, h.y - 1.5, 3.4); ctx.fill(); ctx.strokeStyle = '#3a3412'; ctx.lineWidth = 1; ctx.stroke();
}

// ---------------------------------------------------------------- ORCHARD: crows
function crowSprite(f) {
  return hzaSprite('crow' + f, 72, 56, (g) => {
    const ph = f / 6 * TAU, sp = 7 + 17 * Math.abs(Math.cos(ph / 2 + .3)), cx = 36, cy = 28;
    g.translate(cx, cy);
    // tail fan (trailing = left)
    g.fillStyle = '#12141c'; g.strokeStyle = '#06070b'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-8, -3); g.lineTo(-24, -6); g.lineTo(-27, 0); g.lineTo(-24, 6); g.lineTo(-8, 3); g.closePath(); g.fill(); g.stroke();
    // wings
    for (const sg of [-1, 1]) {
      g.fillStyle = '#1a1d28'; g.beginPath(); g.moveTo(5, sg * 3); g.quadraticCurveTo(2, sg * sp * .9, -6, sg * sp); g.lineTo(-14, sg * (sp * .8)); g.lineTo(-9, sg * (sp * .5)); g.lineTo(-17, sg * (sp * .42)); g.lineTo(-8, sg * 3); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(95,110,170,.5)'; g.lineWidth = .9; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(1 - i * 2, sg * 4); g.lineTo(-7 - i * 2.4, sg * (sp * (.55 + i * .1))); g.stroke(); } g.strokeStyle = '#06070b'; g.lineWidth = 1;
    }
    // body
    const bg = g.createLinearGradient(0, -6, 0, 6); bg.addColorStop(0, '#4a5278'); bg.addColorStop(.45, '#1f2232'); bg.addColorStop(1, '#0c0d14');
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, 13, 5.6, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#1a1c28'; g.beginPath(); g.arc(12, 0, 4.4, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#d8c070'; g.beginPath(); g.moveTo(15.5, -1.8); g.lineTo(23, 0); g.lineTo(15.5, 1.8); g.closePath(); g.fill(); g.strokeStyle = '#3a2e08'; g.stroke();
    g.fillStyle = '#e8e8f0'; g.beginPath(); g.arc(13, -2.2, .9, 0, TAU); g.fill(); g.beginPath(); g.arc(13, 2.2, .9, 0, TAU); g.fill();
  });
}
const crowGap = (h, i) => (i >= h.gi && i < h.gi + h.gn) || (i >= h.gj && i < h.gj + h.gn);
HZ.crows = {
  label: 'Crow Flock', tip: 'Shadows show where the crows swoop down in a drifting line; slip through the gap.',
  w: 1.1, max: 2, minDif: .2, gap: 1.05,
  spawn(s, dif) {
    const sp = 52, n = Math.ceil((W + 90) / sp), dir = Math.random() < .5 ? -1 : 1, mk = (y) => addHaz('crows', { x: 0, y, n, sp, gi: 1 + Math.floor(Math.random() * 2), gj: 6 + Math.floor(Math.random() * 2), gn: dif > 2.5 ? 2 : 3, vx: dir * (62 + 24 * dif), dir, x0: Math.random() * n * sp, alt: 90, margin: 120 });
    mk(-80); if (dif > 3.2) mk(-420);
  },
  cx(h, i) { return hzaMod(h.x0 + i * h.sp + h.vx * h.age, h.n * h.sp) - 45; },
  cy(h, i) { return h.y + ((i * 37) % 3 - 1) * 9; },
  update(h, s, dt) {
    h.alt = 95 * (1 - ss(.15, 1.15, h.age));
    if (h.alt > 4 || h.y < -20) return;
    for (let i = 0; i < h.n; i++) { if (crowGap(h, i)) continue; if (hitCircle(HZ.crows.cx(h, i), HZ.crows.cy(h, i), 13)) { damagePlayer(h.vx > 200 || Math.abs(h.vx) > 140 ? 2 : 1); break; } }
  },
  drawUnder(h, t) {
    const lo = 1 - h.alt / 95;
    if (h.alt > 4) { // dive lane + gap marker
      ctx.fillStyle = `rgba(255,90,40,${.07 + .1 * lo})`; ctx.fillRect(0, h.y - 20, W, 40);
      ctx.strokeStyle = `rgba(255,120,50,${.3 + .4 * lo})`; ctx.lineWidth = 1.5; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 40; ctx.beginPath(); ctx.moveTo(0, h.y - 20); ctx.lineTo(W, h.y - 20); ctx.moveTo(0, h.y + 20); ctx.lineTo(W, h.y + 20); ctx.stroke(); ctx.setLineDash([]);
      for (const g0 of [h.gi, h.gj]) { const gx = HZ.crows.cx(h, g0) + (h.gn - 1) * h.sp / 2; ctx.strokeStyle = `rgba(150,255,170,${.35 + .4 * lo})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(gx - 28, h.y - 10); ctx.lineTo(gx, h.y + 8); ctx.lineTo(gx + 28, h.y - 10); ctx.stroke(); }
    }
    ctx.fillStyle = `rgba(0,0,0,${.1 + .26 * lo})`;
    for (let i = 0; i < h.n; i++) { if (crowGap(h, i)) continue; const x = HZ.crows.cx(h, i); if (x < -40 || x > W + 40) continue; const sc = 1 + h.alt * .003; ell(x + 5 + h.alt * .22, HZ.crows.cy(h, i) + 7, 22 * sc, 10 * sc); ctx.fill(); }
  },
  drawOver(h, t) {
    const lo = 1 - h.alt / 95;
    ctx.globalAlpha = .5 + .5 * lo;
    for (let i = 0; i < h.n; i++) {
      if (crowGap(h, i)) continue;
      const x = HZ.crows.cx(h, i); if (x < -40 || x > W + 40) continue;
      const f = Math.floor(t * 11 + i * 1.7) % 6, sc = (1 + h.alt * .0045) * 1.3;
      ctx.save(); ctx.translate(x, HZ.crows.cy(h, i) - h.alt); ctx.scale(h.dir * sc, sc); ctx.drawImage(crowSprite(f), -36, -28); ctx.restore();
    }
  }
};

// ---------------------------------------------------------------- MEADOW: gust
HZ.gust = {
  label: 'Crosswind', tip: 'Streaks and drifting seeds warn of a gust that shoves your ship sideways. Lean into it.',
  w: 1.1, max: 1, minDif: 0, gap: 1,
  spawn(s, dif) {
    const dir = Math.random() < .5 ? -1 : 1, D = 1.7 + .22 * dif, segs = [{ d: dir, t0: 1.1, dur: D, p: 260 + 48 * dif }];
    if (dif > 2.4) segs.push({ d: -dir, t0: 1.1 + D + 1.5, dur: D * .8, p: 220 + 40 * dif });
    addHaz('gust', { fixed: true, x: 0, y: 0, segs, end: segs[segs.length - 1].t0 + segs[segs.length - 1].dur + .8, env: 0, cur: segs[0], dirNow: dir, warn: 0, margin: 0 });
  },
  update(h, s, dt) {
    let push = 0, warn = 0, dirW = h.segs[0].d, env = 0;
    for (const g of h.segs) {
      const u = h.age - g.t0;
      if (u > -1.05 && u < 0) { warn = Math.max(warn, 1 + u / 1.05); dirW = g.d; }
      if (u >= 0 && u < g.dur + .35) { const e = ss(0, .45, u) * (1 - ss(g.dur - .3, g.dur + .35, u)); push += g.d * g.p * e; env = Math.max(env, e); dirW = g.d; }
    }
    h.warn = warn; h.env = env; h.dirNow = dirW; h.pushNow = push;
    if (push) {
      s.fx.push += push;
      for (const c of s.coins) if (!c.got && c.y > 0 && c.y < H) c.x = clamp(c.x + push * .3 * dt, 12, W - 12);
    }
    if (h.age > h.end) h.dead = true;
  },
  drawUnder(h, t) {
    const a = Math.max(h.warn * .5, h.env);
    if (a <= 0) return;
    // grass bending: bright bands sweeping along the wind
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const x = hzaMod(i * 130 + h.dirNow * t * (80 + 520 * h.env), W + 260) - 130; const g = ctx.createLinearGradient(x - 70, 0, x + 70, 0); g.addColorStop(0, 'rgba(200,255,150,0)'); g.addColorStop(.5, `rgba(200,255,150,${.07 * a + .09 * h.env})`); g.addColorStop(1, 'rgba(200,255,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - 70, 0, 140, H); }
    ctx.restore();
  },
  drawOver(h, t) {
    const a = Math.max(h.warn, h.env); if (a <= 0) return;
    const d = h.dirNow, v = 120 + 900 * h.env;
    // wind ribbons
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const y0 = 40 + hzaF(i * 2.3) * (H - 80), L = 90 + hzaF(i * 7.7) * 170, sp = v * (.7 + .6 * hzaF(i * 1.9)), x = hzaMod(hzaF(i * 4.1) * (W + 500) + d * t * sp, W + 500) - 250;
      const wob = Math.sin(t * 3 + i) * 9, al = (.4 + .5 * hzaF(i + 9)) * a;
      const g = ctx.createLinearGradient(x - d * L, 0, x, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${al})`);
      ctx.strokeStyle = `rgba(10,70,20,${.22 * a})`; ctx.lineWidth = 3 + 3 * hzaF(i + 4); ctx.beginPath(); ctx.moveTo(x - d * L + 3, y0 + wob + 5); ctx.quadraticCurveTo(x - d * L * .5 + 3, y0 - wob * 1.6 + 5, x + 3, y0 + wob * .4 + 5); ctx.stroke();
      ctx.strokeStyle = g; ctx.lineWidth = 2.5 + 3 * hzaF(i + 4);
      ctx.beginPath(); ctx.moveTo(x - d * L, y0 + wob); ctx.quadraticCurveTo(x - d * L * .5, y0 - wob * 1.6, x, y0 + wob * .4); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    // seeds and petals
    for (let i = 0; i < 32; i++) {
      const sp = v * (.45 + .5 * hzaF(i * 3.3)), x = hzaMod(hzaF(i * 6.1) * (W + 300) + d * t * sp, W + 300) - 150, y = hzaF(i * 1.3) * H + Math.sin(t * 2.4 + i * 3) * 14 + 30 * Math.sin(x * .01 + i);
      const pet = i % 3 === 0;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 * d + i); ctx.globalAlpha = .55 + .4 * a * .5;
      if (pet) { ctx.fillStyle = i % 2 ? '#ff9fc0' : '#fff2a8'; ctx.strokeStyle = 'rgba(80,30,40,.5)'; ctx.lineWidth = .8; ell(0, 0, 5, 2.6); ctx.fill(); ctx.stroke(); }
      else { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = .9; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k * 1.05) * 6, Math.sin(k * 1.05) * 6); ctx.stroke(); } ctx.fillStyle = '#6a5a3a'; circ(0, 0, 1.3); ctx.fill(); }
      ctx.restore();
    }
    // edge chevrons telegraph the direction before the gust
    if (h.warn > 0 && h.env < .3) {
      const ex = d > 0 ? 18 : W - 18;
      for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) {
        const yy = 160 + j * 150, ph = hzaMod(t * 2 - k * .25, 1), xx = ex + d * (k * 18 + ph * 26);
        ctx.strokeStyle = `rgba(255,255,255,${(.8 * Math.sin(ph * Math.PI)) * h.warn})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xx - d * 8, yy - 14); ctx.lineTo(xx + d * 4, yy); ctx.lineTo(xx - d * 8, yy + 14); ctx.stroke();
      }
    }
  }
};

// ---------------------------------------------------------------- MEADOW: mower
function mowerSprite() {
  return hzaSprite('mower', 130, 120, (g) => {
    g.lineJoin = 'round';
    // rear wheels
    for (const x of [28, 86]) { g.fillStyle = '#16161a'; g.strokeStyle = '#050506'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, 58, 16, 44, 5); g.fill(); g.stroke(); g.strokeStyle = 'rgba(120,120,130,.5)'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(x + 2, 62 + i * 6); g.lineTo(x + 14, 62 + i * 6 - 2); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 2, 60, 3, 40); }
    // body / hood
    let bg = g.createLinearGradient(44, 40, 86, 40); bg.addColorStop(0, '#f06a45'); bg.addColorStop(.4, '#d63a22'); bg.addColorStop(1, '#8a1d10');
    g.fillStyle = bg; g.strokeStyle = '#3c0c06'; g.lineWidth = 2; g.beginPath(); g.roundRect(44, 40, 42, 52, 9); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.roundRect(50, 44, 7, 40, 3); g.fill();
    g.fillStyle = '#2a0a05'; for (let i = 0; i < 4; i++) g.fillRect(58, 48 + i * 6, 20, 2);
    // seat and driver
    g.fillStyle = '#25252c'; g.strokeStyle = '#08080a'; g.beginPath(); g.roundRect(50, 84, 30, 22, 7); g.fill(); g.stroke();
    g.fillStyle = '#3c78b8'; g.strokeStyle = '#122a48'; g.beginPath(); g.ellipse(65, 93, 13, 7.5, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#e8c7a0'; g.beginPath(); g.arc(65, 91, 5.4, 0, TAU); g.fill(); g.strokeStyle = '#4a2f18'; g.stroke();
    g.fillStyle = '#e4c36a'; g.strokeStyle = '#6b5214'; g.beginPath(); g.arc(65, 90, 8.6, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#b8923a'; g.beginPath(); g.arc(65, 90, 4, 0, TAU); g.fill();
    g.strokeStyle = '#0c0c0e'; g.lineWidth = 3; g.beginPath(); g.arc(65, 72, 7, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(58, 72); g.lineTo(72, 72); g.moveTo(65, 65); g.lineTo(65, 79); g.stroke();
    // cutting deck
    const dg = g.createLinearGradient(0, 6, 0, 46); dg.addColorStop(0, '#9aa3ad'); dg.addColorStop(.5, '#6a727c'); dg.addColorStop(1, '#3d434b');
    g.fillStyle = dg; g.strokeStyle = '#14171b'; g.lineWidth = 2.4; g.beginPath(); g.roundRect(18, 6, 94, 42, 10); g.fill(); g.stroke();
    g.fillStyle = '#c93a2a'; g.strokeStyle = '#14171b'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(8, 24, 14, 14, 3); g.fill(); g.stroke();   // discharge chute
    g.save(); g.beginPath(); g.roundRect(18, 6, 94, 9, [10, 10, 0, 0]); g.clip(); g.fillStyle = '#f2c230'; g.fillRect(18, 6, 94, 9); g.fillStyle = '#17171a';
    for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(18 + i * 10, 15); g.lineTo(28 + i * 10, 15); g.lineTo(36 + i * 10, 6); g.lineTo(26 + i * 10, 6); g.closePath(); g.fill(); } g.restore();
    g.strokeStyle = '#14171b'; g.lineWidth = 2.4; g.beginPath(); g.roundRect(18, 6, 94, 42, 10); g.stroke();
    for (const x of [43, 87]) { g.fillStyle = '#1b1f24'; g.beginPath(); g.arc(x, 31, 14, 0, TAU); g.fill(); g.strokeStyle = '#8a929c'; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(x, 31, 9.5, 0, TAU); g.stroke(); }
    g.fillStyle = '#ffe9a0'; for (const x of [52, 78]) { g.beginPath(); g.arc(x, 51, 3, 0, TAU); g.fill(); }
  });
}
HZ.mower = {
  label: 'Runaway Mower', tip: 'A glowing lane at the bottom means a mower is about to roar up it. Step out of the lane.',
  w: 1, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const tel = Math.max(.85, 1.25 - .09 * dif), v = 540 + 55 * dif, mk = (x, extra) => addHaz('mower', { fixed: true, x, y: H + 140, tel: tel + extra, v, clip: [], dmg: dif > 3.4 ? 3 : 2, launched: false, margin: 0 });
    let x = clamp(s.px + hzaRand(-70, 70), 56, W - 56);
    mk(x, 0);
    if (dif > 3) { const x2 = x < W / 2 ? x + hzaRand(235, 290) : x - hzaRand(235, 290); mk(clamp(x2, 56, W - 56), .55); }
  },
  update(h, s, dt) {
    if (h.age < h.tel) return;
    h.y -= h.v * dt;
    if (hitRect(h.x - 44, h.y + 6, 88, 42) || hitRect(h.x - 37, h.y + 40, 74, 62)) damagePlayer(h.dmg, h.x, h.y);
    if (h.clip.length < 40 && h.y < H + 20) for (let k = 0; k < 2; k++) h.clip.push({ x: h.x - 44, y: h.y + 28, vx: -hzaRand(60, 200), vy: hzaRand(-60, 120), t: 0, c: Math.random() * 3 | 0 });
    for (const c of h.clip) { c.x += c.vx * dt; c.y += c.vy * dt; c.t += dt; }
    h.clip = h.clip.filter(c => c.t < .6);
    if (h.y < -150) h.dead = true;
  },
  drawOver(h, t) {
    const launched = h.age >= h.tel;
    if (!launched) {
      const k = h.age / h.tel, pul = .5 + .5 * Math.sin(t * 18), top = H - 330 * (.4 + .6 * k);
      const g = ctx.createLinearGradient(0, H, 0, 0); g.addColorStop(0, `rgba(255,70,30,${.18 + .22 * k})`); g.addColorStop(.35, `rgba(255,70,30,${.1 + .1 * k})`); g.addColorStop(1, 'rgba(255,70,30,.03)');
      ctx.fillStyle = g; ctx.fillRect(h.x - 46, 0, 92, H);
      ctx.save(); ctx.beginPath(); ctx.rect(h.x - 46, top, 92, H - top); ctx.clip();
      ctx.fillStyle = `rgba(255,205,40,${.22 + .3 * pul * k})`; for (let i = -2; i < 24; i++) { const yy = H - i * 30 + hzaMod(t * 90, 30); ctx.beginPath(); ctx.moveTo(h.x - 46, yy); ctx.lineTo(h.x + 46, yy - 46); ctx.lineTo(h.x + 46, yy - 30); ctx.lineTo(h.x - 46, yy + 16); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = `rgba(255,${(120 + 100 * pul) | 0},50,${.55 + .4 * k})`; ctx.lineWidth = 2.5; ctx.setLineDash([14, 9]); ctx.lineDashOffset = -t * 70; ctx.beginPath(); ctx.moveTo(h.x - 46, top); ctx.lineTo(h.x - 46, H); ctx.moveTo(h.x + 46, top); ctx.lineTo(h.x + 46, H); ctx.stroke(); ctx.setLineDash([]);
      for (let k2 = 0; k2 < 3; k2++) { const yy = H - 40 - hzaMod(t * 120 + k2 * 70, 210); ctx.strokeStyle = `rgba(255,240,170,${.85 * (1 - (H - yy) / 260)})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(h.x - 22, yy + 14); ctx.lineTo(h.x, yy - 6); ctx.lineTo(h.x + 22, yy + 14); ctx.stroke(); }
      if (k > .55) { const e = (k - .55) / .45; ctx.fillStyle = `rgba(120,120,120,${.4 * e})`; for (let i = 0; i < 5; i++) { circ(h.x - 20 + i * 10 + Math.sin(t * 20 + i) * 3, H - 6 - hzaMod(t * 50 + i * 20, 40), 8 * e + i % 2 * 3); ctx.fill(); } }
      return;
    }
    if (h.y > H + 10) return;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(h.x + 8, h.y + 74, 52, 46); ctx.fill();
    ctx.fillStyle = 'rgba(120,200,70,.9)'; for (const c of h.clip) { ctx.globalAlpha = 1 - c.t / .6; ell(c.x, c.y, 3.2, 1.3, c.t * 9 + c.c); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.drawImage(mowerSprite(), h.x - 65, h.y);
    for (const bx of [-22, 22]) { ctx.save(); ctx.translate(h.x + bx, h.y + 31); ctx.fillStyle = 'rgba(200,210,220,.22)'; circ(0, 0, 12.5); ctx.fill(); ctx.rotate(t * 52 + bx); ctx.fillStyle = '#e4eaf0'; ctx.strokeStyle = '#3a4048'; ctx.lineWidth = 1; for (let k = 0; k < 3; k++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(12, -4); ctx.lineTo(12.5, 1); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#555c66'; circ(0, 0, 3); ctx.fill(); ctx.restore(); }
    for (let i = 0; i < 4; i++) { const u = hzaMod(t * 3 + i * .25, 1); ctx.fillStyle = `rgba(110,110,115,${.45 * (1 - u)})`; circ(h.x + 12 + Math.sin(i * 5 + t * 8) * 4, h.y + 108 + u * 40, 4 + u * 9); ctx.fill(); }
  }
};

// ---------------------------------------------------------------- BEACH: surge
HZ.surge = {
  label: 'Tidal Surge', tip: 'A wave rolls across the shore: the foam front shoves hard and the wash slows you.',
  w: 1.1, max: 1, minDif: 0, gap: 1,
  spawn(s, dif) {
    const dir = Math.random() < .5 ? -1 : 1, vw = 235 + 28 * dif, ext = 108 + 9 * dif, y0 = -ext - 40, distx = dir > 0 ? s.px + 60 : W + 60 - s.px;
    addHaz('surge', { dir, vw, ext, tail: 190, bulge: 56, y: y0, T0: 99, distx, xf: 0, wet: 0, margin: 260, seed: Math.random() * 50, jit: hzaRand(-.25, .25) });
  },
  front(h, u) { return h.xf + h.dir * h.bulge * (1 - u * u); },
  update(h, s, dt) {
    if (h.T0 === 99 && h.age >= 1.1 && h.y >= 670 - Math.max(220, s.speed) * (h.distx / h.vw + h.jit)) h.T0 = h.age;
    const run = Math.max(0, h.age - h.T0);
    h.xf = (h.dir > 0 ? -70 : W + 70) + h.dir * h.vw * run;
    if (h.dir * (h.xf - (h.dir > 0 ? W : 0)) > h.tail + 80) h.dead = true;
    if (run <= 0) return;
    const u = (s.py - h.y) / h.ext; if (Math.abs(u) >= 1) return;
    const q = h.dir * (s.px - HZ.surge.front(h, u)), back = h.tail * (1 - Math.pow(Math.abs(u), 4));
    if (q <= 0 && q >= -back) {
      const edge = 1 - Math.pow(Math.abs(u), 3), crest = q > -75;
      s.fx.push += h.dir * (crest ? 430 : 210) * edge; s.fx.speed *= 1 - .22 * edge;
    }
  },
  drawUnder(h, t) {
    const run = h.age - h.T0, d = h.dir;
    // wet sand left behind by the wash (and the pull-back before it)
    const e0 = d > 0 ? 0 : W, e1 = clamp(h.xf - d * h.tail * .6, 0, W), far = d > 0 ? Math.max(0, e1) : Math.min(W, e1);
    const pre = clamp(h.age / 1.1, 0, 1), wa = run > 0 ? .2 : .26 * pre;
    const wx = run > 0 ? (d > 0 ? 0 : far) : (d > 0 ? 0 : W - 90 * pre), ww = run > 0 ? Math.abs(far - e0) : 90 * pre;
    if (ww > 1) { const g = ctx.createLinearGradient(d > 0 ? wx : wx + ww, 0, d > 0 ? wx + ww : wx, 0); g.addColorStop(0, `rgba(60,45,25,${wa})`); g.addColorStop(1, `rgba(60,45,25,${wa * .4})`); ctx.fillStyle = g; ctx.fillRect(wx, h.y - h.ext * .92, ww, h.ext * 1.84); }
    if (run <= 0) { // warning: dashed lane, swell chevrons from the shore edge
      const a = (.35 + .5 * Math.sin(t * 9) * .5) * pre + .15; ctx.strokeStyle = `rgba(255,120,60,${a})`; ctx.lineWidth = 2; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.moveTo(0, h.y - h.ext); ctx.lineTo(W, h.y - h.ext); ctx.moveTo(0, h.y + h.ext); ctx.lineTo(W, h.y + h.ext); ctx.stroke(); ctx.setLineDash([]);
    }
  },
  drawOver(h, t) {
    const run = h.age - h.T0, d = h.dir, ext = h.ext;
    if (run <= 0) {
      const k = clamp(h.age / 1.1, 0, 1), ex = d > 0 ? 0 : W;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const ph = hzaMod(t * 1.6 - i * .22, 1), xx = ex + d * (24 + i * 24 + ph * 30), yy = h.y - ext * .66 + j * ext * .44; ctx.strokeStyle = `rgba(190,245,255,${.85 * Math.sin(ph * Math.PI) * (.4 + .6 * k)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xx - d * 9, yy - 12); ctx.lineTo(xx + d * 5, yy); ctx.lineTo(xx - d * 9, yy + 12); ctx.stroke(); }
      const g = ctx.createLinearGradient(ex, 0, ex + d * 70, 0); g.addColorStop(0, `rgba(190,240,255,${.45 * k})`); g.addColorStop(1, 'rgba(190,240,255,0)'); ctx.fillStyle = g; ctx.fillRect(d > 0 ? 0 : W - 70, h.y - ext, 70, ext * 2);
      return;
    }
    const N = 22, fx = [], bx = [];
    for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N; fx.push([HZ.surge.front(h, u), h.y + u * ext * .98, u]); bx.push([h.xf - d * h.tail * (1 - Math.pow(Math.abs(u), 4)) + d * h.bulge * (1 - u * u) * .4, h.y + u * ext * .98]); }
    const path = () => { ctx.beginPath(); ctx.moveTo(fx[0][0], fx[0][1]); for (const p of fx) ctx.lineTo(p[0], p[1]); for (let i = N; i >= 0; i--) ctx.lineTo(bx[i][0], bx[i][1]); ctx.closePath(); };
    ctx.fillStyle = 'rgba(0,30,40,.2)'; ctx.save(); ctx.translate(7, 8); path(); ctx.fill(); ctx.restore();
    const g = ctx.createLinearGradient(h.xf + d * h.bulge, 0, h.xf - d * h.tail, 0); g.addColorStop(0, 'rgba(210,250,255,.88)'); g.addColorStop(.18, 'rgba(70,200,210,.78)'); g.addColorStop(.6, 'rgba(30,150,185,.55)'); g.addColorStop(1, 'rgba(30,150,185,.25)');
    ctx.fillStyle = g; path(); ctx.fill();
    ctx.save(); path(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    for (let k = 1; k < 5; k++) { ctx.beginPath(); for (let i = 0; i <= N; i++) { const u = fx[i][2], x = fx[i][0] - d * (k * 36 + 6 * Math.sin(t * 3 + u * 5 + k)); if (i) ctx.lineTo(x, fx[i][1]); else ctx.moveTo(x, fx[i][1]); } ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 26; i++) { const u = hzaF(i + h.seed) * 2 - 1, back = hzaF(i * 3 + h.seed) * h.tail * (1 - Math.pow(Math.abs(u), 4)); circ(HZ.surge.front(h, u) - d * (30 + back), h.y + u * ext * .9, 1.5 + 2 * hzaF(i * 7)); ctx.fill(); }
    ctx.restore();
    // foam lace on the crest
    for (let i = 0; i <= N * 2; i++) { const u = -1 + i / N, fxx = HZ.surge.front(h, u) + d * Math.sin(t * 6 + i) * 2, fyy = h.y + u * ext * .98, r = 5 + 4 * hzaF(i + h.seed); ctx.fillStyle = `rgba(255,255,255,${.8 - .25 * Math.abs(u)})`; circ(fxx - d * r * .5, fyy, r); ctx.fill(); if (i % 2) { circ(fxx - d * (r + 8), fyy + 3, r * .6); ctx.fill(); } }
    ctx.strokeStyle = 'rgba(255,170,70,.0)';
  }
};

// ---------------------------------------------------------------- BEACH: crabs
function crabsDraw(x, y, dir, t, ph, open) {
  ctx.save(); ctx.translate(x, y);
  const sw = Math.sin(ph) * 3;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(5, 9, 18, 8); ctx.fill();
  ctx.strokeStyle = '#7a2012'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) { const yy = -2 + i * 4.2, w = Math.sin(ph + i * 1.6 + (sg > 0 ? 0 : Math.PI)) * 3; ctx.beginPath(); ctx.moveTo(sg * 8, yy); ctx.lineTo(sg * (16 + w), yy + 2 + (i - 1.5) * 1.5); ctx.lineTo(sg * (21 + w), yy + 7 + i); ctx.stroke(); }
  ctx.lineCap = 'butt';
  // claws on stalks, raised forward (up)
  for (const sg of [-1, 1]) {
    const a = open * (sg > 0 ? 1 : .6), ax = sg * 17, ay = -9 + sw * sg * .4;
    ctx.strokeStyle = '#a33a1e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sg * 9, -4); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.save(); ctx.translate(ax, ay - 2); ctx.rotate(sg * .25); ctx.fillStyle = '#e0502a'; ctx.strokeStyle = '#5a140a'; ctx.lineWidth = 1.6;
    ell(0, -6, 6.2, 8.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c53a1c'; ctx.beginPath(); ctx.moveTo(-1.5, -12); ctx.lineTo(-5 - a * 4, -19); ctx.lineTo(-1.5, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1.5, -12); ctx.lineTo(5 + a * 4, -19); ctx.lineTo(1.5, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,160,.5)'; ell(-2, -8, 2, 4); ctx.fill(); ctx.restore();
  }
  const g = ctx.createRadialGradient(-4, -3, 1, 0, 0, 17); g.addColorStop(0, '#ff8f5a'); g.addColorStop(.5, '#e0502a'); g.addColorStop(1, '#8a2411');
  ctx.fillStyle = g; ctx.strokeStyle = '#4a1008'; ctx.lineWidth = 2; ell(0, 1, 15, 11); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,150,.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 1, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(0, 9); ctx.lineTo(5, 5); ctx.stroke();
  for (const sg of [-1, 1]) { ctx.strokeStyle = '#7a2012'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sg * 4, -8); ctx.lineTo(sg * 5, -13); ctx.stroke(); ctx.fillStyle = '#fff'; circ(sg * 5, -14, 2.5); ctx.fill(); ctx.fillStyle = '#111'; circ(sg * 5, -14.5, 1.2); ctx.fill(); }
  ctx.restore();
}
HZ.crabs = {
  label: 'Sand Crabs', tip: 'Bubbling mounds and a dashed lane mean a crab will burst out and scuttle sideways. Stay out of its lane.',
  w: 1, max: 1, minDif: 0, gap: 1,
  spawn(s, dif) {
    const n = 2 + Math.floor(dif * .6), tel = Math.max(.85, 1.3 - .09 * dif), ms = [], dd = Math.random() < .5 ? -1 : 1;
    for (let i = 0; i < n; i++) ms.push({ x: (i + .5) * W / n + hzaRand(-24, 24), yo: hzaRand(-10, 10), dir: Math.random() < .3 ? -dd : dd, sp: (165 + 22 * dif) * hzaRand(.92, 1.1), st: 0, cx: 0, ph: Math.random() * 6, seed: Math.random() * 99, tOut: 0, open: 0 });
    addHaz('crabs', { x: 240, y: -140, ms, n, tel, tTrig: -1, margin: 160 });
  },
  update(h, s, dt, dy) {
    if (h.tTrig < 0 && h.age > .4 && h.y >= 670 - Math.max(220, s.speed) * (h.tel + .6)) h.tTrig = h.age;
    let alive = 0;
    h.ms.forEach((m, i) => {
      if (m.st === 0 && h.tTrig >= 0 && h.age - h.tTrig >= h.tel + i * .26) { m.st = 1; m.cx = m.x; m.tOut = h.age; }
      if (m.st === 1) {
        m.cx += m.dir * m.sp * dt; m.ph += m.sp * dt * .22; m.open = .5 + .5 * Math.sin(h.age * 9 + i);
        if (hitCircle(m.cx, h.y + m.yo - 1, 14)) damagePlayer(h.n > 3 && s.dist > 1e5 ? 2 : 1, m.cx, h.y);
        if (m.cx < -50 || m.cx > W + 50) m.st = 2;
      }
      if (m.st < 2) alive++;
    });
    if (!alive && h.tTrig >= 0) h.dead = true;
  },
  drawUnder(h, t) {
    h.ms.forEach((m, i) => {
      const y = h.y + m.yo, pre = h.tTrig < 0 ? 0 : clamp((h.age - h.tTrig - i * .26) / h.tel, 0, 1);
      if (m.st === 0 && pre > 0) { // the lane the crab will run along
        const a = ss(0, .3, pre) * (.18 + .3 * pre), x0 = m.dir > 0 ? m.x : 0, x1 = m.dir > 0 ? W : m.x;
        ctx.fillStyle = `rgba(255,100,40,${a * .6})`; ctx.fillRect(x0, y - 20, x1 - x0, 40);
        ctx.strokeStyle = `rgba(255,150,60,${a * 2})`; ctx.lineWidth = 1.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 50; ctx.beginPath(); ctx.moveTo(x0, y - 20); ctx.lineTo(x1, y - 20); ctx.moveTo(x0, y + 20); ctx.lineTo(x1, y + 20); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(255,220,150,${.8 * a * 2})`; ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) { const xx = m.x + m.dir * (40 + hzaMod(k * 50 + t * 120, 200)) ; if (xx < 0 || xx > W) continue; ctx.beginPath(); ctx.moveTo(xx - m.dir * 8, y - 12); ctx.lineTo(xx + m.dir * 4, y); ctx.lineTo(xx - m.dir * 8, y + 12); ctx.stroke(); }
      }
      // sand mound, or the hole it left
      const R = 24;
      if (m.st === 0) {
        const sh = pre > .6 ? Math.sin(t * 60 + i) * 1.6 * (pre - .6) / .4 : 0, cx = m.x + sh, g = ctx.createRadialGradient(cx - 7, y - 8, 2, cx, y, R + 6);
        g.addColorStop(0, '#f6e4b4'); g.addColorStop(.55, '#d4b574'); g.addColorStop(1, '#9a7a42');
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ell(cx + 6, y + 8, R + 3, R * .65); ctx.fill();
        ctx.fillStyle = 'rgba(95,62,24,.45)'; circ(cx, y, R + 6); ctx.fill();
        ctx.fillStyle = g; ctx.strokeStyle = 'rgba(60,36,10,.85)'; ctx.lineWidth = 2; circ(cx, y, R); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,245,210,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, y, R - 3, Math.PI * .95, Math.PI * 1.55); ctx.stroke();
        ctx.fillStyle = `rgba(35,20,6,${.2 + .7 * pre})`; circ(cx, y, 4 + 11 * pre); ctx.fill();
        if (pre > 0) for (let b = 0; b < 8; b++) { const u = hzaMod(t * 1.8 + hzaF(b + m.seed), 1), an = hzaF(b * 2 + m.seed) * TAU, rr = 6 + 22 * hzaF(b + 5) ; ctx.strokeStyle = `rgba(255,250,230,${.8 * (1 - u)})`; ctx.lineWidth = 1.4; circ(cx + Math.cos(an) * rr, y + Math.sin(an) * rr * .8 - u * 6, 1.5 + 4 * u); ctx.stroke(); }
        if (pre > .55) hzaDash(cx, y, R + 10 + 3 * Math.sin(t * 20), `rgba(255,${(90 + 80 * Math.sin(t * 16)) | 0},40,${(pre - .55) / .45 * .9})`, 2.4, [6, 5], -t * 30);
      } else {
        const a = 1 - ss(.6, 2.8, h.age - m.tOut); if (a > 0) { ctx.fillStyle = `rgba(120,92,50,${.8 * a})`; circ(m.x, y, 21); ctx.fill(); ctx.fillStyle = `rgba(25,14,4,${.85 * a})`; circ(m.x, y, 13); ctx.fill(); ctx.strokeStyle = `rgba(250,225,170,${.5 * a})`; ctx.lineWidth = 2; circ(m.x - 1, y - 1, 21); ctx.stroke(); }
      }
    });
  },
  drawOver(h, t) {
    h.ms.forEach((m, i) => { if (m.st !== 1) return; const u = h.age - m.tOut, y = h.y + m.yo;
      if (u < .5) { const e = u / .5; ctx.fillStyle = `rgba(215,185,125,${.7 * (1 - e)})`; for (let k = 0; k < 10; k++) { const an = k / 10 * TAU + m.seed, d = 8 + e * 34; circ(m.cx + Math.cos(an) * d, y + Math.sin(an) * d * .7 - e * 10, 2.6 * (1 - e) + 1); ctx.fill(); } }
      crabsDraw(m.cx, y, m.dir, t, m.ph, m.open);
    });
  }
};

// ---------------------------------------------------------------- MOUNTAINS: rockslide
function rockSprite(k) {
  return hzaSprite('rock' + k, 100, 100, (g) => {
    const r = hzaRnd(31 + k * 17), n = 11, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, rad = 40 * (.8 + .22 * r()); pts.push([50 + Math.cos(a) * rad, 50 + Math.sin(a) * rad]); }
    g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
    const rg = g.createRadialGradient(36, 34, 4, 50, 50, 48); rg.addColorStop(0, '#cbc3b4'); rg.addColorStop(.55, '#8c8478'); rg.addColorStop(1, '#4a443c');
    path(); g.fillStyle = rg; g.fill();
    for (let i = 0; i < n; i++) { const a0 = pts[i], a1 = pts[(i + 1) % n], an = (i + .5) / n * TAU, lit = Math.cos(an + Math.PI * .75); g.fillStyle = lit > 0 ? `rgba(255,248,230,${.2 * lit})` : `rgba(10,6,0,${.3 * -lit})`; g.beginPath(); g.moveTo(44, 43); g.lineTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(25,20,15,.65)'; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { const a = r() * TAU; g.beginPath(); g.moveTo(50 + Math.cos(a) * 8, 50 + Math.sin(a) * 8); g.lineTo(50 + Math.cos(a + .2) * 24, 50 + Math.sin(a + .2) * 24); g.lineTo(50 + Math.cos(a) * 36, 50 + Math.sin(a) * 36); g.stroke(); }
    g.fillStyle = 'rgba(110,130,70,.5)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(30 + r() * 40, 30 + r() * 40, 2 + r() * 3, 0, TAU); g.fill(); }
    path(); g.strokeStyle = '#1d1913'; g.lineWidth = 3; g.stroke();
  });
}
HZ.rockslide = {
  label: 'Rockslide', tip: 'Boulders bounce down the slope; targets mark where each one lands. Passing under one in mid-air is safe.',
  w: 1.1, max: 1, minDif: 0, gap: 1.05,
  spawn(s, dif) {
    const side = Math.random() < .5 ? -1 : 1, n = 3 + Math.floor(dif * .85), bs = [];
    for (let i = 0; i < n; i++) {
      const big = dif > 3 && i % 3 === 1, P = hzaRand(.88, 1.02);
      bs.push({ te: 1.2 + i * .34, x0: side > 0 ? hzaRand(20, 230) : hzaRand(250, 460), vx: side * hzaRand(55, 150) * (1 + .05 * dif), vy: hzaRand(90, 160), P, r: big ? 33 : hzaRand(20, 27), A: 62 + hzaRand(0, 22), k: i % 3, fq: 0, gone: false, rot: Math.random() * TAU, sp: hzaRand(-5, 5) });
    }
    addHaz('rockslide', { x: 240, y: -130, bs, cr: [], dmg: dif > 3.6 ? 3 : 2, margin: 400 });
  },
  pos(h, b, u) { const q = u / b.P + .45, ht = b.A * Math.abs(Math.sin(Math.PI * q)); return { x: b.x0 + b.vx * u, y: h.y + b.vy * u, ht, q }; },
  update(h, s, dt, dy) {
    let live = 0;
    for (const c of h.cr) c.t += dt;
    h.cr = h.cr.filter(c => c.t < 3.2);
    for (const b of h.bs) {
      if (b.gone) continue;
      const u = h.age - b.te; if (u < 0) { live++; continue; }
      const p = HZ.rockslide.pos(h, b, u);
      if (p.x < -70 || p.x > W + 70 || p.y > H + 90) { b.gone = true; continue; }
      live++;
      if (Math.floor(p.q) > b.fq) { b.fq = Math.floor(p.q); h.cr.push({ x: p.x, o: p.y - h.y, t: 0, r: b.r }); }
      if (p.ht < 13 && hitCircle(p.x, p.y, b.r * .9)) damagePlayer(b.r > 24 ? h.dmg : Math.min(h.dmg, 2), p.x, p.y);
    }
    if (!live && !h.cr.length) h.dead = true;
  },
  drawUnder(h, t) {
    for (const c of h.cr) { const a = 1 - ss(1.6, 3.2, c.t), y = h.y + c.o; ctx.fillStyle = `rgba(30,22,14,${.55 * a})`; ell(c.x, y, c.r * 1.1, c.r * .85); ctx.fill(); ctx.strokeStyle = `rgba(20,14,8,${.5 * a})`; ctx.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + c.x; ctx.beginPath(); ctx.moveTo(c.x + Math.cos(an) * c.r * .8, y + Math.sin(an) * c.r * .6); ctx.lineTo(c.x + Math.cos(an + .1) * c.r * 1.6, y + Math.sin(an + .1) * c.r * 1.2); ctx.stroke(); } }
    // crumbling source line and upcoming landing marks
    for (const b of h.bs) {
      if (b.gone) continue;
      const u = h.age - b.te;
      if (u < .45) { const a = u < 0 ? clamp(1 + u / 1.2, .2, 1) : 1 - u / .45; ctx.fillStyle = `rgba(120,100,78,${.4 * a})`; ell(b.x0, h.y - 6, 30, 14); ctx.fill(); ctx.fillStyle = `rgba(55,44,32,${.9 * a})`; for (let i = 0; i < 5; i++) { circ(b.x0 - 18 + i * 9 + Math.sin(t * 7 + i) * 2, h.y - 2 + hzaMod(t * 90 + i * 31, 40), 1.8 + (i % 2)); ctx.fill(); } }
      const uu = Math.max(u, -2), q = uu / b.P + .45; let m = Math.floor(q) + 1; if (u < 0) m = 1; const uc = (m - .45) * b.P, tt = uc - u;
      if (tt < .95 && tt > -.05) {
        const f = clamp(tt / .95, 0, 1), mx = b.x0 + b.vx * uc, my = h.y + b.vy * uc, R = b.r;
        ctx.fillStyle = `rgba(255,70,30,${.12 + .28 * (1 - f)})`; circ(mx, my, R * .95); ctx.fill();
        hzaDash(mx, my, R * (1 + .9 * f), `rgba(255,${(110 + 80 * (1 - f)) | 0},50,${.45 + .5 * (1 - f)})`, 2.4, [7, 5], -t * 40);
        hzaDash(mx, my, R, 'rgba(255,210,120,.8)', 1.5, [], 0);
        ctx.strokeStyle = `rgba(255,230,170,${.6 * (1 - f)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx - R * .5, my - R * .5); ctx.lineTo(mx + R * .5, my + R * .5); ctx.moveTo(mx + R * .5, my - R * .5); ctx.lineTo(mx - R * .5, my + R * .5); ctx.stroke();
      }
    }
  },
  drawOver(h, t) {
    for (const b of h.bs) {
      if (b.gone) continue; const u = h.age - b.te; if (u < 0) continue;
      const p = HZ.rockslide.pos(h, b, u); if (p.y < -90 || p.y > H + 90) continue;
      const hh = p.ht, sc = b.r / 40 * 2 * (1 + hh * .004) * .5 * 1.0;
      ctx.fillStyle = `rgba(0,0,0,${.32 - Math.min(.16, hh * .0023)})`; ell(p.x + 5 + hh * .1, p.y + 7, b.r * (1.05 - hh * .002), b.r * .78); ctx.fill();
      ctx.save(); ctx.translate(p.x, p.y - hh); ctx.rotate(b.rot + u * b.sp); const z = (b.r * 2.2 / 100) * (1 + hh * .0035); ctx.scale(z, z); ctx.drawImage(rockSprite(b.k), -50, -50); ctx.restore();
    }
    for (const c of h.cr) { if (c.t > .55) continue; const e = c.t / .55, y = h.y + c.o; ctx.fillStyle = `rgba(170,150,120,${.5 * (1 - e)})`; for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + c.x, d = c.r * (.6 + e * 1.4); circ(c.x + Math.cos(an) * d, y + Math.sin(an) * d * .8 - e * 8, 6 + 9 * e); ctx.fill(); } }
  }
};

// ---------------------------------------------------------------- MOUNTAINS: pinch
function pinchTex() {
  return hzaSprite('pinchtex', 128, 128, (g) => {
    const r = hzaRnd(5); g.fillStyle = '#5b6372'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) { const x = r() * 128, y = r() * 128, rad = 5 + r() * 16, c = 90 + r() * 70 | 0; for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { g.fillStyle = `rgba(${c - 10},${c - 2},${c + 16},.16)`; g.beginPath(); g.ellipse(x + ox, y + oy, rad, rad * .7, r() * 3, 0, TAU); g.fill(); } }
    g.lineWidth = 1.3; for (let i = 0; i < 10; i++) { let x = r() * 128, y = r() * 128; g.strokeStyle = 'rgba(30,24,18,.5)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 30; y += r() * 20; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,240,.1)' : 'rgba(0,0,0,.14)'; g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
  });
}
HZ.pinch = {
  label: 'Closing Cliffs', tip: 'The cliff walls breathe in and out. Stay near the middle when they close; it never gets narrower than 150px.',
  w: 1, max: 1, minDif: .3, gap: 1.15,
  spawn(s, dif) { addHaz('pinch', { x: hzaRand(205, 275), y: -60, L: 780 + 70 * dif, T: 3.7 - .36 * dif, half: 94 - 3 * Math.min(dif, 4), margin: 160, b: 0, cl: 0, grit: [] }); },
  env(h, w) { return ss(0, 150, w) * ss(0, 150, h.L - w); },
  edge(h, y, side) {   // x of the inner face of the wall at screen y
    const w = h.y - y;  // distance above the front of the stretch (0 at h.y, up to L)
    const e = HZ.pinch.env(h, w), half = hzaLerp(300, hzaLerp(228, h.half, h.b), e), n = 6 * Math.sin(w * .07 + 1) + 4 * Math.sin(w * .19 + 2.3);
    const c = h.x + 18 * Math.sin(w * .004 + h.age * .15) * e;
    return side < 0 ? c - half + n : c + half + n * .8;
  },
  update(h, s, dt, dy) {
    const k = h.age / h.T, nb = .5 * (1 - Math.cos(TAU * k)); h.cl = dt > 0 ? clamp((nb - h.b) / dt * h.T / Math.PI, -1, 1) : 0; h.b = nb;
    if (s.py > h.y || s.py < h.y - h.L) { if (h.y - h.L > H + 30) h.dead = true; return; }
    const l = HZ.pinch.edge(h, s.py, -1), r = HZ.pinch.edge(h, s.py, 1), pad = s.r * .85;
    let target = null;
    if (s.px - pad < l) target = l + pad + 2; else if (s.px + pad > r) target = r - pad - 2;
    if (target !== null) { damagePlayer(1, s.px, s.py); s.px += (target - s.px) * Math.min(1, dt * 9); s.vx = 0; }
    if (h.grit.length < 30 && h.cl > .2 && Math.random() < .5) { const sd = Math.random() < .5 ? -1 : 1, yy = clamp(h.y - hzaRand(60, h.L - 60), 0, H); h.grit.push({ x: HZ.pinch.edge(h, yy, sd) + sd * 4, y: yy, vx: -sd * hzaRand(10, 40), vy: hzaRand(30, 90), t: 0 }); }
    for (const g of h.grit) { g.t += dt; g.x += g.vx * dt; g.y += g.vy * dt + dy; }
    h.grit = h.grit.filter(g => g.t < .8);
  },
  drawUnder(h, t) {   // the cliffs cast their shadow onto the floor
    const y0 = Math.max(-20, h.y - h.L), y1 = Math.min(H + 20, h.y);
    if (y1 <= y0) return;
    ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.beginPath(); ctx.moveTo(HZ.pinch.edge(h, y0, -1), y0);
    for (let y = y0; y <= y1; y += 14) ctx.lineTo(HZ.pinch.edge(h, y, -1) + 15, y + 6);
    for (let y = y1; y >= y0; y -= 14) ctx.lineTo(HZ.pinch.edge(h, y, -1), y); ctx.closePath(); ctx.fill();
  },
  drawOver(h, t) {
    const y0 = Math.max(-30, h.y - h.L), y1 = Math.min(H + 30, h.y);
    if (y1 <= y0) return;
    const tex = ctx.createPattern(pinchTex(), 'repeat'), danger = clamp(h.cl, 0, 1);
    for (const sd of [-1, 1]) {
      const out = sd < 0 ? -40 : W + 40, ptsIn = [];
      for (let y = y0; y <= y1 + 14; y += 12) ptsIn.push([HZ.pinch.edge(h, Math.min(y, y1), sd), Math.min(y, y1)]);
      const path = (dx) => { ctx.beginPath(); ctx.moveTo(out, y0); for (const p of ptsIn) ctx.lineTo(p[0] + dx, p[1]); ctx.lineTo(out, y1); ctx.closePath(); };
      // cliff face: a darker band beyond the rim
      ctx.fillStyle = '#2b251e'; path(-sd * 9); ctx.fill();
      ctx.save(); path(0); ctx.clip(); ctx.fillStyle = tex; ctx.save(); ctx.translate(0, hzaMod(h.y, 128)); ctx.fillRect(-60, -160, W + 120, H + 320); ctx.restore();
      const gr = ctx.createLinearGradient(sd < 0 ? 0 : W, 0, sd < 0 ? W : 0, 0); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, y0, W, y1 - y0);
      // boulders and scree
      for (let i = 0; i < 26; i++) { const wy = hzaF(i * 3.3 + sd) * h.L, yy = h.y - wy; if (yy < -20 || yy > H + 20) continue; const ex = HZ.pinch.edge(h, yy, sd), off = 14 + hzaF(i + 8) * 70, rr = 5 + hzaF(i * 1.7) * 11, xx = ex + sd * off * -1 * -1; ctx.fillStyle = 'rgba(0,0,0,.28)'; ell(xx + 3, yy + 4, rr, rr * .8); ctx.fill(); ctx.fillStyle = '#8a8277'; ctx.strokeStyle = '#26211b'; ctx.lineWidth = 1.4; ell(xx, yy, rr, rr * .85, i); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,240,.25)'; ell(xx - rr * .3, yy - rr * .3, rr * .45, rr * .3, i); ctx.fill(); }
      ctx.restore();
      // lit rim, hot cracks when closing
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#17130e'; ctx.lineWidth = 4; ctx.beginPath(); ptsIn.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.strokeStyle = sd < 0 ? 'rgba(225,215,195,.55)' : 'rgba(225,215,195,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ptsIn.forEach((p, i) => i ? ctx.lineTo(p[0] - sd * 2.2, p[1] - 1.2) : ctx.moveTo(p[0] - sd * 2.2, p[1] - 1.2)); ctx.stroke();
      if (danger > .02) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,${(90 + 60 * Math.sin(t * 12)) | 0},30,${.55 * danger})`; ctx.lineWidth = 6; ctx.beginPath(); ptsIn.forEach((p, i) => i ? ctx.lineTo(p[0] - sd * 5, p[1]) : ctx.moveTo(p[0] - sd * 5, p[1])); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = `rgba(255,200,120,${.7 * danger})`; ctx.beginPath(); ptsIn.forEach((p, i) => i ? ctx.lineTo(p[0] - sd * 4, p[1]) : ctx.moveTo(p[0] - sd * 4, p[1])); ctx.stroke(); ctx.restore();
      }
    }
    ctx.fillStyle = 'rgba(150,135,115,.9)'; for (const g of h.grit) { ctx.globalAlpha = 1 - g.t / .8; circ(g.x, g.y, 1.6); ctx.fill(); } ctx.globalAlpha = 1;
  }
};

// ---------------------------------------------------------------- DESERT: quicksand
HZ.quicksand = {
  label: 'Quicksand', tip: 'A swirling pit drags you sideways toward its dark core. Keep to the rim or steer hard against it.',
  w: 1.1, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const R = 98 + 8 * dif, mk = (x, y) => addHaz('quicksand', { x, y, R, P: 330 + 60 * dif, spin: Math.random() < .5 ? -1 : 1, act: 0, margin: R + 120, seed: Math.random() * 90 });
    mk(clamp(s.px + hzaRand(-110, 110), R * .5, W - R * .5), -R - 70); if (dif > 3.2) mk(clamp(240 + hzaRand(-150, 150), R * .5, W - R * .5), -R - 70 - 330);
  },
  update(h, s, dt) {
    h.act = ss(.15, 1.3, h.age);
    const dx = h.x - s.px, dy = h.y - s.py, d = Math.hypot(dx, dy);
    if (d < h.R * h.act) {
      const f = 1 - d / (h.R * h.act);
      s.fx.push += Math.sign(dx) * h.P * Math.pow(f, .7) * clamp(Math.abs(dx) / 28, 0, 1) * h.act;
      s.fx.speed *= 1 - .22 * f;
      if (d < 22) damagePlayer(1, h.x, h.y);
    }
  },
  drawUnder(h, t) {
    const R = h.R, A = h.act, x = h.x, y = h.y;
    ctx.save(); ctx.translate(x, y);
    // churned rim
    let g = ctx.createRadialGradient(0, 0, R * .1, 0, 0, R * 1.12);
    g.addColorStop(0, `rgba(30,18,6,${.95 * A})`); g.addColorStop(.35, `rgba(78,52,24,${.85 * A})`); g.addColorStop(.7, `rgba(140,104,54,${.7 * A})`); g.addColorStop(.92, `rgba(210,176,110,${.55 * A})`); g.addColorStop(1, 'rgba(230,200,140,0)');
    ctx.fillStyle = g; circ(0, 0, R * 1.12); ctx.fill();
    // lit upper-left lip, shadowed lower-right lip
    ctx.lineWidth = 5; ctx.strokeStyle = `rgba(255,236,190,${.45 * A})`; ctx.beginPath(); ctx.arc(0, 0, R * .97, Math.PI * .8, Math.PI * 1.55); ctx.stroke();
    ctx.strokeStyle = `rgba(40,24,8,${.45 * A})`; ctx.beginPath(); ctx.arc(0, 0, R * .97, -Math.PI * .2, Math.PI * .55); ctx.stroke();
    // spiral arms dragging inwards
    const sp = h.spin;
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 26; i++) { const u = i / 26, r = R * (.1 + .88 * u), a = arm * Math.PI / 2 + sp * (t * 1.5 + 3.4 * (1 - u) * (1 - u) * 2.2); i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.strokeStyle = `rgba(250,225,165,${.5 * A})`; ctx.lineWidth = 4.5; ctx.stroke(); ctx.strokeStyle = `rgba(20,10,0,${.45 * A})`; ctx.lineWidth = 3; ctx.save(); ctx.translate(2, 3); ctx.stroke(); ctx.restore();
    }
    // grains streaming in
    for (let i = 0; i < 46; i++) { const p = hzaMod(hzaF(i + h.seed) + t * (.28 + .2 * hzaF(i * 2)), 1), r = R * (1 - p * .92), a = hzaF(i * 3.1) * TAU + sp * p * 5; ctx.fillStyle = i % 3 ? `rgba(235,205,140,${.8 * A * (1 - p * .6)})` : `rgba(60,36,12,${.7 * A})`; circ(Math.cos(a) * r, Math.sin(a) * r, 1 + 1.4 * hzaF(i + 4)); ctx.fill(); }
    // the sinking core
    const cp = 1 + .08 * Math.sin(t * 6);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 * cp); g.addColorStop(0, `rgba(0,0,0,${.95 * A})`); g.addColorStop(.6, `rgba(18,9,2,${.85 * A})`); g.addColorStop(1, 'rgba(20,10,2,0)'); ctx.fillStyle = g; circ(0, 0, 30 * cp); ctx.fill();
    hzaDash(0, 0, 22, `rgba(255,90,40,${.5 * A})`, 2, [5, 5], t * 20);
    ctx.restore();
  }
};

// ---------------------------------------------------------------- DESERT: sandstorm
HZ.sandstorm = {
  label: 'Sandstorm', tip: 'A wall of dust blows in: visibility drops and sheets of sand shove you along. Watch the dense bands.',
  w: .9, max: 1, minDif: .5, gap: 1.25,
  spawn(s, dif) { addHaz('sandstorm', { fixed: true, x: 0, y: 0, dir: Math.random() < .5 ? -1 : 1, dur: 5.6 + .6 * dif, dif, e: 0, margin: 0, per: 2.2 }); },
  bands(h) { const out = []; for (let k = 0; k < 8; k++) { const u = h.age - 1.1 - k * h.per; if (u < 0 || u > 2.4) continue; out.push({ x: (h.dir > 0 ? -140 : W + 140) + h.dir * u * 285, u }); } return out; },
  update(h, s, dt) {
    const e = ss(0, 1.5, h.age) * (1 - ss(h.dur - 1.3, h.dur, h.age)); h.e = e;
    s.fx.blind = Math.max(s.fx.blind, Math.min(.88, (.46 + .075 * h.dif) * e)); s.fx.tint = [214, 184, 138];
    let push = h.dir * (60 + 16 * h.dif) * e;
    for (const b of HZ.sandstorm.bands(h)) if (Math.abs(s.px - b.x) < 115) push += h.dir * (230 + 35 * h.dif) * e * (1 - Math.abs(s.px - b.x) / 150);
    s.fx.push += push; s.fx.speed *= 1 - .1 * e;
    if (h.age > h.dur) h.dead = true;
  },
  drawOver(h, t) {
    const e = h.e, d = h.dir; if (e <= 0 && h.age > 2) return;
    // approaching wall of dust on the windward side
    const wa = h.age < 1.6 ? ss(0, .5, h.age) : 1 - ss(h.dur - 1.3, h.dur, h.age) * 0 ;
    const wx = d > 0 ? 0 : W, g = ctx.createLinearGradient(wx, 0, wx + d * 190, 0); g.addColorStop(0, `rgba(190,150,96,${.75 * wa * (h.age < h.dur - 1 ? 1 : 1 - ss(h.dur - 1, h.dur, h.age))})`); g.addColorStop(1, 'rgba(190,150,96,0)'); ctx.fillStyle = g; ctx.fillRect(d > 0 ? 0 : W - 190, 0, 190, H);
    // streaks of blown sand
    ctx.lineCap = 'round';
    for (let i = 0; i < 120; i++) {
      const y = hzaF(i * 1.7) * H, sp = 520 + 700 * hzaF(i * 2.9), L = 50 + 120 * hzaF(i * 3.3), x = hzaMod(hzaF(i * 5.3) * (W + 400) + d * t * sp, W + 400) - 200, yy = y + Math.sin(t * 2 + i) * 6;
      ctx.strokeStyle = i % 3 ? `rgba(255,236,190,${.6 * e})` : `rgba(100,62,24,${.5 * e})`; ctx.lineWidth = 1.4 + 2.4 * hzaF(i + 2); ctx.beginPath(); ctx.moveTo(x - d * L, yy); ctx.lineTo(x, yy + 3 * Math.sin(i)); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    // the dense sheets that carry the real shove
    for (const b of HZ.sandstorm.bands(h)) {
      const a = Math.sin(clamp(b.u / 2.4, 0, 1) * Math.PI) * e, gg = ctx.createLinearGradient(b.x - 150, 0, b.x + 150, 0); gg.addColorStop(0, 'rgba(205,170,115,0)'); gg.addColorStop(.5, `rgba(190,150,95,${.7 * a})`); gg.addColorStop(1, 'rgba(205,170,115,0)');
      ctx.save(); ctx.translate(b.x, H / 2); ctx.transform(1, 0, d * -.25, 1, 0, 0); ctx.translate(-b.x, -H / 2); ctx.fillStyle = gg; ctx.fillRect(b.x - 150, -60, 300, H + 120);
      ctx.strokeStyle = `rgba(255,236,190,${.55 * a})`; ctx.lineWidth = 2; for (let i = 0; i < 18; i++) { const yy = hzaF(i * 4.1) * H, off = (hzaF(i * 7.1) - .5) * 170; ctx.beginPath(); ctx.moveTo(b.x + off - d * 30, yy); ctx.lineTo(b.x + off + d * 30, yy); ctx.stroke(); } ctx.restore();
    }
    if (h.age < 2.8) { const al = 1 - ss(1.6, 2.8, h.age); ctx.fillStyle = `rgba(70,30,0,${.75 * al})`; ctx.beginPath(); ctx.roundRect(W / 2 - 92, 98, 184, 28, 14); ctx.fill(); ctx.fillStyle = `rgba(255,236,190,${al})`; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(d > 0 ? 'SANDSTORM  >>>' : '<<<  SANDSTORM', W / 2, 118); }
  }
};

// ---------------------------------------------------------------- DESERT: mirage
function mirageGem() {
  return hzaSprite('miragegem', 48, 48, (g) => {
    g.translate(24, 24);
    const lg = g.createLinearGradient(-14, -16, 14, 16); lg.addColorStop(0, 'rgba(255,255,245,.6)'); lg.addColorStop(.5, 'rgba(255,238,200,.32)'); lg.addColorStop(1, 'rgba(255,215,160,.22)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, -17); g.lineTo(13, -3); g.lineTo(0, 17); g.lineTo(-13, -3); g.closePath(); g.fill();
    g.setLineDash([5, 3]); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-13, -3); g.lineTo(13, -3); g.moveTo(0, -17); g.lineTo(-4, -3); g.lineTo(0, 17); g.moveTo(0, -17); g.lineTo(4, -3); g.lineTo(0, 17); g.stroke();
  });
}
function mirageTint(col) { return hzaSprite('mgt' + col, 48, 48, (g) => { g.drawImage(mirageGem(), 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 48, 48); }); }
HZ.mirage = {
  label: 'Mirage', tip: 'Shimmering gems are heat-haze decoys: they vanish in a puff when you get close. Real gems do not wobble.',
  w: .9, max: 2, minDif: 0, gap: .9,
  spawn(s, dif) {
    const n = 4 + Math.floor(dif * 1.1), type = Math.random() * 3 | 0, x0 = hzaRand(110, 370), gems = [];
    for (let i = 0; i < n; i++) {
      let ox = 0, oy = -i * 46;
      if (type === 1) ox = (i % 2 ? 1 : -1) * 34; else if (type === 2) ox = Math.sin(i / (n - 1) * Math.PI) * 70 * (x0 > 240 ? -1 : 1) + 0;
      gems.push({ ox, oy, ph: Math.random() * 6, dead: -1 });
    }
    addHaz('mirage', { x: x0, y: -60, gems, margin: 140 });
  },
  update(h, s, dt) {
    let alive = 0;
    for (const g of h.gems) {
      if (g.dead >= 0) { if (h.age - g.dead < .8) alive++; continue; }
      alive++;
      const gx = h.x + g.ox, gy = h.y + g.oy;
      if (Math.hypot(gx - s.px, gy - s.py) < 100) { g.dead = h.age; g.dx = gx; g.dy = gy; }
    }
    if (!alive) h.dead = true;
  },
  drawUnder(h, t, s) {
    for (const g of h.gems) { if (g.dead >= 0) continue; const gx = h.x + g.ox, gy = h.y + g.oy; ctx.fillStyle = 'rgba(255,230,170,.1)'; ell(gx, gy + 14, 20 + 3 * Math.sin(t * 4 + g.ph), 6); ctx.fill(); }
  },
  drawOver(h, t, s) {
    const sp = mirageGem();
    for (const g of h.gems) {
      if (g.dead >= 0) {
        const u = (h.age - g.dead) / .8; if (u > 1) continue; const gx = g.dx, gy = g.dy - u * 18 * 2;
        ctx.save(); ctx.globalAlpha = (1 - u) * .8; ctx.translate(gx, gy); ctx.scale(1 - u * .3, 1 + u * 1.4); ctx.drawImage(sp, -24, -24); ctx.restore();
        ctx.fillStyle = `rgba(240,215,160,${.55 * (1 - u)})`; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + g.ph, d = 6 + u * 34; circ(g.dx + Math.cos(a) * d, g.dy + Math.sin(a) * d * .7 - u * 14, 5 * (1 - u) + 2); ctx.fill(); }
        ctx.strokeStyle = `rgba(255,240,200,${.5 * (1 - u)})`; ctx.lineWidth = 2; circ(g.dx, g.dy, 10 + u * 36); ctx.stroke();
        continue;
      }
      const gx = h.x + g.ox, gy = h.y + g.oy, near = clamp(1 - (Math.hypot(gx - s.px, gy - s.py) - 100) / 200, 0, 1), amp = 1.5 + 4.5 * near, fl = .72 + .2 * Math.sin(t * 7 + g.ph) * (1 + near);
      const bob = Math.sin(t * 2.4 + g.ph) * 2.4, r = 21;
      ctx.save(); ctx.globalAlpha = clamp(fl, .35, .95);
      for (let k = 0; k < 8; k++) { const sy = k * 6; ctx.save(); ctx.beginPath(); ctx.rect(gx - 30, gy + bob - 24 + sy, 60, 6); ctx.clip(); ctx.drawImage(sp, gx - r + Math.sin(t * 9 + k * 1.1 + g.ph) * amp, gy + bob - 24, 48, 48); ctx.restore(); }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + .3 * near; ctx.drawImage(mirageTint('rgb(60,220,255)'), gx - 24 + amp * 1.8, gy + bob - 25, 48, 48); ctx.drawImage(mirageTint('rgb(255,70,190)'), gx - 24 - amp * 1.8, gy + bob - 23, 48, 48);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,240,200,.28)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 3; i++) { const yy = gy + 22 + i * 4; ctx.moveTo(gx - 15, yy); ctx.quadraticCurveTo(gx - 5, yy - 3, gx, yy); ctx.quadraticCurveTo(gx + 5, yy + 3, gx + 15, yy); } ctx.stroke();
    }
  }
};

// ---- B\hz_B.js ----
