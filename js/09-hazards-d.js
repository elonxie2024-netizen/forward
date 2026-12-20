// ===== hz_D: moon (quake, flare), space (comet, well, ribbons), grid (laser, glitch, echo), ashlands (meteor, mines) =====
// Shared helpers (prefixed with a hazard name of this batch).
function quakeRnd(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function quakeSm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
function quakeBounds(o) { let lo = 1e9, hi = -1e9; for (const r of o.rects) { lo = Math.min(lo, r.x); hi = Math.max(hi, r.x + r.w); } return [o.x + lo, o.x + hi]; }
function quakeCrack(x, y, ang, len, seed) {
  ctx.beginPath(); ctx.moveTo(x, y); let a = ang, px = x, py = y; const n = 5;
  for (let i = 1; i <= n; i++) { a += (quakeRnd(seed + i * 3.1) - .5) * 1.3; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; ctx.lineTo(px, py); }
  ctx.stroke();
}
function quakeMark(h, s, dif) {
  const list = s.obstacles.filter(o => !o.vx && !o.beh && o.y + (o.h || 50) > -10 && o.y < H - 10);
  const groups = [];
  for (const o of list) { let g = groups.find(g => Math.abs(g.y - o.y) < 70); if (!g) { g = { y: o.y, os: [] }; groups.push(g); } g.os.push(o); }
  h.items = []; const hard = Math.min(1, dif / 4.5);
  for (const g of groups) {                                   // a whole row moves together, so the gaps inside it survive
    let lo = 1e9, hi = -1e9; for (const o of g.os) { const b = quakeBounds(o); lo = Math.min(lo, b[0]); hi = Math.max(hi, b[1]); }
    const roomL = lo - 6, roomR = W - 6 - hi;
    let dir = Math.random() < .5 ? -1 : 1, amt = 30 + Math.random() * (14 + 26 * hard);
    if ((dir < 0 ? roomL : roomR) < 30) dir = -dir;
    amt = Math.min(amt, dir < 0 ? roomL : roomR); if (amt < 8) continue;
    for (const o of g.os) h.items.push({ o, sh: dir * amt, ap: 0 });
  }
}
HZ.quake = {
  label: 'Moonquake', tip: 'The ground shudders, then every block slides sideways. Dashed outlines show where they land.',
  w: 1, max: 1, minDif: 0, gap: 1,
  spawn(s, dif) { const h = addHaz('quake', { fixed: true, margin: 0, ph: 'warn', pt: 0, left: dif >= 3 ? 2 : 1, dif, items: [] }); quakeMark(h, s, dif); },
  update(h, s, dt) {
    h.pt += dt;
    if (h.ph === 'warn') { if (h.pt >= .9) { h.ph = 'slide'; h.pt = 0; } }
    else if (h.ph === 'slide') {
      const e = quakeSm(h.pt / .4);
      for (const it of h.items) {
        const o = it.o; if (o.y > H + 20) continue;
        const d = it.sh * e - it.ap; if (!d) continue;
        o.x += d;
        if (hitsObstacle(o, s.px, s.py, s.r + 14)) o.x -= d; else it.ap += d;   // never slide onto the ship
      }
      if (h.pt >= .4) { if (h.left > 1) { h.left--; h.ph = 'rest'; } else h.ph = 'fade'; h.pt = 0; }
    } else if (h.ph === 'rest') { if (h.pt >= .35) { quakeMark(h, s, h.dif); h.ph = 'warn'; h.pt = 0; } }
    else if (h.pt > .7) h.dead = true;
  },
  drawUnder(h, t, s) {
    const k = h.ph === 'warn' ? quakeSm(h.pt / .9) : h.ph === 'slide' ? 1 : h.ph === 'fade' ? 1 - h.pt / .7 : .5;
    if (k <= 0.01) return;
    h.items.forEach((it, i) => {
      const o = it.o; if (o.y > H + 20) return;
      const b = quakeBounds(o), by = o.y + (o.h || 50) - 6, cx = (b[0] + b[1]) / 2;
      for (let j = 0; j < 4; j++) {
        const ang = Math.PI * (.12 + .25 * j) + (j > 1 ? Math.PI * .1 : 0), len = (34 + 34 * quakeRnd(i * 7 + j)) * k;
        const sx = cx + (j - 1.5) * ((b[1] - b[0]) / 4);
        ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(255,170,60,${.22 * k})`; ctx.lineWidth = 7; quakeCrack(sx, by, ang, len, i * 11 + j * 3);
        ctx.strokeStyle = `rgba(6,6,12,${.8 * k})`; ctx.lineWidth = 2.6; quakeCrack(sx, by, ang, len, i * 11 + j * 3);
        ctx.strokeStyle = `rgba(225,225,240,${.4 * k})`; ctx.lineWidth = 1; quakeCrack(sx - 1, by - 1, ang, len, i * 11 + j * 3);
      }
    });
  },
  drawOver(h, t, s) {
    const k = h.ph === 'warn' ? quakeSm(h.pt / .9) : h.ph === 'slide' ? 1 : h.ph === 'fade' ? 1 - h.pt / .7 : .4, a = h.age;
    ctx.translate(Math.sin(a * 63) * 2.6 * k, Math.cos(a * 71) * 2 * k);            // only this layer shakes
    ctx.fillStyle = '#c8c8d6';
    for (let i = 0; i < 38; i++) {
      const x = quakeRnd(i) * W, sp = 50 + quakeRnd(i + 40) * 110, y = (quakeRnd(i + 80) * H + a * sp) % H;
      ctx.globalAlpha = .2 * k * (.4 + quakeRnd(i + 120)); ctx.fillRect(x, y, 2 + quakeRnd(i + 7) * 2.5, 2 + quakeRnd(i + 9) * 2.5);
    }
    ctx.globalAlpha = 1;
    if (h.ph === 'warn' || h.ph === 'slide') {
      for (const it of h.items) {
        const o = it.o; if (o.y > H + 20) continue;
        const b = quakeBounds(o), rem = it.sh - it.ap, dir = Math.sign(it.sh), cy = o.y + (o.h || 50) / 2, cx = (b[0] + b[1]) / 2;
        ctx.setLineDash([6, 5]); ctx.lineDashOffset = -a * 30; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,190,80,.85)';
        for (const r of o.rects) ctx.strokeRect(o.x + rem + r.x, o.y + r.y, r.w, r.h);
        ctx.setLineDash([]);
        if (h.ph === 'warn') for (let j = 0; j < 3; j++) {
          const x = cx + dir * (j * 13 - 13 + ((a * 38) % 13)), al = .35 + .5 * Math.abs(Math.sin(a * 6 - j));
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x - dir * 5, cy - 8); ctx.lineTo(x + dir * 4, cy); ctx.lineTo(x - dir * 5, cy + 8);
          ctx.strokeStyle = `rgba(20,10,0,${al})`; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = `rgba(255,190,70,${al})`; ctx.lineWidth = 3; ctx.stroke();
        } else {                                                                       // dust boiling off the trailing edge
          const ex = dir > 0 ? b[0] : b[1];
          for (let j = 0; j < 4; j++) { const q = (h.pt / .4 + j * .25) % 1; ctx.fillStyle = `rgba(200,200,214,${.35 * (1 - q)})`; circ(ex - dir * q * 26, cy + (j - 1.5) * ((o.h || 50) / 4), 6 + q * 12); ctx.fill(); }
        }
      }
    }
    if (h.ph === 'warn') {
      ctx.globalAlpha = .55 + .45 * Math.sin(a * 14); ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText('TREMOR  •  blocks will slide', W / 2, 112);
      ctx.fillStyle = '#ffbe55'; ctx.fillText('TREMOR  •  blocks will slide', W / 2, 112);
    }
  },
};

// ---------------- flare ----------------
const flareCache = {};
function flareCrater(r) {
  const key = Math.round(r); if (flareCache[key]) return flareCache[key];
  const S = Math.ceil(r * 3.1), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), m = S / 2;
  let gr = g.createRadialGradient(m, m, r * .95, m, m, r * 1.5); gr.addColorStop(0, 'rgba(205,207,222,.6)'); gr.addColorStop(1, 'rgba(205,207,222,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(m, m, r * 1.5, 0, TAU); g.fill();
  for (let i = 0; i < 26; i++) { const a = quakeRnd(i) * TAU, d = r * (1.05 + quakeRnd(i + 30) * .4); g.fillStyle = `rgba(${150 + quakeRnd(i + 5) * 70 | 0},${150 + quakeRnd(i + 5) * 70 | 0},${165 + quakeRnd(i + 5) * 70 | 0},.6)`; g.beginPath(); g.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, 1.5 + quakeRnd(i + 60) * 3, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(m + 4, m + 6, r * 1.08, r * 1.02, 0, 0, TAU); g.fill();           // soft drop shadow
  gr = g.createLinearGradient(m - r, m - r, m + r, m + r); gr.addColorStop(0, '#f2f2fa'); gr.addColorStop(.5, '#a6a6b6'); gr.addColorStop(1, '#4c4c5a');
  g.fillStyle = gr; g.beginPath(); g.arc(m, m, r * 1.06, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(10,10,20,.85)'; g.lineWidth = 2.2; g.beginPath(); g.arc(m, m, r * 1.06, 0, TAU); g.stroke();
  g.save(); g.beginPath(); g.arc(m, m, r * .85, 0, TAU); g.clip();
  gr = g.createLinearGradient(m - r * .8, m - r * .8, m + r * .8, m + r * .8); gr.addColorStop(0, '#07070d'); gr.addColorStop(.55, '#20202c'); gr.addColorStop(1, '#52526a');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  gr = g.createRadialGradient(m + r * .1, m + r * .1, 2, m, m, r * .7); gr.addColorStop(0, 'rgba(0,0,6,.75)'); gr.addColorStop(1, 'rgba(0,0,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) { const a = quakeRnd(i + 90) * TAU, d = quakeRnd(i + 120) * r * .7; g.fillStyle = `rgba(150,150,175,${.12 + quakeRnd(i) * .2})`; g.beginPath(); g.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, 1 + quakeRnd(i + 1) * 3, 0, TAU); g.fill(); }
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, r * .85, 0, TAU); g.stroke();
  return (flareCache[key] = c);
}
// The flare is read from the floor itself: it heats from moon grey to white as the flare comes, and only the craters stay dark and cool.
function flareHeat(h, s) {                                // 0 = just seen, 1 = the strike; after it, the glow that fades away
  if (h.st !== 'wait') return h.ft < .2 ? .62 + .08 * h.ft / .2 : .7 * Math.max(0, 1 - (h.ft - .2) / .9);
  const rem = Math.max(0, (s.py - h.y) / Math.max(120, s.speed));
  let a = .6 * clamp(1 - (s.py - h.y) / h.d0, 0, 1);
  for (const at of [.9, .6, .3]) a += .09 * Math.max(0, 1 - Math.abs(rem - at) / .13);     // three soft pulses mark the moment
  return Math.min(.7, a);
}
HZ.flare = {
  label: 'Solar flare', tip: 'The floor heats to white. Be inside a dark, cool crater when it peaks.',
  w: 1, max: 1, minDif: .2, gap: 1.2,
  spawn(s, dif) {
    const r = 62 - Math.min(6, dif * 1.3), xa = r + 12 + Math.random() * (W / 2 - r - 42), xb = W / 2 + 30 + Math.random() * (W / 2 - r - 42), sg = Math.random() < .5 ? 1 : -1;
    addHaz('flare', { y: -130, r, cr: [{ x: xa, oy: 14 * sg }, { x: xb, oy: -14 * sg }], st: 'wait', ft: 0, margin: 900, hint: !s.flareSeen });
    s.flareSeen = true;                                   // the words are only needed the first time
  },
  update(h, s, dt) {
    if (h.d0 === undefined) h.d0 = Math.max(1, s.py - h.y);
    if (h.st === 'wait') {
      if (h.y >= s.py) {
        h.st = 'flash'; h.ft = 0;
        const inside = h.cr.some(c => Math.hypot(s.px - c.x, s.py - (h.y + c.oy)) < h.r - 4);
        if (!inside) damagePlayer(2); else s.floats.push({ x: s.px, y: s.py - 28, t: 0, text: 'sheltered', color: '#8fc4ff' });
      }
    } else {
      h.ft += dt;
      if (h.ft > 1.15) h.dead = true;
    }
  },
  drawUnder(h, t, s) {
    if (h.d0 === undefined) return;
    const a = flareHeat(h, s), spr = flareCrater(h.r), S = spr.width, k = Math.min(1, a / .7);
    ctx.fillStyle = `rgba(${150 + 80 * k | 0},${150 + 78 * k | 0},${160 + 62 * k | 0},${a})`;
    ctx.beginPath(); ctx.rect(0, 76, W, H - 76); for (const c of h.cr) { ctx.moveTo(c.x + h.r, h.y + c.oy); ctx.arc(c.x, h.y + c.oy, h.r, 0, TAU); } ctx.fill('evenodd');
    for (const c of h.cr) {
      const cy = h.y + c.oy; ctx.drawImage(spr, c.x - S / 2, cy - S / 2);
      ctx.fillStyle = `rgba(14,22,48,${.25 + .45 * k})`; circ(c.x, cy, h.r - 3); ctx.fill();     // cool shade: the one place the light does not reach
    }
  },
  drawOver(h, t, s) {
    if (!h.hint || h.st !== 'wait') return;
    const m = 'Solar flare: shelter in a dark crater';
    ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(m, W / 2, 112); ctx.fillStyle = '#fff'; ctx.fillText(m, W / 2, 112);
  },
};

// ---------------- comet ----------------
function cometDrawOne(c, t) {
  const L = 330, hw = 17, ang = Math.atan2(c.uy, c.ux);
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
  let g = ctx.createLinearGradient(0, 0, -L, 0); g.addColorStop(0, 'rgba(255,235,200,.95)'); g.addColorStop(.18, 'rgba(255,150,80,.6)'); g.addColorStop(.55, 'rgba(180,90,255,.28)'); g.addColorStop(1, 'rgba(90,60,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -hw); ctx.quadraticCurveTo(-L * .5, -hw * .7, -L, -3); ctx.lineTo(-L, 3); ctx.quadraticCurveTo(-L * .5, hw * .7, 0, hw); ctx.fill();
  for (let k = -1; k <= 1; k += 2) {                                                 // two thin ion streams curling away
    g = ctx.createLinearGradient(0, 0, -L * 1.1, 0); g.addColorStop(0, 'rgba(120,170,255,.55)'); g.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, k * 9);
    for (let i = 1; i <= 10; i++) ctx.lineTo(-6 - i * L * .11, k * (9 + i * 2.3 + Math.sin(t * 7 + i * .8 + k) * 3)); ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {                                                    // sparks shed along the tail
    const q = quakeRnd(i + c.seed * 9), x = -((q * 1.7 + t * (.9 + quakeRnd(i + 3))) % 1) * L, w = hw * (1 + x / L * .8) * .9;
    ctx.fillStyle = `rgba(255,${180 + quakeRnd(i + 7) * 60 | 0},${120 + quakeRnd(i + 4) * 100 | 0},${.8 * (1 + x / L)})`; ctx.fillRect(x, (quakeRnd(i + 20 + t * 2 | 0) - .5) * 2 * w, 2.2, 2.2);
  }
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 40); g.addColorStop(0, 'rgba(255,220,170,.85)'); g.addColorStop(.4, 'rgba(255,120,60,.35)'); g.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = g; circ(c.x, c.y, 40); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(c.x, c.y);                                              // the rock itself: lit from the upper left, outlined
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(6, 8, 13, 11, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = 13 * (.84 + quakeRnd(i + c.seed * 5) * .3); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
  g = ctx.createRadialGradient(-5, -5, 1, 0, 0, 15); g.addColorStop(0, '#f4e6d4'); g.addColorStop(.45, '#a07a62'); g.addColorStop(1, '#2a1a1c'); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#150b10'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = 'rgba(30,15,15,.5)'; circ(-3, 3, 3); ctx.fill(); circ(4, -4, 2); ctx.fill(); circ(3, 5, 1.6); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,150,70,.9)'; ctx.lineWidth = 3; ctx.shadowColor = '#ff7a30'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(0, 0, 13, ang - 1, ang + 1); ctx.stroke();
  ctx.restore();
}
HZ.comet = {
  label: 'Comets', tip: 'A marker flares at the edge, then a comet streaks across its dashed line.',
  w: 1, max: 2, minDif: 0, gap: .9,
  spawn(s, dif) {
    const n = 1 + (dif > 1.6 ? 1 : 0) + (dif > 3.3 ? 1 : 0), warn = Math.max(.95, 1.55 - .12 * dif), v = 520 + 50 * dif, cs = [], xs = [];
    for (let i = 0; i < n; i++) {
      let xt, tries = 0; do { xt = i === 0 ? s.px + (Math.random() - .5) * 150 : 50 + Math.random() * 380; xt = Math.max(30, Math.min(W - 30, xt)); } while (xs.some(x => Math.abs(x - xt) < 120) && ++tries < 12);
      xs.push(xt);
      const a = (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .4), ux = Math.sin(a), uy = Math.cos(a);
      let ex = xt, ey = s.py; for (let k = 0; k < 600 && ey > 0 && ex > 0 && ex < W; k++) { ex -= ux * 4; ey -= uy * 4; }
      ex = Math.max(8, Math.min(W - 8, ex)); ey = Math.max(8, ey);
      let len = 0, px = ex, py = ey; while (py < H + 70 && px > -70 && px < W + 70 && len < 2400) { px += ux * 6; py += uy * 6; len += 6; }
      cs.push({ ex, ey, ux, uy, v, t0: warn + i * .5, sx: ex - ux * 80, sy: ey - uy * 80, dur: (len + 80) / v, x: -999, y: -999, seed: Math.random() * 10, hit: false, live: false });
    }
    addHaz('comet', { fixed: true, cs, warn, margin: 0 });
  },
  update(h, s, dt) {
    let alive = 0;
    for (const c of h.cs) {
      const k = h.age - c.t0; if (k < 0) { alive++; continue; } if (k > c.dur) { c.live = false; continue; }
      c.live = true; alive++; c.x = c.sx + c.ux * c.v * k; c.y = c.sy + c.uy * c.v * k;
      if (!c.hit && hitCircle(c.x, c.y, 13)) { c.hit = true; damagePlayer(2); }
    }
    if (!alive) h.dead = true;
  },
  drawOver(h, t, s) {
    for (const c of h.cs) {
      if (h.age < c.t0 + .15) {                                                       // marker at the edge, line along the path
        const a = h.age / c.t0, blink = .55 + .45 * Math.sin(h.age * (10 + 14 * a));
        ctx.setLineDash([12, 10]); ctx.lineDashOffset = -h.age * 60; ctx.strokeStyle = `rgba(255,150,70,${.28 + .25 * a})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(c.ex, c.ey); ctx.lineTo(c.ex + c.ux * 1500, c.ey + c.uy * 1500); ctx.stroke(); ctx.setLineDash([]);
        const ang = Math.atan2(c.uy, c.ux); ctx.save(); ctx.translate(c.ex + c.ux * 14, c.ey + c.uy * 14); ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,140,60,${blink})`; ctx.lineWidth = 3; ctx.shadowColor = '#ff7a30'; ctx.shadowBlur = 12; ctx.lineJoin = 'round';
        for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.moveTo(-10 + j * 9 - 4, -11); ctx.lineTo(-1 + j * 9, 0); ctx.lineTo(-10 + j * 9 - 4, 11); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = `rgba(255,150,70,${(1 - (h.age * 1.6 % 1)) * .7})`; ctx.lineWidth = 2; circ(c.ex, c.ey, 8 + (h.age * 1.6 % 1) * 28); ctx.stroke();
      }
      if (c.live) cometDrawOne(c, t);
    }
  },
};

// ---------------- well ----------------
HZ.well = {
  label: 'Gravity well', tip: 'It drags you, blocks and diamonds inward. Never touch the black core.',
  w: 1, max: 1, minDif: .3, gap: 1.15,
  spawn(s, dif) { addHaz('well', { x: 100 + Math.random() * 280, y: -240, R: 175 + 14 * dif, S: 210 + 24 * dif, margin: 380 }); },
  update(h, s, dt, dy) {
    const R = h.R, dx = h.x - s.px, ddy = h.y - s.py, d = Math.hypot(dx, ddy);
    if (d < R) { const f = Math.pow(1 - d / R, 1.5); s.fx.push += Math.max(-1, Math.min(1, dx / 18)) * h.S * f; }
    if (hitCircle(h.x, h.y, 21)) damagePlayer(2);
    for (const o of s.obstacles) {                                                  // blocks lean in, a little, and never into the ship
      if (o.vx || o.beh) continue;
      const b = quakeBounds(o), cx = (b[0] + b[1]) / 2, cy = o.y + (o.h || 50) / 2, ex = h.x - cx, ey = h.y - cy, dd = Math.hypot(ex, ey);
      if (dd > R || dd < 95) continue;
      const f = Math.pow(1 - dd / R, 1.2); o.wx = o.wx || 0; o.wy = o.wy || 0;
      let mx = ex / dd * 70 * f * dt, my = ey / dd * 38 * f * dt;
      if (Math.abs(o.wx + mx) > 24) mx = 0; if (Math.abs(o.wy + my) > 12) my = 0;
      if (b[0] + mx < 4 || b[1] + mx > W - 4) mx = 0;
      if (!mx && !my) continue;
      o.x += mx; o.y += my;
      if (hitsObstacle(o, s.px, s.py, s.r + 16)) { o.x -= mx; o.y -= my; } else { o.wx += mx; o.wy += my; }
    }
    for (const c of s.coins) {                                                      // diamonds spiral inward, never into the core or the ship
      if (c.got || (c.kind !== 'blue' && c.kind !== 'gold')) continue;
      const ex = h.x - c.x, ey = h.y - c.y, dd = Math.hypot(ex, ey); if (dd > R || dd < 40) continue;
      const f = Math.pow(1 - dd / R, 1.2); c.wd = c.wd || 0; if (c.wd > 46) continue;
      const mx = (ex / dd * 55 - ey / dd * 34) * f * dt, my = (ey / dd * 55 + ex / dd * 34) * f * dt;
      if (Math.hypot(c.x + mx - s.px, c.y + my - s.py) < s.r + c.r + 14) continue;
      c.x += mx; c.y += my; c.wd += Math.hypot(mx, my);
    }
  },
  drawUnder(h, t, s) {
    const R = h.R, a = h.age, x = h.x, y = h.y;
    let g = ctx.createRadialGradient(x, y, 10, x, y, R); g.addColorStop(0, 'rgba(6,0,20,.82)'); g.addColorStop(.4, 'rgba(26,8,64,.4)'); g.addColorStop(1, 'rgba(40,10,90,0)');
    ctx.fillStyle = g; circ(x, y, R); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {                                                   // space-time rings falling in
      const u = 1 - ((i / 7 + a * .14) % 1), r = 26 + (R - 26) * Math.pow(u, 1.6);
      ctx.strokeStyle = `rgba(190,150,255,${Math.sin(Math.PI * u) * .42})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .985, 0, 0, TAU); ctx.stroke();
    }
    for (let i = 0; i < 44; i++) {                                                  // lensed starlight, streaked into arcs, spiralling in
      const u = ((quakeRnd(i) - a * .05 * (.6 + quakeRnd(i + 9))) % 1 + 1) % 1, r = 30 + (R - 30) * u, ang = quakeRnd(i + 3) * TAU + a * (.8 + 70 / r) * (quakeRnd(i + 5) > .5 ? 1 : 1);
      ctx.strokeStyle = quakeRnd(i + 8) > .7 ? `rgba(255,220,160,${Math.min(1, u * 2.4) * (1 - u) * 1.1})` : `rgba(220,215,255,${Math.min(1, u * 2.4) * (1 - u) * 1.1})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, r, ang, ang + .14 + 26 / r); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  drawOver(h, t, s) {
    const x = h.x, y = h.y, a = h.age, pulse = 1 + .035 * Math.sin(a * 3);
    ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.3); ctx.scale(1, .42);                                  // the accretion disk, tilted
    let g = ctx.createRadialGradient(0, 0, 18, 0, 0, 52); g.addColorStop(0, 'rgba(255,245,215,.95)'); g.addColorStop(.2, 'rgba(255,175,70,.8)'); g.addColorStop(.5, 'rgba(225,60,150,.38)'); g.addColorStop(1, 'rgba(90,30,200,0)');
    ctx.fillStyle = g; circ(0, 0, 52); ctx.fill();
    for (let i = 0; i < 4; i++) { const b = 26 + i * 8; ctx.setLineDash([16 + i * 5, 9]); ctx.lineDashOffset = -a * (150 - b * 2.2); ctx.strokeStyle = `rgba(255,${200 - i * 30},${140 + i * 15},${.5 - i * .08})`; ctx.lineWidth = 3.2 - i * .5; circ(0, 0, b); ctx.stroke(); }
    ctx.setLineDash([]); ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; circ(x, y, 19.5); ctx.fill();                                                  // the event horizon
    ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#ffa860'; ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(255,235,200,.95)'; ctx.lineWidth = 2.4; circ(x, y, 21 * pulse); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,170,90,.75)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 27, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();    // rear of the disk, bent over the top
    ctx.strokeStyle = 'rgba(255,215,160,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 31, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.shadowBlur = 8; ctx.save(); ctx.translate(x, y); ctx.rotate(-.3); ctx.scale(1, .42);                  // the near edge of the disk crossing in front
    ctx.strokeStyle = 'rgba(255,205,140,.85)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 36, .1, Math.PI - .1); ctx.stroke(); ctx.restore();
  },
};

// ---------------- ribbons ----------------
function ribbonsAt(h, u) { const x = h.x + h.amp * Math.sin(u / h.wl + h.ph + h.age * .5) + h.slope * (u - h.L / 2); return Math.max(h.hw + 8, Math.min(W - h.hw - 8, x)); }
function ribbonsW(h, u) { return h.hw * (.3 + .7 * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, u / h.L)))))); }
HZ.ribbons = {
  label: 'Energy ribbons', tip: 'Plasma ribbons multiply your speed while you are inside. Fast is not always good.',
  w: 1, max: 2, minDif: 0, gap: .8,
  spawn(s, dif) {
    const n = dif > 2.2 && Math.random() < .6 ? 2 : 1, ph = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const L = 600 + Math.random() * 180;
      const amp = n === 2 ? 20 + Math.random() * 20 : 30 + Math.random() * 40, slope = (Math.random() - .5) * .16, lo = 52 + 10 + amp + Math.abs(slope) * L / 2;
      addHaz('ribbons', { x: n === 2 ? (i ? 340 : 140) + (Math.random() - .5) * 30 : lo + Math.random() * (W - 2 * lo), y: -L - 20 - i * 200, L, hw: 52, amp, wl: 120 + Math.random() * 60, ph: ph + i * 2, slope, k: 0, mult: 1.35 + .075 * dif, margin: L + 120, seed: Math.random() * 50 });
    }
  },
  update(h, s, dt) {
    const u = s.py - h.y; let inside = false;
    if (u > 0 && u < h.L) inside = Math.abs(s.px - ribbonsAt(h, u)) < ribbonsW(h, u) * .92;
    h.k += ((inside ? 1 : 0) - h.k) * Math.min(1, dt * 6);
    if (h.k > .02 && !s.fx.rb) { s.fx.rb = true; s.fx.speed *= 1 + (h.mult - 1) * h.k; }
  },
  drawUnder(h, t, s) {
    const N = Math.ceil(h.L / 16), a = h.age; ctx.globalCompositeOperation = 'lighter';
    const L = [], R = [], C = [];
    for (let i = 0; i <= N; i++) { const u = i * h.L / N, x = ribbonsAt(h, u), w = ribbonsW(h, u), y = h.y + u; if (y < -60 || y > H + 60) { L.push(null); R.push(null); C.push(null); continue; } L.push([x - w, y]); R.push([x + w, y]); C.push([x, y, w]); }
    const poly = (f) => { ctx.beginPath(); let st = false; for (let i = 0; i <= N; i++) if (L[i]) { const p = [L[i][0] * f + C[i][0] * (1 - f), L[i][1]]; if (!st) { ctx.moveTo(p[0], p[1]); st = true; } else ctx.lineTo(p[0], p[1]); } for (let i = N; i >= 0; i--) if (R[i]) ctx.lineTo(R[i][0] * f + C[i][0] * (1 - f), R[i][1]); ctx.closePath(); };
    poly(1); ctx.fillStyle = 'rgba(150,60,255,.17)'; ctx.fill();
    poly(.62); ctx.fillStyle = 'rgba(255,90,210,.15)'; ctx.fill();
    poly(.24); ctx.fillStyle = 'rgba(255,230,255,.16)'; ctx.fill();
    ctx.shadowColor = '#c860ff'; ctx.shadowBlur = 12; ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,170,255,.6)';
    for (const side of [L, R]) { ctx.beginPath(); let st = false; for (let i = 0; i <= N; i++) if (side[i]) { if (!st) { ctx.moveTo(side[i][0], side[i][1]); st = true; } else ctx.lineTo(side[i][0], side[i][1]); } ctx.stroke(); }
    ctx.shadowBlur = 0;
    for (let sd = -1; sd <= 1; sd++) {                                                    // braided strands
      ctx.lineWidth = sd ? 1.8 : 2.6; ctx.strokeStyle = sd ? 'rgba(255,140,230,.55)' : 'rgba(255,255,255,.7)'; ctx.beginPath(); let st = false;
      for (let i = 0; i <= N; i++) if (C[i]) { const w = C[i][2], x = C[i][0] + sd * w * .5 * Math.sin(i * .5 + a * 3 + sd * 2); if (!st) { ctx.moveTo(x, C[i][1]); st = true; } else ctx.lineTo(x, C[i][1]); }
      ctx.stroke();
    }
    for (let i = 0; i < 22; i++) {                                                         // streaks racing down the ribbon, faster than the ground
      const q = ((a * (300 + quakeRnd(i + h.seed) * 260) + quakeRnd(i + 9 + h.seed) * h.L) % h.L), x = ribbonsAt(h, q) + (quakeRnd(i + 40 + h.seed) - .5) * ribbonsW(h, q) * 1.4, y = h.y + q;
      const len = 26 + quakeRnd(i + 70 + h.seed) * 44, g = ctx.createLinearGradient(0, y, 0, y - len); g.addColorStop(0, 'rgba(255,240,255,.85)'); g.addColorStop(1, 'rgba(255,120,230,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke();
    }
  },
  drawOver(h, t, s) {
    if (h.k < .03) return; const k = h.k, a = h.age; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) {
      const x = quakeRnd(i + 1) * W, sp = 900 + quakeRnd(i + 30) * 700, y = ((a * sp + quakeRnd(i + 60) * (H + 300)) % (H + 300)) - 150, len = 80 + quakeRnd(i + 90) * 120;
      const g = ctx.createLinearGradient(0, y, 0, y - len); g.addColorStop(0, `rgba(255,220,255,${.3 * k})`); g.addColorStop(1, 'rgba(255,140,240,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke();
    }
    const g = ctx.createRadialGradient(W / 2, H * .55, 200, W / 2, H * .55, 520); g.addColorStop(0, 'rgba(200,80,255,0)'); g.addColorStop(1, `rgba(200,80,255,${.3 * k})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) { const g2 = ctx.createLinearGradient(0, s.py + 10, 0, s.py + 90 * k); g2.addColorStop(0, `rgba(255,170,255,${.5 * k})`); g2.addColorStop(1, 'rgba(255,170,255,0)'); ctx.strokeStyle = g2; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.px + (i - 2) * s.r * .6, s.py + 8); ctx.lineTo(s.px + (i - 2) * s.r * .6, s.py + 90 * k); ctx.stroke(); }
  },
};

// ---------------- laser ----------------
function laserDir(b, s, k) { const xt = b.xs + (b.xe - b.xs) * k, vx = xt - b.px0, vy = s.py - b.py0, l = Math.hypot(vx, vy) || 1; return [vx / l, vy / l]; }
HZ.laser = {
  label: 'Laser sweep', tip: 'A dashed aim line, then the beam swings through. Step toward the emitter or out of the arc.',
  w: 1, max: 1, minDif: .4, gap: 1,
  spawn(s, dif) {
    const wd = Math.max(.9, 1.4 - .1 * dif), v = 230 + 34 * dif, D = 190 + 18 * dif, beams = [];
    if (dif >= 3.4 && Math.random() < .55) {                                     // two beams closing on a guaranteed gap
      const g = Math.max(135, Math.min(W - 135, s.px + (Math.random() - .5) * 120)), gh = 72;
      const e1 = g - gh, s1 = Math.max(-30, e1 - D), e2 = g + gh, s2 = Math.min(W + 30, e2 + D);
      beams.push({ px0: 0, py0: 100 + Math.random() * 70, xs: s1, xe: e1 }, { px0: W, py0: 190 + Math.random() * 70, xs: s2, xe: e2 });
    } else {
      const left = s.px > W / 2; let xs;
      if (left) { xs = Math.min(W - 120, Math.max(100, s.px + (Math.random() - .5) * 70 - 10)); beams.push({ px0: 0, py0: 90 + Math.random() * 180, xs, xe: xs + D }); }
      else { xs = Math.max(120, Math.min(W - 100, s.px + (Math.random() - .5) * 70 + 10)); beams.push({ px0: W, py0: 90 + Math.random() * 180, xs, xe: xs - D }); }
    }
    let mx = 0; for (const b of beams) { b.dur = Math.abs(b.xe - b.xs) / v; mx = Math.max(mx, b.dur); }
    addHaz('laser', { fixed: true, beams, wd, mx, margin: 0 });
  },
  update(h, s, dt) {
    const a = h.age - h.wd; if (a > h.mx + .45) { h.dead = true; return; }
    if (a < 0) return;
    for (const b of h.beams) {
      if (a > b.dur + .05) continue;
      const k = Math.min(1, a / b.dur), d = laserDir(b, s, k), qx = s.px - b.px0, qy = s.py - b.py0, tt = Math.max(0, Math.min(1600, qx * d[0] + qy * d[1]));
      if (Math.hypot(qx - d[0] * tt, qy - d[1] * tt) < 7 + s.r * .8) damagePlayer(2);
    }
  },
  drawOver(h, t, s) {
    const a = h.age - h.wd, warn = a < 0, ch = warn ? 1 - (-a) / h.wd : 1; ctx.lineCap = 'round';
    for (const b of h.beams) {
      const d0 = laserDir(b, s, 0), d1 = laserDir(b, s, 1), far = 1700;
      if (warn) {
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,40,100,.07)'; ctx.beginPath(); ctx.moveTo(b.px0, b.py0); ctx.lineTo(b.px0 + d0[0] * far, b.py0 + d0[1] * far); ctx.lineTo(b.px0 + d1[0] * far, b.py0 + d1[1] * far); ctx.closePath(); ctx.fill();
        ctx.setLineDash([16, 11]); ctx.lineDashOffset = -h.age * 90; ctx.lineWidth = 2.2; ctx.strokeStyle = `rgba(255,70,120,${.4 + .5 * Math.abs(Math.sin(h.age * (6 + 14 * ch)))})`;
        ctx.beginPath(); ctx.moveTo(b.px0, b.py0); ctx.lineTo(b.px0 + d0[0] * far, b.py0 + d0[1] * far); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,130,170,.28)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(b.px0, b.py0); ctx.lineTo(b.px0 + d1[0] * far, b.py0 + d1[1] * far); ctx.stroke(); ctx.setLineDash([]);
        const tc = (s.py - b.py0) / d0[1], cx = b.px0 + d0[0] * tc; ctx.strokeStyle = `rgba(255,90,140,${.5 + .4 * Math.sin(h.age * 12)})`; ctx.lineWidth = 2; circ(cx, s.py, 16 + 10 * (1 - ch)); ctx.stroke();
      } else if (a < b.dur + .45) {
        const k = Math.min(1, a / b.dur), d = laserDir(b, s, k), fade = a > b.dur ? Math.max(0, 1 - (a - b.dur) / .35) : 1, ex = b.px0 + d[0] * far, ey = b.py0 + d[1] * far;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,40,110,${.09 * fade})`; ctx.beginPath(); ctx.moveTo(b.px0, b.py0); ctx.lineTo(b.px0 + d0[0] * far, b.py0 + d0[1] * far); ctx.lineTo(ex, ey); ctx.closePath(); ctx.fill();
        for (const [w, c] of [[34, `rgba(255,30,100,${.14 * fade})`], [17, `rgba(255,50,120,${.4 * fade})`], [8, `rgba(255,150,190,${.9 * fade})`], [3.4, `rgba(255,255,255,${fade})`]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(b.px0, b.py0); ctx.lineTo(ex, ey); ctx.stroke(); }
        const tc = (s.py - b.py0) / d[1], hx = b.px0 + d[0] * tc; const g = ctx.createRadialGradient(hx, s.py, 2, hx, s.py, 28); g.addColorStop(0, `rgba(255,230,240,${.9 * fade})`); g.addColorStop(1, 'rgba(255,40,120,0)'); ctx.fillStyle = g; circ(hx, s.py, 28); ctx.fill();
        for (let i = 0; i < 10; i++) { const u = (quakeRnd(i + (h.age * 20 | 0)) * 1000), r = (quakeRnd(i + 5 + (h.age * 20 | 0)) - .5) * 14; ctx.fillStyle = `rgba(255,200,230,${.8 * fade})`; ctx.fillRect(b.px0 + d[0] * u - d[1] * r, b.py0 + d[1] * u + d[0] * r, 2, 2); }
      }
      ctx.globalCompositeOperation = 'source-over';                                       // the emitter, half buried in the edge
      const sd = b.px0 === 0 ? 1 : -1, ang = Math.atan2(warn ? d0[1] : laserDir(b, s, Math.min(1, Math.max(0, a / b.dur)))[1], warn ? d0[0] : laserDir(b, s, Math.min(1, Math.max(0, a / b.dur)))[0]);
      ctx.save(); ctx.translate(b.px0, b.py0);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; circ(3, 5, 24); ctx.fill();
      let g = ctx.createRadialGradient(-sd * 4, -6, 2, 0, 0, 24); g.addColorStop(0, '#6a5a9a'); g.addColorStop(1, '#161232'); ctx.fillStyle = g; circ(0, 0, 23); ctx.fill(); ctx.strokeStyle = '#08061a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.rotate(ang); ctx.fillStyle = '#251d4a'; ctx.fillRect(0, -6, 30, 12); ctx.strokeStyle = '#08061a'; ctx.lineWidth = 2; ctx.strokeRect(0, -6, 30, 12);
      ctx.globalCompositeOperation = 'lighter'; g = ctx.createRadialGradient(28, 0, 1, 28, 0, 8 + 22 * (warn ? ch : 1)); g.addColorStop(0, 'rgba(255,230,240,.95)'); g.addColorStop(1, 'rgba(255,40,120,0)'); ctx.fillStyle = g; circ(28, 0, 8 + 22 * (warn ? ch : 1)); ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,140,.9)'; ctx.lineWidth = 2; ctx.rotate(-ang); circ(0, 0, 15); ctx.stroke();
      ctx.restore();
    }
  },
};

// ---------------- glitch ----------------
const glitchBuf = {};
function glitchGet() {
  if (glitchBuf.a) return glitchBuf;
  const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  glitchBuf.a = mkc(W, 260); glitchBuf.c = [mkc(W, 260), mkc(W, 260), mkc(W, 260)];
  const p = mkc(2, 4), pg = p.getContext('2d'); pg.fillStyle = 'rgba(0,0,0,.26)'; pg.fillRect(0, 0, 2, 1); pg.fillStyle = 'rgba(255,255,255,.05)'; pg.fillRect(0, 2, 2, 1);
  glitchBuf.p = ctx.createPattern(p, 'repeat'); return glitchBuf;
}
HZ.glitch = {
  label: 'Corrupted band', tip: 'Inside the glitch your ship hops around at random. Cross it fast.',
  w: 1, max: 1, minDif: 0, gap: 1,
  spawn(s, dif) { const bh = 120 + 14 * dif; addHaz('glitch', { y: -bh - 10, bh, hop: .3, jolt: 0, dif, margin: 240 }); },
  update(h, s, dt) {
    h.jolt = Math.max(0, h.jolt - dt * 6);
    if (s.py > h.y && s.py < h.y + h.bh) {
      h.hop -= dt;
      if (h.hop <= 0) {
        h.hop = Math.max(.1, .2 - .02 * h.dif) * (.7 + Math.random() * .6);
        let d = (Math.random() < .5 ? -1 : 1) * (11 + Math.random() * 12 + 2 * h.dif);
        const ok = x => { for (const o of s.obstacles) if (hitsObstacle(o, x, s.py, s.r + 8)) return false; return true; };
        let nx = Math.max(s.r, Math.min(W - s.r, s.px + d)); if (!ok(nx)) { nx = Math.max(s.r, Math.min(W - s.r, s.px - d)); if (!ok(nx)) nx = s.px; }
        if (nx !== s.px) { s.px = nx; s.vx = 0; h.jolt = 1; }
      }
    } else h.hop = Math.min(h.hop, .12);
  },
  drawOver(h, t, s) {
    const y0 = Math.max(0, h.y), y1 = Math.min(H, h.y + h.bh), hh = Math.round(y1 - y0); if (hh < 3) return;
    const B = glitchGet(), q = Math.floor(h.age * 16), a = B.a.getContext('2d'); a.clearRect(0, 0, W, 260); a.drawImage(cv, 0, Math.round(y0), W, hh, 0, 0, W, hh);
    const cols = ['#f00', '#0f0', '#00f'];
    for (let i = 0; i < 3; i++) { const c = B.c[i].getContext('2d'); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, 260); c.drawImage(B.a, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = cols[i]; c.fillRect(0, 0, W, hh); c.globalCompositeOperation = 'source-over'; }
    ctx.fillStyle = 'rgb(8,3,20)'; ctx.fillRect(0, y0, W, hh); ctx.globalCompositeOperation = 'lighter';
    let ys = 0, j = 0;
    while (ys < hh) {
      const sh = 6 + Math.floor(quakeRnd(q * 13 + j) * 24), hg = Math.min(sh, hh - ys), rr = quakeRnd(q * 7 + j * 3.3);
      const tear = rr > .84 ? (quakeRnd(q + j * 9.1) - .5) * 70 : rr > .62 ? (quakeRnd(j + q * 3) - .5) * 14 : 0, sp = 2 + rr * 5 + h.jolt * 8;
      for (let c = 0; c < 3; c++) ctx.drawImage(B.c[c], 0, ys, W, hg, tear + (c - 1) * sp, y0 + ys, W, hg);
      ys += hg; j++;
    }
    for (let i = 0; i < 9; i++) {                                                          // datamosh blocks
      const x = quakeRnd(q * 5 + i) * W, y = y0 + quakeRnd(q * 3 + i + 50) * hh, w = 14 + quakeRnd(q + i * 4) * 70, hg = 2 + quakeRnd(q * 2 + i) * 7, m = i % 3;
      ctx.fillStyle = m === 0 ? 'rgba(255,40,200,.4)' : m === 1 ? 'rgba(40,255,230,.35)' : 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w, hg);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(110,0,190,.12)'; ctx.fillRect(0, y0, W, hh);
    ctx.save(); ctx.translate(0, y0); ctx.fillStyle = B.p; ctx.fillRect(0, 0, W, hh); ctx.restore();
    const blink = .6 + .4 * Math.sin(h.age * 18);
    for (const ey of [h.y, h.y + h.bh]) if (ey > -4 && ey < H + 4) {                       // hazard edges
      ctx.fillStyle = `rgba(255,60,210,${.8 * blink})`; ctx.fillRect(0, ey - 1.5, W, 3);
      ctx.fillStyle = `rgba(60,255,235,${.7 * blink})`; for (let x = (h.age * 80) % 40 - 40; x < W; x += 40) ctx.fillRect(x, ey - 1.5, 16, 3);
    }
    ctx.font = '700 11px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = `rgba(255,120,230,${.5 + .4 * blink})`;
    if (h.y + 18 > 0 && h.y + 18 < H) ctx.fillText('ERR 0x' + (q * 7919 % 65535).toString(16).toUpperCase() + '  SIGNAL LOST', 10, h.y + 18);
  },
};

// ---------------- echo ----------------
function echoAt(rec, d) { let i = 0; while (i < rec.length - 2 && rec[i + 1].d < d) i++; const a = rec[i], b = rec[Math.min(rec.length - 1, i + 1)], k = b.d > a.d ? Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d))) : 0; return a.x + (b.x - a.x) * k; }
HZ.echo = {
  label: 'Echo ghost', tip: 'Your own path is recorded, then a ghost climbs it. Do not be on the line when it arrives.',
  w: 1, max: 1, minDif: .6, gap: 1.1,
  spawn(s, dif) { addHaz('echo', { fixed: true, ph: 'rec', rec: [], c: 140 + 12 * dif, gd: 0, gx: s.px, lx: s.px, gy: 2000, hit: false, margin: 0 }); },
  update(h, s, dt, dy) {
    const rec = h.rec; if (!rec.length || s.dist - rec[rec.length - 1].d >= 5) rec.push({ d: s.dist, x: s.px });
    if (h.ph === 'rec') { if (h.age > 1 && s.dist - rec[0].d >= 400) { h.ph = 'hunt'; h.gd = rec[0].d; } }
    else {
      h.gd += dy + h.c * dt; while (rec.length > 3 && rec[1].d < h.gd - 20) rec.shift();
      const delta = s.dist - h.gd; h.gy = s.py + delta;
      if (h.ph === 'hunt') { h.gx = echoAt(rec, h.gd); if (delta <= 200) { h.ph = 'lunge'; h.lx = h.gx; } }
      else { h.gx = h.lx; if (!h.hit && hitCircle(h.lx, h.gy, 11)) { h.hit = true; damagePlayer(2); } if (h.gy < -60) h.dead = true; }
    }
    if (rec.length > 900) rec.shift();
  },
  drawUnder(h, t, s) {
    const rec = h.rec; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath(); let st = false, n = 0;
      for (let i = rec.length - 1; i >= 0; i--) { const y = s.py + (s.dist - rec[i].d); if (y > H + 12) break; if (y < s.py - 4 && h.ph === 'rec') continue; if (!st) { ctx.moveTo(rec[i].x, y); st = true; } else ctx.lineTo(rec[i].x, y); n++; }
      if (n < 2) break;
      ctx.strokeStyle = pass ? 'rgba(200,245,255,.55)' : 'rgba(255,70,210,.3)'; ctx.lineWidth = pass ? 1.4 : 6; ctx.stroke();
    }
    for (let i = rec.length - 1; i >= 0; i -= 3) { const dd = s.dist - rec[i].d, y = s.py + dd; if (y > H + 12) break; ctx.fillStyle = `rgba(255,110,220,${Math.max(0, .5 - dd / 260)})`; circ(rec[i].x, y, 3.5); ctx.fill(); }
    if (h.ph === 'lunge') {
      const x = h.lx, w = 11 + s.r * .8; ctx.fillStyle = 'rgba(255,60,200,.15)'; ctx.fillRect(x - w, s.py - 40, w * 2, Math.max(0, h.gy - s.py + 40));
      ctx.setLineDash([10, 9]); ctx.lineDashOffset = t * 60; ctx.strokeStyle = `rgba(255,110,230,${.45 + .35 * Math.sin(t * 16)})`; ctx.lineWidth = 1.8;
      for (const sx of [-w, w]) { ctx.beginPath(); ctx.moveTo(x + sx, Math.min(H, h.gy)); ctx.lineTo(x + sx, s.py - 40); ctx.stroke(); } ctx.setLineDash([]);
    }
  },
  drawOver(h, t, s) {
    ctx.globalCompositeOperation = 'lighter';
    if (h.ph === 'rec') {                                                                 // REC mark beside the ship
      ctx.fillStyle = `rgba(255,60,160,${.5 + .5 * Math.sin(t * 8)})`; circ(s.px + s.r + 11, s.py - s.r - 4, 3.6); ctx.fill();
      ctx.font = '700 9px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,170,230,.9)'; ctx.fillText('REC', s.px + s.r + 17, s.py - s.r - 1);
      return;
    }
    const gy = h.gy, gx = h.gx;
    if (gy > H - 4) {                                                                     // still below the screen: chevron peeking in from the bottom
      const near = Math.max(0, 1 - (gy - H) / 260), bl = .55 + .45 * Math.sin(t * (8 + 14 * near));
      ctx.strokeStyle = `rgba(255,100,225,${bl})`; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.shadowColor = '#ff40d0'; ctx.shadowBlur = 12;
      for (let j = 0; j < 3; j++) { const y = H - 10 - j * 9; ctx.beginPath(); ctx.moveTo(gx - 11, y + 7); ctx.lineTo(gx, y - 3); ctx.lineTo(gx + 11, y + 7); ctx.stroke(); }
      ctx.shadowBlur = 0;
      const g = ctx.createRadialGradient(gx, H, 2, gx, H, 40 + 40 * near); g.addColorStop(0, `rgba(255,70,210,${.35 * bl})`); g.addColorStop(1, 'rgba(255,70,210,0)'); ctx.fillStyle = g; ctx.fillRect(gx - 90, H - 90, 180, 90);
      return;
    }
    const al = h.ph === 'lunge' ? 1 : .8, r = 14;                                          // the ghost: a hollow, glitching copy of the ship
    ctx.save(); ctx.translate(gx, gy);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255,90,215,${(.5 - i * .13) * al})`; ctx.lineWidth = 6 - i * 2;
      ctx.beginPath(); ctx.moveTo((i - 1) * 7, r - 2); for (let k = 1; k <= 6; k++) ctx.lineTo((i - 1) * 7 + Math.sin(t * 9 + k + i * 2) * 3.4, r - 2 + k * 8); ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r + 22); g.addColorStop(0, `rgba(30,0,40,${.9 * al})`); g.addColorStop(.55, `rgba(255,70,210,${.4 * al})`); g.addColorStop(1, 'rgba(255,70,210,0)');
    ctx.fillStyle = g; circ(0, 0, r + 22); ctx.fill();
    const jx = Math.sin(t * 40) * 1.6;
    ctx.lineWidth = 2.4; ctx.strokeStyle = `rgba(255,60,200,${al})`; circ(-jx - 1.5, 0, r); ctx.stroke(); ctx.strokeStyle = `rgba(60,255,235,${al})`; circ(jx + 1.5, 0, r); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${.8 * al})`; ctx.lineWidth = 1.4; circ(0, 0, r - 4); ctx.stroke();
    ctx.restore();
  },
};

// ---------------- meteor ----------------
function meteorFlame() {
  if (meteorFlame.c) return meteorFlame.c;
  const c = document.createElement('canvas'); c.width = 40; c.height = 72; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 70, 0, 2); gr.addColorStop(0, 'rgba(255,252,210,.95)'); gr.addColorStop(.25, 'rgba(255,190,50,.9)'); gr.addColorStop(.6, 'rgba(240,80,20,.7)'); gr.addColorStop(1, 'rgba(120,10,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(20, 2); g.bezierCurveTo(30, 24, 38, 40, 36, 54); g.bezierCurveTo(34, 66, 6, 66, 4, 54); g.bezierCurveTo(2, 40, 12, 26, 20, 2); g.fill();
  return (meteorFlame.c = c);
}
HZ.meteor = {
  label: 'Meteor strike', tip: 'A fireball lands on the marked ring and leaves the ground burning for a while.',
  w: 1, max: 3, minDif: 0, gap: .9,
  spawn(s, dif) {
    const n = 1 + (dif > 1.5 ? 1 : 0) + (dif > 3.2 ? 1 : 0), T = Math.max(.95, 1.5 - .13 * dif), xs = [];
    for (let i = 0; i < n; i++) {
      let x, tries = 0; do { x = 60 + Math.random() * (W - 120); } while (xs.some(q => Math.abs(q - x) < 150) && ++tries < 12); xs.push(x);
      addHaz('meteor', { x, y: -50 - i * 14, T: T + i * .38, st: 'fall', ia: 0, id: 0, R: 44, Rb: 56, burn: 3.8 + .2 * dif, bt: .45, seed: Math.random() * 40, margin: 200 });
    }
  },
  update(h, s, dt) {
    if (h.st === 'fall') { if (h.age >= h.T) { h.st = 'burn'; h.ia = 0; if (hitCircle(h.x, h.y, h.R)) damagePlayer(2); } return; }
    h.ia += dt;
    if (h.st === 'burn') {
      if (h.ia >= h.burn) { h.st = 'die'; h.id = 0; return; }
      if (hitCircle(h.x, h.y, h.Rb)) { h.bt -= dt; if (h.bt <= 0) h.bt = damagePlayer(1) ? .6 : .05; } else h.bt = Math.max(h.bt, .3);
    } else { h.id += dt; if (h.id > .8) h.dead = true; }
  },
  drawUnder(h, t, s) {
    const x = h.x, y = h.y;
    if (h.st === 'fall') {
      const p = Math.min(1, h.age / h.T), pulse = .6 + .4 * Math.sin(h.age * 14);
      ctx.fillStyle = `rgba(0,0,0,${.12 + .3 * p})`; circ(x, y, h.R * (.4 + .6 * p)); ctx.fill();
      ctx.fillStyle = `rgba(255,70,20,${.08 + .2 * p})`; circ(x, y, h.R); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,${90 + 80 * pulse | 0},40,${.6 + .4 * p})`; circ(x, y, h.R); ctx.stroke();
      ctx.setLineDash([7, 7]); ctx.lineDashOffset = -h.age * 25; ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(255,170,70,.65)'; circ(x, y, h.Rb); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,200,120,${p * .9})`; ctx.lineWidth = 2; circ(x, y, h.R + 70 * (1 - p)); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,200,120,.7)'; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.stroke();
      return;
    }
    const f = h.st === 'die' ? 1 - h.id / .8 : 1;                                       // scorched ground with glowing cracks
    let g = ctx.createRadialGradient(x, y, 4, x, y, h.Rb * 1.25); g.addColorStop(0, `rgba(8,4,2,${.85 * f})`); g.addColorStop(.7, `rgba(20,10,6,${.6 * f})`); g.addColorStop(1, 'rgba(20,10,6,0)'); ctx.fillStyle = g; circ(x, y, h.Rb * 1.25); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; g = ctx.createRadialGradient(x, y, 2, x, y, h.Rb); g.addColorStop(0, `rgba(255,120,30,${.5 * f})`); g.addColorStop(1, 'rgba(255,60,10,0)'); ctx.fillStyle = g; circ(x, y, h.Rb); ctx.fill();
    ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(255,${120 + 60 * Math.sin(t * 5) | 0},30,${.75 * f})`; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) quakeCrack(x, y, i / 7 * TAU + h.seed, h.Rb * (.6 + quakeRnd(i + h.seed) * .35), h.seed + i * 5);
    ctx.globalCompositeOperation = 'source-over';
  },
  drawOver(h, t, s) {
    const x = h.x, y = h.y;
    if (h.st === 'fall') {
      const p = Math.min(1, h.age / h.T), e = p * p, ox = -250 * (1 - e), oy = -540 * (1 - e), hx = x + ox, hy = y + oy;
      if (hy < -60) return;
      const sc = .55 + .45 * e, ux = -250 / 595, uy = -540 / 595, L = 170 * sc + 60;
      ctx.globalCompositeOperation = 'lighter';
      let g = ctx.createLinearGradient(hx, hy, hx + ux * L, hy + uy * L); g.addColorStop(0, 'rgba(255,230,160,.95)'); g.addColorStop(.3, 'rgba(255,120,30,.6)'); g.addColorStop(1, 'rgba(180,30,0,0)');
      ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = 26 * sc; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + ux * L, hy + uy * L); ctx.stroke();
      ctx.lineWidth = 10 * sc; ctx.strokeStyle = 'rgba(255,255,220,.5)'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + ux * L * .6, hy + uy * L * .6); ctx.stroke();
      for (let i = 0; i < 12; i++) { const q = (quakeRnd(i + h.seed) + h.age * (1.2 + quakeRnd(i + 3))) % 1; ctx.fillStyle = `rgba(255,${160 + quakeRnd(i) * 80 | 0},60,${1 - q})`; ctx.fillRect(hx + ux * L * q * .9 + (quakeRnd(i + 9) - .5) * 24 * sc, hy + uy * L * q * .9 + (quakeRnd(i + 11) - .5) * 24 * sc, 2.4, 2.4); }
      g = ctx.createRadialGradient(hx, hy, 3, hx, hy, 34 * sc); g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(.4, 'rgba(255,130,40,.5)'); g.addColorStop(1, 'rgba(255,70,10,0)'); ctx.fillStyle = g; circ(hx, hy, 34 * sc); ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.save(); ctx.translate(hx, hy); ctx.scale(sc, sc);
      ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + h.age * 2, r = 14 * (.85 + quakeRnd(i + h.seed) * .3); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
      g = ctx.createRadialGradient(-5, -5, 1, 0, 0, 17); g.addColorStop(0, '#6a4838'); g.addColorStop(.6, '#2a1814'); g.addColorStop(1, '#0c0605'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#ff7a2a'; ctx.lineWidth = 2.4; ctx.shadowColor = '#ff6a20'; ctx.shadowBlur = 12; ctx.stroke(); ctx.restore();
      return;
    }
    const f = h.st === 'die' ? 1 - h.id / .8 : 1;
    if (h.ia < .55) {                                                                   // impact flash and shockwave
      const k = h.ia / .55; ctx.globalCompositeOperation = 'lighter';
      let g = ctx.createRadialGradient(x, y, 2, x, y, 70 * (.5 + k)); g.addColorStop(0, `rgba(255,250,220,${.95 * (1 - k)})`); g.addColorStop(.5, `rgba(255,140,40,${.6 * (1 - k)})`); g.addColorStop(1, 'rgba(255,60,10,0)'); ctx.fillStyle = g; circ(x, y, 70 * (.5 + k)); ctx.fill();
      ctx.strokeStyle = `rgba(255,210,150,${1 - k})`; ctx.lineWidth = 4 * (1 - k) + 1; circ(x, y, 20 + k * 100); ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + h.seed, d = 14 + k * (60 + quakeRnd(i) * 50); ctx.fillStyle = `rgba(255,${150 + quakeRnd(i + 2) * 80 | 0},60,${1 - k})`; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d - k * 20 + k * k * 30, 3, 3); }
      ctx.globalCompositeOperation = 'source-over';
    }
    const spr = meteorFlame(), n = 20, fire = Math.min(1, h.ia / .4) * f; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {                                                       // flames, sorted roughly by depth, flickering
      const a = quakeRnd(i + h.seed) * TAU, d = Math.sqrt(quakeRnd(i + 20 + h.seed)) * h.Rb * .93, fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d * .9;
      const fl = .75 + .25 * Math.sin(t * (8 + quakeRnd(i + 5) * 6) + i), wd = (26 + quakeRnd(i + 40) * 14) * fire * (1 - d / h.Rb * .35), hg = (44 + quakeRnd(i + 60) * 30) * fl * fire;
      ctx.globalAlpha = .85; ctx.drawImage(spr, fx - wd / 2 + Math.sin(t * 6 + i) * 2, fy - hg + 6, wd, hg);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 9; i++) {                                                       // embers and smoke drifting up
      const q = (h.age * (.35 + quakeRnd(i) * .3) + quakeRnd(i + 7)) % 1, ex = x + (quakeRnd(i + 12) - .5) * h.Rb * 1.4 + Math.sin(q * 6 + i) * 8, ey = y - q * 90;
      ctx.fillStyle = `rgba(255,${130 + quakeRnd(i + 3) * 90 | 0},50,${(1 - q) * .9 * f})`; ctx.fillRect(ex, ey, 2.4, 2.4);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) { const q = (h.age * .3 + i / 3) % 1; ctx.fillStyle = `rgba(30,24,22,${.3 * (1 - q) * f})`; circ(x + Math.sin(q * 5 + i * 2) * 14, y - 20 - q * 100, 10 + q * 22); ctx.fill(); }
  },
};

// ---------------- mines ----------------
HZ.mines = {
  label: 'Buried mines', tip: 'Faint glowing cracks hide mines. Get close and they pop up, then erupt.',
  w: 1, max: 2, minDif: 0, gap: 1,
  spawn(s, dif) {
    const n = 4 + Math.round(dif * .8), depth = 380 + 40 * dif, ms = [];
    for (let i = 0, tries = 0; i < n && tries < 80; tries++) {
      const x = 50 + Math.random() * (W - 100), oy = 40 + Math.random() * depth;
      if (ms.some(m => Math.hypot(m.x - x, m.oy - oy) < 125)) continue;
      ms.push({ x, oy, st: 0, t: 0, ph: Math.random() * 6 }); i++;
    }
    addHaz('mines', { y: -depth - 80, ms, armR: 90 + 5 * dif, fuse: .7, margin: depth + 260 });
  },
  update(h, s, dt, dy) {
    for (const m of h.ms) {
      const my = h.y + m.oy;
      if (m.st === 0) { if (Math.hypot(m.x - s.px, my - s.py) < h.armR) { m.st = 1; m.t = 0; } }
      else if (m.st === 1) {
        m.t += dt; m.oy -= dy * .85;                                                  // a primed mine pops loose and hovers, barely scrolling
        if (m.t >= h.fuse) { m.st = 2; m.t = 0; if (hitCircle(m.x, h.y + m.oy, 60)) damagePlayer(2); }
      } else if (m.st === 2) { m.t += dt; if (m.t > .55) { m.st = 3; m.t = 0; } }
    }
  },
  drawUnder(h, t, s) {
    for (const m of h.ms) {
      const y = h.y + m.oy; if (y < -70 || y > H + 70) continue;
      if (m.st === 0) {
        const near = Math.max(0, 1 - Math.hypot(m.x - s.px, y - s.py) / 260), al = .5 + .18 * Math.sin(t * 2.2 + m.ph) + .3 * near;
        ctx.fillStyle = `rgba(6,3,2,${.3 + .15 * near})`; circ(m.x, y, 22); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(m.x, y, 1, m.x, y, 30); g.addColorStop(0, `rgba(255,110,30,${al * .45})`); g.addColorStop(1, 'rgba(255,60,10,0)'); ctx.fillStyle = g; circ(m.x, y, 30); ctx.fill();
        ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(255,${120 + 50 * near | 0},40,${al})`; ctx.lineWidth = 2.2;
        for (let i = 0; i < 6; i++) quakeCrack(m.x, y, i / 6 * TAU + m.ph, 15 + quakeRnd(i + m.ph) * 11, m.ph * 7 + i);
        ctx.globalCompositeOperation = 'source-over';
      } else {                                                                         // blown hole in the ground
        const f = m.st === 3 ? 1 : .6 * Math.min(1, m.t / .2) + (m.st === 1 ? 0 : .4);
        ctx.fillStyle = `rgba(5,3,3,${.55 * f})`; circ(m.x, y + (m.st === 1 ? 0 : 0), 24 * f + 4); ctx.fill();
        if (m.st === 3) { ctx.strokeStyle = 'rgba(255,100,30,.25)'; ctx.lineWidth = 2; circ(m.x, y, 22); ctx.stroke(); }
      }
    }
  },
  drawOver(h, t, s) {
    for (const m of h.ms) {
      const y = h.y + m.oy; if (y < -90 || y > H + 90 || m.st === 0 || m.st === 3) continue;
      if (m.st === 1) {
        const k = m.t / h.fuse, rate = 8 + 26 * k, blink = Math.sin(t * rate) > 0, hov = 10 * Math.min(1, m.t / .15) + Math.sin(t * 7) * 1.2;
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,60,20,${.1 + .16 * k + (blink ? .06 : 0)})`; circ(m.x, y, 60); ctx.fill();   // the blast zone
        ctx.setLineDash([8, 7]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = `rgba(255,90,40,${.75})`; ctx.lineWidth = 2.4; circ(m.x, y, 60); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(255,220,150,${.4 + .5 * k})`; ctx.lineWidth = 2.5; circ(m.x, y, 60 + 40 * (1 - k)); ctx.stroke();                                // contracting countdown ring
        if (m.t < .22) { const q = m.t / .22; ctx.strokeStyle = `rgba(255,255,255,${1 - q})`; ctx.lineWidth = 4; circ(m.x, y, 10 + q * h.armR); ctx.stroke(); }  // arming flash
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(m.x + 5, y + 6, 12, 7, 0, 0, TAU); ctx.fill();                                       // the mine, lifted off the ground
        const my = y - hov, g = ctx.createRadialGradient(m.x - 4, my - 4, 1, m.x, my, 13); g.addColorStop(0, '#6c6258'); g.addColorStop(.6, '#2a2420'); g.addColorStop(1, '#0c0908');
        ctx.fillStyle = g; circ(m.x, my, 12); ctx.fill(); ctx.strokeStyle = '#050303'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.strokeStyle = '#8a7a6a'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * .8; ctx.beginPath(); ctx.moveTo(m.x + Math.cos(a) * 12, my + Math.sin(a) * 12); ctx.lineTo(m.x + Math.cos(a) * 17, my + Math.sin(a) * 17); ctx.stroke(); }
        ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#ff4a10'; ctx.shadowBlur = 14; ctx.fillStyle = blink ? '#ffeacc' : '#ff3a10'; circ(m.x, my, 4.2); ctx.fill(); ctx.shadowBlur = 0;
        ctx.globalCompositeOperation = 'source-over';
      } else {                                                                         // eruption
        const k = m.t / .55, e = Math.min(1, m.t / .1), r = 60 * (.35 + .65 * e);
        ctx.globalCompositeOperation = 'lighter'; let g = ctx.createRadialGradient(m.x, y, 2, m.x, y, r); g.addColorStop(0, `rgba(255,250,215,${1 - k})`); g.addColorStop(.35, `rgba(255,170,50,${.9 * (1 - k)})`); g.addColorStop(.75, `rgba(240,60,20,${.55 * (1 - k)})`); g.addColorStop(1, 'rgba(120,10,0,0)');
        ctx.fillStyle = g; circ(m.x, y, r); ctx.fill();
        ctx.strokeStyle = `rgba(255,200,130,${1 - k})`; ctx.lineWidth = 4 * (1 - k) + 1; circ(m.x, y, 60 * e); ctx.stroke();
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + m.ph, d = 10 + k * (50 + quakeRnd(i + m.ph) * 50); ctx.fillStyle = `rgba(255,${160 + quakeRnd(i) * 80 | 0},60,${1 - k})`; ctx.fillRect(m.x + Math.cos(a) * d, y + Math.sin(a) * d - 30 * Math.sin(k * 3) , 3, 3); }
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(30,24,22,${.4 * (1 - k)})`; circ(m.x, y - 10 - k * 40, 18 + k * 20); ctx.fill();
      }
    }
  },
};

// ===== HAZARD DEFS END =====
