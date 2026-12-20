// ===== Batch C: ruins (spikes, plates, portals), storm (lightning, tornado), cave (bats, shockwave),
// ===== factory (conveyor, press, steam), abyss (angler, tentacle)

// ---------- shared helpers (named spikes* so nothing clashes) ----------
function spikesGlow(x, y, r, c, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
function spikesRR(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function spikesMod(a, n) { return ((a % n) + n) % n; }

// ================= RUINS: spikes =================
const spikesT = 44, spikesN = 11, spikesHoles = [[.3, .3], [.7, .3], [.3, .7], [.7, .7]];
let spikesTiles = null;
function spikesGetTiles() {
  if (spikesTiles) return spikesTiles;
  spikesTiles = []; const T = spikesT;
  for (let v = 0; v < 4; v++) {
    const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'), rn = mk(4100 + v * 31);
    const bg = g.createLinearGradient(0, 0, T, T); bg.addColorStop(0, '#6d6a62'); bg.addColorStop(1, '#3c3a35');
    g.fillStyle = bg; g.fillRect(0, 0, T, T);
    for (let i = 0; i < 90; i++) { g.fillStyle = rn() < .5 ? 'rgba(255,240,200,.08)' : 'rgba(30,20,5,.11)'; g.fillRect(rn() * T, rn() * T, 1 + rn() * 3, 1 + rn() * 3); }
    g.strokeStyle = 'rgba(30,20,5,.4)'; g.lineWidth = 1;
    if (rn() < .7) { g.beginPath(); let cx = rn() * T, cy = 0; g.moveTo(cx, cy); for (let k = 0; k < 4; k++) { cx += (rn() - .5) * 12; cy += T / 4; g.lineTo(cx, cy); } g.stroke(); }
    if (rn() < .4) { g.fillStyle = 'rgba(80,120,50,.35)'; g.beginPath(); g.arc(rn() * T, rn() * T, 4 + rn() * 4, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,240,200,.4)'; g.fillRect(0, 0, T, 2); g.fillRect(0, 0, 2, T);
    g.fillStyle = 'rgba(20,10,0,.55)'; g.fillRect(0, T - 2, T, 2); g.fillRect(T - 2, 0, 2, T);
    for (const [fx, fy] of spikesHoles) {
      const hx = fx * T, hy = fy * T;
      g.fillStyle = 'rgba(255,240,200,.28)'; g.beginPath(); g.arc(hx + .8, hy + .8, 6, 0, TAU); g.fill();
      const rg = g.createRadialGradient(hx - 1, hy - 1, 1, hx, hy, 5.6); rg.addColorStop(0, '#0b0703'); rg.addColorStop(1, '#2a1d0e');
      g.fillStyle = rg; g.beginPath(); g.arc(hx, hy, 5.4, 0, TAU); g.fill();
    }
    spikesTiles.push(c);
  }
  return spikesTiles;
}
function spikesState(h, c, r) {
  const u = spikesMod(h.age + (c / spikesN + r * 0.022) * h.cyc + h.ph, h.cyc), R = h.cyc - h.W - h.U;
  if (u < R) return { st: 0, k: 0 };
  if (u < R + h.W) return { st: 1, k: (u - R) / h.W };
  const v = u - R - h.W;
  return { st: 2, k: ss(0, .12, v) * (1 - ss(h.U - .16, h.U, v)), v };
}
function spikesSpike(x, y, k) {
  const r = 3 + 2.6 * k;
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ell(x + 2.5 + 3 * k, y + 2.5 + 4 * k, r * 1.05, r * .85, .6); ctx.fill();
  ctx.fillStyle = '#2b323d'; circ(x, y - k * 1.5, r + .8); ctx.fill();
  ctx.fillStyle = '#7d8896'; circ(x - r * .12, y - k * 1.5 - r * .12, r * .82); ctx.fill();
  ctx.fillStyle = '#c7d0da'; circ(x - r * .3, y - k * 1.5 - r * .32, r * .5); ctx.fill();
  ctx.fillStyle = '#fff'; circ(x - r * .38, y - k * 1.5 - r * .42, r * .2); ctx.fill();
}
HZ.spikes = {
  label: 'Spike floor', tip: 'Orange tiles spring next; the beat rolls sideways, so ride the quiet stretch.', w: 1.2, max: 2, minDif: 0, gap: 1,
  spawn(s, dif) {
    const rows = 4 + Math.round(dif * .8), cyc = Math.max(2.8, 3.4 - .12 * dif);
    addHaz('spikes', { x: 0, y: -rows * spikesT - 20, rows, cyc, W: .78, U: .9, ph: Math.random() * cyc, seed: (Math.random() * 100) | 0, dmg: dif > 2.6 ? 2 : 1, margin: rows * spikesT + 40 });
  },
  update(h, s, dt, dy) {
    for (let r = 0; r < h.rows; r++) {
      const y = h.y + r * spikesT; if (Math.abs(y + spikesT / 2 - s.py) > spikesT / 2 + s.r + 2) continue;
      for (let c = 0; c < spikesN; c++) {
        const st = spikesState(h, c, r);
        if (st.st === 2 && st.k > .55 && hitRect(c * spikesT - 2 + 3, y + 3, spikesT - 6, spikesT - 6)) damagePlayer(h.dmg, c * spikesT + 20, y + 20);
      }
    }
  },
  drawUnder(h, t) {
    const tiles = spikesGetTiles(), T = spikesT;
    for (let r = 0; r < h.rows; r++) {
      const y = h.y + r * T; if (y > H || y + T < 0) continue;
      for (let c = 0; c < spikesN; c++) {
        const x = c * T - 2; ctx.drawImage(tiles[(c * 3 + r * 5 + h.seed) & 3], x, y);
        const st = spikesState(h, c, r);
        if (st.st === 0) continue;
        if (st.st === 1) {
          const pu = .6 + .4 * Math.sin(t * 16 - st.k * 6);
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,${90 + 30 * st.k | 0},20,${(.05 + .13 * st.k) * pu})`; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
          for (const [fx, fy] of spikesHoles) spikesGlow(x + fx * T, y + fy * T, 11, '255,150,40', .55 * st.k * pu);
          ctx.globalCompositeOperation = 'source-over';
          for (const [fx, fy] of spikesHoles) { ctx.fillStyle = '#b87a35'; circ(x + fx * T, y + fy * T, 1.2 + 2 * st.k * st.k); ctx.fill(); }
        } else {
          if (st.k < 1) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,30,${.18 * (1 - st.k)})`; ctx.fillRect(x + 2, y + 2, T - 4, T - 4); ctx.globalCompositeOperation = 'source-over'; }
          for (const [fx, fy] of spikesHoles) spikesSpike(x + fx * T, y + fy * T, st.k);
        }
      }
    }
    ctx.strokeStyle = 'rgba(255,205,110,.45)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    const y0 = h.y + 1, y1 = h.y + h.rows * T - 1; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.moveTo(0, y1); ctx.lineTo(W, y1); ctx.stroke(); ctx.setLineDash([]);
  },
};

// ================= RUINS: plates =================
const platesS = 54;
function platesPad(x, y, pr, t, i) {
  const S = platesS, hs = S / 2, sk = pr ? 3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.42)'; spikesRR(x - hs + 5 - sk, y - hs + 7 - sk, S, S, 7); ctx.fill();
  ctx.fillStyle = '#2d2112'; spikesRR(x - hs - 4, y - hs - 4, S + 8, S + 8, 9); ctx.fill();
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 1.5; spikesRR(x - hs - 4, y - hs - 4, S + 8, S + 8, 9); ctx.stroke();
  const g = ctx.createLinearGradient(x - hs, y - hs, x + hs, y + hs);
  if (pr) { g.addColorStop(0, '#6a5636'); g.addColorStop(1, '#3d301d'); } else { g.addColorStop(0, '#e6d199'); g.addColorStop(1, '#a58a55'); }
  ctx.fillStyle = g; spikesRR(x - hs + sk, y - hs + sk, S - sk * 2, S - sk * 2, 6); ctx.fill();
  if (!pr) { ctx.strokeStyle = 'rgba(255,250,220,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - hs + 3, y + hs - 4); ctx.lineTo(x - hs + 3, y - hs + 3); ctx.lineTo(x + hs - 4, y - hs + 3); ctx.stroke(); }
  // sun glyph in a recessed gold disc
  const p = pr ? 1 : .5 + .5 * Math.sin(t * 3 + i);
  ctx.fillStyle = pr ? '#2a1c0a' : '#4a3414'; circ(x, y, 18); ctx.fill();
  ctx.strokeStyle = pr ? '#ff9a3a' : '#e6b84a'; ctx.lineWidth = 2.2; circ(x, y, 17); ctx.stroke();
  ctx.fillStyle = pr ? '#ffb050' : '#f3cf6a'; circ(x, y, 6.5); ctx.fill();
  ctx.strokeStyle = pr ? '#ffb050' : '#f3cf6a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + .2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 9.5, y + Math.sin(a) * 9.5); ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.stroke(); }
  ctx.lineCap = 'butt';
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillStyle = '#5a4520'; circ(x + dx * 21, y + dy * 21, 2.6); ctx.fill(); ctx.fillStyle = pr ? '#ff8a2a' : '#e8c060'; circ(x + dx * 21 - .5, y + dy * 21 - .5, 1.6); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter';
  spikesGlow(x, y, pr ? 60 : 38, '255,170,50', pr ? .5 : .12 + .14 * p);
  ctx.globalCompositeOperation = 'source-over';
}
function platesSlit(x, y, side, armed, t) {      // dart spout in the wall: side = +1 on the left wall, -1 on the right
  ctx.save(); ctx.translate(x, y); ctx.scale(side, 1);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ell(4, 6, 26, 15); ctx.fill();
  const g = ctx.createLinearGradient(0, -15, 0, 15); g.addColorStop(0, '#9a7a3c'); g.addColorStop(1, '#4b3a1a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-4, -17); ctx.lineTo(22, -12); ctx.lineTo(28, 0); ctx.lineTo(22, 12); ctx.lineTo(-4, 17); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#241a0a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#0a0602'; ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(28, 0); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = armed ? '#ffd27a' : '#a8741f'; circ(6, -9, 2.4); ctx.fill(); circ(6, 9, 2.4); ctx.fill();
  if (armed) { ctx.globalCompositeOperation = 'lighter'; spikesGlow(22, 0, 34, '255,170,40', .55 + .3 * Math.sin(t * 40)); }
  ctx.restore();
}
function platesDart(x, y, dir) {  // scaled up so it reads
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * 1.3, 1.3);
  ctx.globalCompositeOperation = 'lighter'; const tr = ctx.createLinearGradient(-48, 0, 0, 0); tr.addColorStop(0, 'rgba(255,170,60,0)'); tr.addColorStop(1, 'rgba(255,190,80,.55)');
  ctx.fillStyle = tr; ctx.fillRect(-48, -2.5, 48, 5); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ell(4, 8, 17, 3); ctx.fill();
  ctx.strokeStyle = '#3a2810'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(12, 0); ctx.stroke();
  ctx.strokeStyle = '#b98a4a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#e8eef4'; ctx.beginPath(); ctx.moveTo(10, -4.5); ctx.lineTo(22, 0); ctx.lineTo(10, 4.5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#222a33'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#d0402a'; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-11, -5); ctx.lineTo(-8, 0); ctx.lineTo(-11, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
HZ.plates = {
  label: 'Pressure plates', tip: 'Step on a sun plate and a volley fires across the row ahead 0.4 s later.', w: 1, max: 2, minDif: .3, gap: 1.1,
  spawn(s, dif) {
    const slots = [70, 150, 230, 310, 390]; const n = 2 + (dif > 2 ? 1 : 0) + (dif > 4 ? 1 : 0), xs = [];
    while (xs.length < n) { const c = slots[(Math.random() * slots.length) | 0] + (Math.random() - .5) * 24; if (xs.every(q => Math.abs(q - c) > 70)) xs.push(c); }
    const D = 240 + Math.random() * 50;
    addHaz('plates', { x: 0, y: -D - 110, D, pads: xs.map(x => ({ x, dy: (Math.random() - .5) * 50, pr: false })), trig: -1, fired: -1, nd: 2 + Math.floor(dif / 1.7), vD: 640 + 45 * dif, dmg: dif > 3 ? 2 : 1, margin: 330 });
  },
  update(h, s, dt, dy) {
    if (h.trig < 0) { for (const p of h.pads) if (hitRect(p.x - 24, h.y + p.dy - 24, 48, 48)) { h.trig = h.age; p.pr = true; break; } }
    else for (const p of h.pads) if (!p.pr && hitRect(p.x - 24, h.y + p.dy - 24, 48, 48)) p.pr = true;
    if (h.trig >= 0 && h.fired < 0 && h.age >= h.trig + .4) h.fired = h.age;
    if (h.fired >= 0) {
      const ry = h.y - h.D, tf = h.age - h.fired;
      for (let k = 0; k < h.nd * 2; k++) {
        const dir = k % 2 ? -1 : 1, st = (k >> 1) * .26 + (k % 2 ? .13 : 0), a = tf - st; if (a < 0) continue;
        const x = dir > 0 ? -24 + h.vD * a : W + 24 - h.vD * a;
        if (x < -60 || x > W + 60) continue;
        for (const o of [0, -14, -26]) if (hitCircle(x + o * dir, ry, 6)) { damagePlayer(h.dmg, x, ry); break; }
      }
    }
  },
  drawUnder(h, t) {
    const ry = h.y - h.D, armed = h.trig >= 0 && h.fired < 0;
    platesSlit(0, ry, 1, h.trig >= 0, t); platesSlit(W, ry, -1, h.trig >= 0, t);
    if (armed) { ctx.strokeStyle = `rgba(255,170,50,${.35 + .3 * Math.sin(t * 40)})`; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(W - 30, ry); ctx.stroke(); ctx.setLineDash([]); }
    else if (h.trig < 0) { ctx.strokeStyle = 'rgba(255,200,110,.13)'; ctx.lineWidth = 2; ctx.setLineDash([3, 14]); ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(W - 30, ry); ctx.stroke(); ctx.setLineDash([]); }
    h.pads.forEach((p, i) => platesPad(p.x, h.y + p.dy, p.pr, t, i));
  },
  drawOver(h, t) {
    if (h.fired < 0) return;
    const ry = h.y - h.D, tf = h.age - h.fired;
    for (let k = 0; k < h.nd * 2; k++) {
      const dir = k % 2 ? -1 : 1, st = (k >> 1) * .26 + (k % 2 ? .13 : 0), a = tf - st; if (a < 0) continue;
      const x = dir > 0 ? -24 + h.vD * a : W + 24 - h.vD * a; if (x < -60 || x > W + 60) continue;
      platesDart(x, ry, dir);
    }
  },
};

// ================= RUINS: portals =================
function portalsDraw(x, y, hue, t, dim, ph) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ell(6, 9, 40, 34); ctx.fill();
  ctx.fillStyle = '#2a2014'; circ(0, 0, 39); ctx.fill();
  for (let i = 0; i < 14; i++) {
    ctx.save(); ctx.rotate(i * TAU / 14); ctx.translate(0, -32);
    const g = ctx.createLinearGradient(-8, -6, 8, 6); g.addColorStop(0, '#d9c493'); g.addColorStop(1, '#8c7648');
    ctx.fillStyle = g; spikesRR(-8, -6.5, 16, 13, 3); ctx.fill(); ctx.strokeStyle = '#2a2014'; ctx.lineWidth = 1.5; ctx.stroke();
    const on = Math.sin(t * 3 + i * .9 + ph) > .35 && !dim; ctx.fillStyle = on ? `hsl(${hue} 90% 72%)` : '#5a4a2c'; circ(0, 0, 2); ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = '#2a2014'; ctx.lineWidth = 2; circ(0, 0, 25); ctx.stroke();
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 25); g.addColorStop(0, `hsl(${hue} 85% ${dim ? 20 : 62}%)`); g.addColorStop(.55, `hsl(${hue} 70% ${dim ? 10 : 28}%)`); g.addColorStop(1, '#07030c');
  ctx.fillStyle = g; circ(0, 0, 24.5); ctx.fill();
  ctx.save(); circ(0, 0, 24); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
  for (let a = 0; a < 3; a++) {
    ctx.strokeStyle = `hsla(${hue},95%,${dim ? 40 : 75}%,${dim ? .25 : .7})`; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let r = 2; r <= 25; r += 1.5) { const an = a * TAU / 3 + t * 3.2 * (dim ? .3 : 1) - r * .24 + ph; r === 2 ? ctx.moveTo(Math.cos(an) * r, Math.sin(an) * r) : ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter'; spikesGlow(0, 0, 60, `${hue === 285 ? '170,90,255' : '60,230,190'}`, dim ? .12 : .32 + .1 * Math.sin(t * 5 + ph));
  ctx.restore();
}
function portalsPick(s, bx) {
  for (const d of [0, -44, 44, -88, 88, -132, 132, -176, 176]) {
    const cx = clamp(bx + d, 28, W - 28); let ok = true;
    for (const o of s.obstacles) if (hitsObstacle(o, cx, s.py, s.r + 6) || hitsObstacle(o, cx, s.py - 40, s.r + 6)) { ok = false; break; }
    if (ok) return cx;
  }
  return -1;
}
HZ.portals = {
  label: 'Warp gates', tip: 'Linked rune gates throw you across the floor, so know where you will land.', w: .9, max: 2, minDif: .5, gap: 1,
  spawn(s, dif) {
    const left = Math.random() < .5, xa = 70 + Math.random() * 80, xb = 330 + Math.random() * 80;
    addHaz('portals', { x: 0, y: -100, A: left ? xa : xb, B: left ? xb : xa, hue: Math.random() < .5 ? 285 : 165, ex: null, margin: 140 });
  },
  update(h, s, dt, dy) {
    const cd = s.t < (s._pcd || 0);
    if (h.ex) { h.ex.t += dt; if (h.ex.t > .7) h.ex = null; }
    if (cd) return;
    for (const [from, to] of [[h.A, h.B], [h.B, h.A]]) {
      const ddx = from - s.px, ddy = h.y - s.py, d = Math.hypot(ddx, ddy);
      if (d < 95 && Math.abs(ddy) < 80) s.fx.push += Math.sign(ddx) * 120 * (1 - d / 95);
      if (d < 22 + s.r * .6) {
        const cx = portalsPick(s, to);
        if (cx >= 0) { h.ex = { x: s.px, y: s.py, t: 0, hue: h.hue, x2: cx }; s.px = cx; s.vx = 0; s._pcd = s.t + 1.6; s.floats.push({ x: cx, y: s.py - 34, t: 0, text: 'WARP', color: h.hue === 285 ? '#d6a6ff' : '#8affe0' }); }
        break;
      }
    }
  },
  drawUnder(h, t, s) {
    const x1 = h.A, x2 = h.B; ctx.strokeStyle = `hsla(${h.hue},90%,70%,.4)`; ctx.lineWidth = 2.5; ctx.setLineDash([3, 11]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(x1, h.y); ctx.quadraticCurveTo((x1 + x2) / 2, h.y - 90, x2, h.y); ctx.stroke(); ctx.setLineDash([]);
  },
  drawOver(h, t, s) {
    const dim = s.t < (s._pcd || 0);
    portalsDraw(h.A, h.y, h.hue, t, dim, 0); portalsDraw(h.B, h.y, h.hue, t, dim, 1.7);
    if (h.ex) { const k = h.ex.t / .7; for (const [x, y] of [[h.ex.x, h.ex.y], [h.ex.x2, h.ex.y]]) { ctx.strokeStyle = `hsla(${h.hue},95%,75%,${1 - k})`; ctx.lineWidth = 4 * (1 - k) + 1; circ(x, y, 14 + k * 60); ctx.stroke(); } }
  },
};

// ================= STORM: lightning =================
function lightningBolt(rx, ry, rn) {
  const pts = [], forks = []; let x = rx + (rn() - .5) * 90; const n = 13;
  for (let i = 0; i <= n; i++) { const f = i / n; const y = -30 + (ry + 30) * f; const px = i === n ? rx : x + (rx - x) * f * .35 + (rn() - .5) * 44 * (1 - f * .7); pts.push([px, y]); if (i > 2 && i < n - 1 && rn() < .35) { const fk = [[px, y]]; let fx = px, fy = y; const dir = rn() < .5 ? -1 : 1; for (let j = 0; j < 4; j++) { fx += dir * (10 + rn() * 18); fy += 14 + rn() * 22; fk.push([fx, fy]); } forks.push(fk); } }
  return { pts, forks };
}
function lightningPath(p) { ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); }
HZ.lightning = {
  label: 'Tracking lightning', tip: 'A ring follows you, then locks. Be out of it when the bolt lands.', w: 1, max: 1, minDif: 0, gap: 1.1,
  spawn(s, dif) {
    addHaz('lightning', { fixed: true, rx: 60 + Math.random() * 360, ry: 300, ph: 'track', pt: 0, trk: 1.9 - .1 * dif, lk: Math.max(.75, .95 - .04 * dif), shots: 1 + (dif > 2 ? 1 : 0) + (dif > 4 ? 1 : 0), R: 38 + 3 * dif, spd: 330 + 40 * dif, dmg: dif > 1.5 ? 2 : 1, scars: [], bolt: null, flash: 0, dif });
  },
  update(h, s, dt, dy) {
    for (const c of h.scars) { c.y += dy; c.t += dt; } h.scars = h.scars.filter(c => c.t < 7 && c.y < H + 60);
    h.flash = Math.max(0, h.flash - dt); h.pt += dt;
    if (h.ph === 'track') {
      const tx = s.px + s.vx * .1, ty = s.py, dx = tx - h.rx, dyy = ty - h.ry, d = Math.hypot(dx, dyy), m = Math.min(d, h.spd * dt);
      if (d > .1) { h.rx += dx / d * m; h.ry += dyy / d * m; }
      if (h.pt >= h.trk) { h.ph = 'lock'; h.pt = 0; }
    } else if (h.ph === 'lock') {
      if (h.pt >= h.lk) {
        h.ph = 'strike'; h.pt = 0; h.flash = .3; h.bolt = lightningBolt(h.rx, h.ry, mk((Math.random() * 1e9) | 0)); h.shots--;
        if (hitCircle(h.rx, h.ry, h.R)) damagePlayer(h.dmg, h.rx, h.ry);
        h.scars.push({ x: h.rx, y: h.ry, t: 0, R: h.R });
      }
    } else if (h.ph === 'strike') {
      if (h.pt >= .45) { if (h.shots > 0) { h.ph = 'track'; h.pt = 0; h.trk = 1.1; } else { h.ph = 'done'; h.pt = 0; } }
    } else if (!h.scars.length || h.pt > 8) h.dead = true;
  },
  drawUnder(h, t) {
    for (const c of h.scars) {
      const a = 1 - c.t / 7; ctx.fillStyle = `rgba(8,10,16,${.55 * a})`; ell(c.x, c.y, c.R * .8, c.R * .6); ctx.fill();
      ctx.strokeStyle = `rgba(150,210,255,${.5 * a * a})`; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const an = i * 1.05 + c.x; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(an) * c.R * .7, c.y + Math.sin(an) * c.R * .5); ctx.stroke(); }
    }
  },
  drawOver(h, t) {
    if (h.ph === 'track' || h.ph === 'lock') {
      const lock = h.ph === 'lock', p = lock ? h.pt / h.lk : 0, R = h.R, x = h.rx, y = h.ry;
      if (lock) { ctx.fillStyle = `rgba(255,${200 - 120 * p | 0},60,${.1 + .16 * p * (.6 + .4 * Math.sin(t * 40))})`; circ(x, y, R); ctx.fill(); ctx.strokeStyle = `rgba(255,255,255,${.05 + .15 * p})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - R); ctx.stroke(); }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = lock ? `rgba(255,${170 - 90 * p | 0},60,.95)` : 'rgba(150,225,255,.85)'; ctx.lineWidth = lock ? 3.5 : 2.5; ctx.setLineDash(lock ? [] : [12, 9]); ctx.lineDashOffset = -t * 40;
      circ(x, y, R); ctx.stroke(); ctx.setLineDash([]);
      if (lock) { ctx.strokeStyle = `rgba(255,240,200,${.4 + .5 * p})`; ctx.lineWidth = 2; circ(x, y, R * (1.9 - .9 * p)); ctx.stroke(); }
      ctx.strokeStyle = lock ? 'rgba(255,200,120,.9)' : 'rgba(180,235,255,.8)'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + (lock ? 0 : t * 1.5); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (R - 6), y + Math.sin(a) * (R - 6)); ctx.lineTo(x + Math.cos(a) * (R + 9), y + Math.sin(a) * (R + 9)); ctx.stroke(); }
      const rn = mk(((t * 18) | 0) + 7); ctx.strokeStyle = lock ? 'rgba(255,230,160,.8)' : 'rgba(170,230,255,.7)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { let a = rn() * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); for (let j = 0; j < 4; j++) { a += (rn() - .5) * .5; const rr = R + (j % 2 ? 4 : -5) + rn() * 4; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (h.ph === 'strike' && h.bolt) {
      const k = 1 - h.pt / .45, jit = h.pt < .15 ? 1 : .7 + .3 * Math.sin(t * 90);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const paths = [h.bolt.pts, ...h.bolt.forks];
      for (const [w, col] of [[22, `rgba(90,150,255,${.25 * k * jit})`], [10, `rgba(170,220,255,${.6 * k * jit})`], [4, `rgba(255,255,255,${k * jit})`]]) { ctx.strokeStyle = col; ctx.lineWidth = w; for (const p of paths) { lightningPath(p); ctx.stroke(); } }
      spikesGlow(h.rx, h.ry, h.R * 2.2, '200,225,255', .9 * k);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (h.flash > 0) { ctx.fillStyle = `rgba(225,238,255,${.5 * (h.flash / .3)})`; ctx.fillRect(0, 0, W, H); }
  },
};

// ================= STORM: tornado =================
function tornadoNewDebris(rn) { return { a: rn() * TAU, rad: 50 + rn() * 60, sz: 8 + rn() * 5, kind: (rn() * 3) | 0, rot: rn() * TAU }; }
function tornadoPos(h, d, i) { const a = d.a + h.w * h.age, r = d.rad * (1 + .1 * Math.sin(h.age * 2.2 + i * 1.7)); return [h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, a]; }
function tornadoDrawDebris(x, y, d, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(d.rot + t * 5);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(3, 4, d.sz * 1.2, d.sz * .6); ctx.fill();
  if (d.kind === 0) { ctx.fillStyle = '#7a5a34'; ctx.fillRect(-d.sz * 1.4, -d.sz * .35, d.sz * 2.8, d.sz * .7); ctx.fillStyle = '#b08a56'; ctx.fillRect(-d.sz * 1.4, -d.sz * .35, d.sz * 2.8, d.sz * .25); }
  else if (d.kind === 1) { ctx.fillStyle = '#6a7078'; ctx.beginPath(); ctx.moveTo(-d.sz, -d.sz * .4); ctx.lineTo(0, -d.sz); ctx.lineTo(d.sz, -d.sz * .1); ctx.lineTo(d.sz * .5, d.sz); ctx.lineTo(-d.sz * .8, d.sz * .6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#a9b0b8'; ctx.beginPath(); ctx.moveTo(-d.sz, -d.sz * .4); ctx.lineTo(0, -d.sz); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); }
  else { ctx.fillStyle = '#6f7d3a'; ell(0, 0, d.sz * 1.2, d.sz * .55); ctx.fill(); ctx.fillStyle = '#93a550'; ell(-1, -1, d.sz * .8, d.sz * .25); ctx.fill(); }
  ctx.restore();
}
HZ.tornado = {
  label: 'Tornado', tip: 'It drags you sideways; a glowing chunk marks the line it is about to fling.', w: 1, max: 2, minDif: .4, gap: 1.2,
  spawn(s, dif) {
    const rnSeed = (Math.random() * 1e9) | 0, rn = mk(rnSeed), n = 6 + Math.floor(dif * .8);
    addHaz('tornado', { x: 80 + Math.random() * 320, y: -190, vx: (Math.random() < .5 ? -1 : 1) * (28 + 8 * dif), R: 160 + 10 * dif, w: 1.9 + .15 * dif, deb: Array.from({ length: n }, () => tornadoNewDebris(rn)), mk: null, fl: 2.4, proj: [], dif, margin: 300, rn, rnSeed });
  },
  update(h, s, dt, dy) {
    h.x += h.vx * dt; h.y += 30 * dt; if (h.x < 70) h.vx = Math.abs(h.vx); if (h.x > W - 70) h.vx = -Math.abs(h.vx);
    const d = Math.hypot(s.px - h.x, s.py - h.y);
    if (d < h.R) { const f = 1 - d / h.R; s.fx.push += Math.sign(h.x - s.px) * (170 + 30 * h.dif) * Math.pow(f, 1.1); }
    if (hitCircle(h.x, h.y, 24)) damagePlayer(2, h.x, h.y);
    h.deb.forEach((db, i) => { if (h.mk && h.mk.i === i) return; const p = tornadoPos(h, db, i); if (hitCircle(p[0], p[1], db.sz * .8)) damagePlayer(1, p[0], p[1]); });
    if (h.mk) {
      h.mk.t += dt;
      if (h.mk.t >= .95) { const db = h.deb[h.mk.i], a = h.mk.a, r = h.mk.r, sp = 360 + 20 * h.dif; h.proj.push({ x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, vx: -Math.sin(a) * sp, vy: Math.cos(a) * sp, d: db, life: 3 }); h.deb[h.mk.i] = tornadoNewDebris(h.rn); h.mk = null; h.fl = 3.2 - .3 * h.dif; }
    } else if ((h.fl -= dt) <= 0) { const i = (h.rn() * h.deb.length) | 0, db = h.deb[i], a = db.a + h.w * h.age; h.mk = { i, a, r: db.rad, t: 0 }; }
    for (const p of h.proj) { p.x += p.vx * dt; p.y += dy + p.vy * dt; p.life -= dt; if (hitCircle(p.x, p.y, p.d.sz * .9)) damagePlayer(1, p.x, p.y); }
    h.proj = h.proj.filter(p => p.life > 0 && p.x > -40 && p.x < W + 40 && p.y < H + 60);
  },
  drawUnder(h, t) {
    const g = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.R); g.addColorStop(0, 'rgba(60,66,76,.5)'); g.addColorStop(.6, 'rgba(90,100,112,.18)'); g.addColorStop(1, 'rgba(90,100,112,0)');
    ctx.fillStyle = g; circ(h.x, h.y, h.R); ctx.fill();
    ctx.strokeStyle = 'rgba(190,205,225,.18)'; ctx.lineWidth = 2; ctx.setLineDash([6, 12]); ctx.lineDashOffset = t * 30; circ(h.x, h.y, h.R); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(210,225,245,.22)'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 9; k++) { const a = k * TAU / 9 + t * 1.6, r0 = h.R * (.55 + .4 * ((k * .37 + t * .3) % 1)); ctx.beginPath(); ctx.arc(h.x, h.y, r0, a, a + .5); ctx.stroke(); }
  },
  drawOver(h, t) {
    const x = h.x, y = h.y, FR = 84;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(x + 10, y + 14, FR * .8, FR * .72); ctx.fill();
    const g = ctx.createRadialGradient(x, y, 4, x, y, FR); g.addColorStop(0, 'rgba(30,34,44,.95)'); g.addColorStop(.35, 'rgba(70,80,96,.8)'); g.addColorStop(.75, 'rgba(120,134,152,.4)'); g.addColorStop(1, 'rgba(150,164,184,0)');
    ctx.fillStyle = g; circ(x, y, FR); ctx.fill();
    ctx.lineCap = 'round';
    for (const [w, al] of [[10, .16], [4, .35]]) for (let k = 0; k < 5; k++) { ctx.strokeStyle = `rgba(215,228,245,${al})`; ctx.lineWidth = w; ctx.beginPath(); for (let r = 10; r <= FR; r += 2.5) { const a = k * TAU / 5 + t * 4.2 * (1.4 - r / FR * .8) - r * .05; r === 12 ? ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke(); }
    ctx.lineCap = 'butt';
    const e = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 20); e.addColorStop(0, '#0a0c12'); e.addColorStop(1, 'rgba(20,24,32,0)'); ctx.fillStyle = e; circ(x, y, 20); ctx.fill();
    h.deb.forEach((d, i) => {
      if (h.mk && h.mk.i === i) {
        const a = h.mk.a, r = h.mk.r, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, k = h.mk.t / .95, tx = -Math.sin(a), ty = Math.cos(a);
        ctx.strokeStyle = `rgba(255,${150 - 70 * k | 0},50,${.45 + .4 * Math.sin(t * 24)})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 60; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + tx * 340, py + ty * 340); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalCompositeOperation = 'lighter'; spikesGlow(px, py, 34, '255,140,40', .5 + .3 * k); ctx.globalCompositeOperation = 'source-over';
        tornadoDrawDebris(px + (Math.random() - .5) * 2, py + (Math.random() - .5) * 2, d, t * .2);
      } else { const p = tornadoPos(h, d, i); tornadoDrawDebris(p[0], p[1], d, t); }
    });
    for (const p of h.proj) { ctx.strokeStyle = 'rgba(220,230,245,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .06, p.y - p.vy * .06); ctx.stroke(); tornadoDrawDebris(p.x, p.y, p.d, t * 2); }
  },
};

// ================= CAVE: bats =================
function batsDraw(x, y, dir, tilt, fl) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * 1.55, 1.55); ctx.rotate(tilt);
  const ws = 8 + 13 * (.5 + .5 * Math.sin(fl));
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(6, 20, 14, 5); ctx.fill();
  for (const sg of [-1, 1]) {
    ctx.save(); ctx.scale(1, sg);
    ctx.beginPath(); ctx.moveTo(3, -3); ctx.quadraticCurveTo(2, -ws * .6, -3, -ws); ctx.quadraticCurveTo(-5, -ws * .55, -9, -ws * .78); ctx.quadraticCurveTo(-10, -ws * .35, -13, -ws * .52); ctx.quadraticCurveTo(-12, -ws * .12, -9, -3); ctx.closePath();
    const g = ctx.createLinearGradient(0, -ws, 0, 0); g.addColorStop(0, '#3a2a55'); g.addColorStop(1, '#171024'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#0a0612'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,130,210,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(2, -3); ctx.lineTo(-3, -ws); ctx.moveTo(1, -3); ctx.lineTo(-9, -ws * .78); ctx.moveTo(0, -3); ctx.lineTo(-13, -ws * .52); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#2a1e3a'; ell(0, 0, 9, 4.6); ctx.fill(); ctx.strokeStyle = '#0a0612'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#4a3a64'; ell(-1, -1.4, 6, 1.6); ctx.fill();
  ctx.fillStyle = '#2a1e3a'; circ(8.5, 0, 3.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2a1e3a'; ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(9.5, -7); ctx.lineTo(11, -3); ctx.moveTo(8, 3); ctx.lineTo(9.5, 7); ctx.lineTo(11, 3); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff4a5a'; circ(10.4, -1.5, 1); ctx.fill(); circ(10.4, 1.5, 1); ctx.fill(); spikesGlow(10.4, 0, 8, '255,60,80', .45);
  ctx.restore();
}
function batsPos(h, i, age) {
  const L = h.n * h.sp, x = spikesMod(i * h.sp + h.dir * h.spd * age + h.x0, L) - 70;
  const y = h.y + h.A * Math.sin(x * .026 - age * 3.1 + h.wph);
  return [x, y];
}
HZ.bats = {
  label: 'Bat swarm', tip: 'A rippling line of bats sweeps across; read the wave and slip through a gap.', w: 1, max: 2, minDif: .3, gap: 1,
  spawn(s, dif) {
    const dir = Math.random() < .5 ? -1 : 1, mkRow = (y, d) => addHaz('bats', { x: 0, y, dir: d, n: 5, sp: 130, A: 32 + 5 * dif, spd: 85 + 16 * dif, x0: Math.random() * 650, wph: Math.random() * 6, dmg: dif > 3 ? 2 : 1, margin: 160 });
    mkRow(-130, dir); if (dif > 3) mkRow(-440, -dir);
  },
  update(h, s, dt, dy) {
    for (let i = 0; i < h.n; i++) { const p = batsPos(h, i, h.age); if (p[0] > -20 && p[0] < W + 20 && Math.hypot((s.px - p[0]) / (13 + s.r * .6), (s.py - p[1]) / (10 + s.r * .6)) < 1) damagePlayer(h.dmg, p[0], p[1]); }   // the body and inner wings
  },
  drawUnder(h, t) {
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 12) { const y = h.y + h.A * Math.sin(x * .026 - h.age * 3.1 + h.wph) + 20; x === -10 ? ctx.moveTo(x + 8, y) : ctx.lineTo(x + 8, y); } ctx.stroke(); ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(190,150,255,.14)'; ctx.lineWidth = 2; ctx.setLineDash([4, 10]); ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 12) { const y = h.y + h.A * Math.sin(x * .026 - h.age * 3.1 + h.wph); x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
  },
  drawOver(h, t) {
    for (let i = 0; i < h.n; i++) {
      const p = batsPos(h, i, h.age); if (p[0] < -30 || p[0] > W + 30) continue;
      const slope = h.A * .026 * Math.cos(p[0] * .026 - h.age * 3.1 + h.wph) * h.dir; batsDraw(p[0], p[1], h.dir, Math.atan(slope) * .6, t * 15 + i * 1.9);
    }
  },
};

// ================= CAVE: drip puddles =================
// Small pools, marked by drops falling from the ceiling. Crossing one gives a short, slight burst of speed. Never hurts.
const PUDDLE_RX = 26, PUDDLE_RY = 17, PUDDLE_T = .6, PUDDLE_BOOST = 1.15;
HZ.puddle = {
  label: 'Drip puddles', tip: 'Falling drops mark small puddles. Crossing one makes you a little faster for a moment.', w: 1, max: 2, minDif: 0, gap: .7,
  spawn(s, dif) { addHaz('puddle', { x: 60 + Math.random() * (W - 120), y: -90, boost: 0, used: false, margin: 340 }); },
  update(h, s, dt) {
    if (!h.used && Math.hypot((s.px - h.x) / (PUDDLE_RX + s.r * .4), (s.py - h.y) / (PUDDLE_RY + s.r * .4)) < 1) { h.used = true; h.boost = PUDDLE_T; }
    if (h.boost > 0) { h.boost -= dt; s.fx.speed = Math.max(s.fx.speed, PUDDLE_BOOST); }
  },
  drawUnder(h, t) {
    ctx.fillStyle = 'rgba(90,200,255,.55)'; ell(h.x, h.y, PUDDLE_RX, PUDDLE_RY); ctx.fill();
    ctx.strokeStyle = 'rgba(210,245,255,.95)'; ctx.lineWidth = 2; ctx.stroke();
    const k = (h.age * 1.8) % 1; ctx.strokeStyle = `rgba(230,250,255,${.8 * (1 - k)})`; ctx.lineWidth = 1.5; ell(h.x, h.y, PUDDLE_RX * k, PUDDLE_RY * k); ctx.stroke();   // ripple where the drop lands
  },
  drawOver(h, t) {
    const k = (h.age * 1.8 + .35) % 1, y = h.y - 110 * (1 - k * k);                                   // the falling drop
    ctx.fillStyle = 'rgba(200,240,255,.95)'; ell(h.x, y, 2.6, 5.5); ctx.fill();
  },
};

// ================= CAVE: shockwave =================
const SHOCK_N = 10, SHOCK_HALF = TAU / SHOCK_N / 6, SHOCK_LIVE = 90;   // 10 chunks, each a third of its slot; harmless until the ring is wide enough to slip through
const shockwaveHit = (a, ga, pad) => { const slot = TAU / SHOCK_N, d = ((a - ga) % slot + slot) % slot; return Math.min(d, slot - d) < SHOCK_HALF + pad; };
function shockwaveArc(x, y, r, ga) { ctx.beginPath(); for (let i = 0; i < SHOCK_N; i++) { const m = ga + i * TAU / SHOCK_N; ctx.moveTo(x + Math.cos(m - SHOCK_HALF) * r, y + Math.sin(m - SHOCK_HALF) * r); ctx.arc(x, y, r, m - SHOCK_HALF, m + SHOCK_HALF); } return true; }
function shockwaveCrystal(x, y, t, charge) {
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ell(x + 8, y + 12, 30, 24); ctx.fill();
  const cr = [[-14, 8, 11, 26, -.5], [14, 6, 10, 22, .55], [0, 0, 15, 36, 0], [-5, 12, 8, 18, -.2], [8, 14, 7, 16, .3]];
  for (const [dx, dy, w, h, rot] of cr) {
    ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(rot);
    const g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, '#caa8ff'); g.addColorStop(.5, `hsl(${268 + 20 * charge} 80% ${48 + 22 * charge}%)`); g.addColorStop(1, '#3a1e78');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w * .7, 0); ctx.lineTo(0, -h); ctx.lineTo(w * .7, 0); ctx.lineTo(w * .4, h * .35); ctx.lineTo(-w * .4, h * .35); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1a0a3a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.moveTo(-w * .7, 0); ctx.lineTo(0, -h); ctx.lineTo(-w * .05, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter'; spikesGlow(x, y, 56 + 30 * charge, '190,130,255', .35 + .5 * charge); ctx.globalCompositeOperation = 'source-over';
}
HZ.shockwave = {
  label: 'Shock crystal', tip: 'The crystal charges, then rings of sparks roll out; slip between the sparks.', w: 1, max: 1, minDif: .8, gap: 1.3,
  spawn(s, dif) { addHaz('shockwave', { x: 90 + Math.random() * 300, y: -130, rings: [], next: 1.0, per: Math.max(1.5, 2.1 - .1 * dif), vr: 150 + 18 * dif, ghw: 68 - 2 * dif, dmg: dif > 3 ? 2 : 1, margin: 460 }); },
  update(h, s, dt, dy) {
    const on = h.y > -60 && h.y < 700; if (on) h.next -= dt;
    if (on && h.next <= 0) {
      h.next += h.per; h.rings.push({ r: 20, ga: Math.random() * TAU });
    }
    for (const g of h.rings) g.r += h.vr * dt; h.rings = h.rings.filter(g => g.r < 460);
    if (hitCircle(h.x, h.y, 22)) damagePlayer(1, h.x, h.y);
    const d = Math.hypot(s.px - h.x, s.py - h.y), a = Math.atan2(s.py - h.y, s.px - h.x);
    for (const g of h.rings) {
      if (g.r < SHOCK_LIVE || Math.abs(d - g.r) > 6 + s.r * .8) continue;
      if (shockwaveHit(a, g.ga, s.r * .6 / g.r)) damagePlayer(h.dmg, s.px, s.py);
    }
  },
  drawUnder(h, t) {
    for (const g of h.rings) { const a = 1 - ss(250, 460, g.r); ctx.strokeStyle = `rgba(150,110,230,${.12 * a})`; ctx.lineWidth = 26; if (shockwaveArc(h.x, h.y, g.r, g.ga)) ctx.stroke(); }
  },
  drawOver(h, t) {
    const ch = h.next < .85 && h.y > -60 && h.y < 700 ? 1 - h.next / .85 : 0;
    for (const g of h.rings) {
      if (g.r < 20) continue; const a = (1 - ss(260, 460, g.r)) * (g.r < SHOCK_LIVE ? .35 : 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(150,100,255,${.4 * a})`; ctx.lineWidth = 18; if (shockwaveArc(h.x, h.y, g.r, g.ga)) ctx.stroke();
      ctx.strokeStyle = `rgba(210,180,255,${.9 * a})`; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (ch > 0) { ctx.strokeStyle = `rgba(220,190,255,${.6 * ch})`; ctx.lineWidth = 3; ctx.globalCompositeOperation = 'lighter'; circ(h.x, h.y, 90 - 62 * ch); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    shockwaveCrystal(h.x + (ch > 0 ? (Math.random() - .5) * 2 * ch : 0), h.y, t, ch);
  },
};

// ================= FACTORY: conveyor =================
const conveyorH = 90;
function conveyorSaw(x, y, t, dir) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 11 * dir);
  const n = 14, R = 32; ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, r = i % 2 ? R - 8 : R + 3; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
  const g = ctx.createRadialGradient(-8, -8, 3, 0, 0, R); g.addColorStop(0, '#e6ecf2'); g.addColorStop(1, '#6a7480'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#1e242c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,90,40,.7)'; ctx.lineWidth = 1.5; circ(0, 0, R - 10); ctx.stroke();
  ctx.fillStyle = '#3a424c'; circ(0, 0, 8); ctx.fill(); ctx.fillStyle = '#aab4c0'; circ(-1, -1, 4); ctx.fill();
  ctx.restore();
}
HZ.conveyor = {
  label: 'Conveyor belts', tip: 'Belts shove you sideways, each the opposite way; the saws at the ends bite.', w: 1.1, max: 2, minDif: 0, gap: .95,
  spawn(s, dif) {
    const nb = dif > 2.4 ? 3 : 2, d0 = Math.random() < .5 ? 1 : -1;
    addHaz('conveyor', { x: 0, y: -nb * conveyorH - 30, nb, d0, v: 190 + 28 * dif, dmg: dif > 2.6 ? 2 : 1, margin: nb * conveyorH + 60 });
  },
  update(h, s, dt, dy) {
    for (let i = 0; i < h.nb; i++) {
      const y = h.y + i * conveyorH, dir = h.d0 * (i % 2 ? -1 : 1);
      if (s.py > y - 6 && s.py < y + conveyorH + 6) s.fx.push += dir * h.v;
      const sx = dir > 0 ? W : 0; if (hitCircle(sx, y + conveyorH / 2, 29)) damagePlayer(h.dmg, sx, y + conveyorH / 2);
    }
  },
  drawUnder(h, t) {
    for (let i = 0; i < h.nb; i++) {
      const y = h.y + i * conveyorH, dir = h.d0 * (i % 2 ? -1 : 1); if (y > H || y + conveyorH < 0) continue;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, y + 5, W, conveyorH);
      const g = ctx.createLinearGradient(0, y, 0, y + conveyorH); g.addColorStop(0, '#222830'); g.addColorStop(.5, '#3a424c'); g.addColorStop(1, '#1c2128'); ctx.fillStyle = g; ctx.fillRect(0, y, W, conveyorH);
      const sl = 30, off = spikesMod(h.age * h.v * dir, sl);
      for (let x = -sl + off; x < W + sl; x += sl) { ctx.fillStyle = '#2c333c'; ctx.fillRect(x + 1, y + 12, sl - 2, conveyorH - 24); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(x + 1, y + 12, sl - 2, 3); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + sl - 3, y + 12, 2, conveyorH - 24); }
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,170,60,.55)'; ctx.lineWidth = 6; ctx.lineJoin = 'miter';
      const cs = 96, co = spikesMod(h.age * h.v * dir, cs);
      for (let x = -cs + co; x < W + cs; x += cs) { const cx = x + 40; ctx.beginPath(); ctx.moveTo(cx - 9 * dir, y + conveyorH / 2 - 17); ctx.lineTo(cx + 9 * dir, y + conveyorH / 2); ctx.lineTo(cx - 9 * dir, y + conveyorH / 2 + 17); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      for (const yy of [y, y + conveyorH - 11]) { ctx.fillStyle = '#14161a'; ctx.fillRect(0, yy, W, 11); ctx.fillStyle = '#e8b830'; for (let x = -30 + spikesMod(h.age * h.v * dir * .5, 30); x < W + 30; x += 30) { ctx.beginPath(); ctx.moveTo(x, yy + 11); ctx.lineTo(x + 11, yy); ctx.lineTo(x + 21, yy); ctx.lineTo(x + 10, yy + 11); ctx.closePath(); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, yy, W, 1); }
    }
  },
  drawOver(h, t) {
    for (let i = 0; i < h.nb; i++) {
      const y = h.y + i * conveyorH, dir = h.d0 * (i % 2 ? -1 : 1), sx = dir > 0 ? W : 0, cy = y + conveyorH / 2; if (y > H + 40 || y + conveyorH < -40) continue;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ell(sx + (dir > 0 ? -2 : 2) + 5, cy + 7, 36, 34); ctx.fill();
      conveyorSaw(sx, cy, t, dir);
      ctx.globalCompositeOperation = 'lighter'; spikesGlow(sx, cy, 54, '255,80,30', .22 + .1 * Math.sin(t * 8)); ctx.globalCompositeOperation = 'source-over';
    }
  },
};

// ================= FACTORY: press =================
const pressHH = 74, pressCX = [103, 377], pressPil = [206, 274];
function pressPhase(h, k) {      // returns { st, p } for corridor k (0 or 1): closure amount p in 0..1
  const T = h.T, u = spikesMod(h.age + h.ph + k * T / 2, T), a = h.s0, w = .85, sl = .13, ho = .5, re = .7;
  if (u < a) return { st: 'open', p: 0 };
  if (u < a + w) return { st: 'warn', p: -ss(0, 1, (u - a) / w) * .1, k: (u - a) / w };
  if (u < a + w + sl) { const q = (u - a - w) / sl; return { st: 'slam', p: -.1 + 1.1 * q * q }; }
  if (u < a + w + sl + ho) return { st: 'shut', p: 1 };
  const q = (u - a - w - sl - ho) / re; return { st: 'retract', p: 1 - ss(0, 1, q) };
}
function pressHead(x0, x1, y, dir, p, t, st) {      // a piston body from the wall/pillar edge x0 to its head at x1
  const hh = pressHH, w = Math.abs(x1 - x0), L = Math.min(x0, x1);
  if (w < 1) return;
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(L + 6, y - hh / 2 + 8, w, hh);
  const g = ctx.createLinearGradient(0, y - hh / 2, 0, y + hh / 2); g.addColorStop(0, '#9aa6b4'); g.addColorStop(.2, '#c9d3de'); g.addColorStop(.55, '#6c7886'); g.addColorStop(1, '#343c46');
  ctx.fillStyle = g; ctx.fillRect(L, y - hh / 2, w, hh);
  ctx.strokeStyle = 'rgba(20,24,30,.55)'; ctx.lineWidth = 2; for (let x = L + 14 - (dir > 0 ? 0 : 0); x < L + w - 16; x += 22) { ctx.beginPath(); ctx.moveTo(x, y - hh / 2 + 3); ctx.lineTo(x, y + hh / 2 - 3); ctx.stroke(); }
  const hx = dir > 0 ? x1 - 30 : x1, hd = ctx.createLinearGradient(0, y - hh / 2, 0, y + hh / 2); hd.addColorStop(0, '#f0b820'); hd.addColorStop(1, '#a87810');
  ctx.save(); ctx.beginPath(); ctx.rect(Math.max(hx, L), y - hh / 2, Math.min(30, w), hh); ctx.clip(); ctx.fillStyle = '#14161a'; ctx.fillRect(hx, y - hh / 2, 30, hh);
  ctx.fillStyle = hd; for (let yy = y - hh / 2 - 20; yy < y + hh / 2; yy += 22) { ctx.beginPath(); ctx.moveTo(hx, yy + 22); ctx.lineTo(hx + 30, yy); ctx.lineTo(hx + 30, yy + 11); ctx.lineTo(hx, yy + 33); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = '#12151a'; ctx.lineWidth = 2.5; ctx.strokeRect(L, y - hh / 2, w, hh); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(L, y - hh / 2 + 1, w, 3);
  for (const yy of [y - hh / 2 + 9, y + hh / 2 - 9]) { ctx.fillStyle = '#4a5460'; circ(dir > 0 ? x1 - 6 : x1 + 6, yy, 3); ctx.fill(); }
  if (st === 'warn') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,30,${.18 + .18 * Math.sin(t * 28)})`; ctx.fillRect(hx, y - hh / 2, 30, hh); ctx.globalCompositeOperation = 'source-over'; }
}
HZ.press = {
  label: 'Piston presses', tip: 'Two gates, one always green: switch to the open corridor before the lamps turn red.', w: 1.1, max: 2, minDif: .6, gap: 1.2,
  spawn(s, dif) { const T = Math.max(2.4, 3.2 - .12 * dif); addHaz('press', { x: 0, y: -80, T, s0: Math.max(.45, 1.0 - .11 * dif), ph: Math.random() * T, gopen: 180 - 6 * dif, dmg: 2, margin: 120 }); },
  update(h, s, dt, dy) {
    if (Math.abs(h.y - s.py) > pressHH / 2 + s.r + 6) return;
    for (const [k, cx] of pressCX.entries()) {
      const ph = pressPhase(h, k), prot = (206 - h.gopen) / 2, half = h.gopen / 2 + (0 - 0), cl = prot + ph.p * (103 - prot);
      const lw = k === 0 ? 0 : 274, lr = k === 0 ? 206 : 480;           // corridor extents: left [0,206], right [274,480]
      const a = lw + cl, b = lr - cl;                                     // open space is [a, b]
      if (hitRect(lw, h.y - pressHH / 2, Math.max(0, a - lw), pressHH) || hitRect(b, h.y - pressHH / 2, Math.max(0, lr - b), pressHH)) damagePlayer(h.dmg, s.px, h.y);
    }
    if (hitRect(206, h.y - pressHH / 2, 68, pressHH)) damagePlayer(h.dmg, s.px, h.y);
  },
  drawUnder(h, t) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, h.y - pressHH / 2 - 6, W, pressHH + 12);
    ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < W; x += 16) ctx.fillRect(x, h.y - pressHH / 2 - 6, 1, pressHH + 12);
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const ph = pressPhase(h, k), prot = (206 - h.gopen) / 2, cl = prot + ph.p * (103 - prot), lw = k === 0 ? 0 : 274, lr = k === 0 ? 206 : 480;
      ctx.fillStyle = ph.st === 'open' ? 'rgba(60,220,110,.22)' : ph.st === 'warn' ? `rgba(255,150,30,${Math.sin(t * 22) > 0 ? .3 : .08})` : 'rgba(255,40,30,.2)';
      ctx.fillRect(lw + cl, h.y - pressHH / 2, Math.max(0, lr - lw - cl * 2), pressHH);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  drawOver(h, t) {
    const y = h.y, hh = pressHH;
    for (const [k] of pressCX.entries()) {
      const ph = pressPhase(h, k), prot = (206 - h.gopen) / 2, cl = prot + ph.p * (103 - prot), lw = k === 0 ? 0 : 274, lr = k === 0 ? 206 : 480;
      pressHead(lw, lw + cl, y, 1, ph.p, t, ph.st); pressHead(lr, lr - cl, y, -1, ph.p, t, ph.st);
      const cx = (lw + lr) / 2, col = ph.st === 'open' ? [80, 255, 120] : ph.st === 'warn' ? (Math.sin(t * 22) > 0 ? [255, 160, 30] : [90, 50, 10]) : [255, 50, 40];
      const ly = y - hh / 2 - 15;
      ctx.fillStyle = '#14161a'; spikesRR(cx - 34, ly - 12, 68, 24, 10); ctx.fill(); ctx.strokeStyle = '#6a7480'; ctx.lineWidth = 1.5; ctx.stroke();
      for (const dx of [-18, 18]) { ctx.fillStyle = `rgb(${col})`; circ(cx + dx, ly, 8); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; spikesGlow(cx + dx, ly, 22, col.join(','), ph.st === 'shut' || ph.st === 'retract' ? .35 : .6); ctx.globalCompositeOperation = 'source-over'; }
      if (ph.st === 'open') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(80,255,120,.4)'; ctx.lineWidth = 3; for (const o of [0, 14]) { ctx.beginPath(); ctx.moveTo(cx - 10, y - 8 + o - 6); ctx.lineTo(cx, y + 2 + o - 6); ctx.lineTo(cx + 10, y - 8 + o - 6); ctx.stroke(); } ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(206 + 6, y - hh / 2 + 8, 68, hh);
    const g = ctx.createLinearGradient(206, 0, 274, 0); g.addColorStop(0, '#5a6674'); g.addColorStop(.5, '#8995a4'); g.addColorStop(1, '#3a424c'); ctx.fillStyle = g; ctx.fillRect(206, y - hh / 2, 68, hh);
    ctx.strokeStyle = '#12151a'; ctx.lineWidth = 2.5; ctx.strokeRect(206, y - hh / 2, 68, hh);
    ctx.fillStyle = '#e8b830'; for (let yy = y - hh / 2 + 6; yy < y + hh / 2 - 8; yy += 18) { ctx.fillRect(214, yy, 52, 7); } ctx.fillStyle = '#14161a'; for (let yy = y - hh / 2 + 13; yy < y + hh / 2 - 8; yy += 18) ctx.fillRect(214, yy, 52, 4);
  },
};

// ================= FACTORY: steam =================
function steamState(h, c, r) {
  const col = h.dir > 0 ? c : h.nc - 1 - c, u = spikesMod(h.age + h.ph - col * h.dl - r * h.rl, h.Tc);
  if (u < h.wn) return { st: 1, k: u / h.wn };
  if (u < h.wn + h.bu) return { st: 2, k: (u - h.wn) / h.bu };
  return { st: 0, k: 0 };
}
HZ.steam = {
  label: 'Steam vents', tip: 'Vents burst in a rolling sequence; watch the rings fill and run with the wave.', w: 1, max: 2, minDif: .4, gap: 1.1,
  spawn(s, dif) {
    const dl = .34 - .012 * dif, nc = 6;
    addHaz('steam', { x: 0, y: -(1 + (dif > 2.5 ? 1 : 0)) * 110 - 60, nr: dif > 2.5 ? 3 : 2, nc, dir: Math.random() < .5 ? 1 : -1, dl, rl: .17, wn: .85, bu: .95, Tc: nc * dl + 1.3, ph: Math.random() * 3, R: 38 + 2 * dif, dmg: dif > 3 ? 2 : 1, margin: 360, seed: (Math.random() * 99) | 0 });
  },
  update(h, s, dt, dy) {
    for (let r = 0; r < h.nr; r++) {
      const y = h.y + r * 110; if (Math.abs(y - s.py) > h.R + 30) continue;
      for (let c = 0; c < h.nc; c++) { const st = steamState(h, c, r); if (st.st === 2 && st.k > .06 && st.k < .92 && hitCircle(40 + c * 80, y, h.R * .85)) damagePlayer(h.dmg, 40 + c * 80, y); }
    }
  },
  drawUnder(h, t) {
    ctx.fillStyle = '#2a2e34'; for (let r = 0; r < h.nr; r++) { const y = h.y + r * 110; ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, y - 5, W, 14); ctx.fillStyle = '#5a636e'; ctx.fillRect(0, y - 7, W, 11); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(0, y - 7, W, 2); }
    for (let r = 0; r < h.nr; r++) for (let c = 0; c < h.nc; c++) {
      const x = 40 + c * 80, y = h.y + r * 110, st = steamState(h, c, r), sh = st.st === 1 ? (Math.random() - .5) * 2.2 * st.k : 0;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; circ(x + 4, y + 6, 22); ctx.fill();
      ctx.fillStyle = '#3a424c'; circ(x, y, 22); ctx.fill(); ctx.strokeStyle = '#14181d'; ctx.lineWidth = 2.5; ctx.stroke();
      const g = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, 18); g.addColorStop(0, '#aab4c0'); g.addColorStop(1, '#4a5460'); ctx.fillStyle = g; circ(x + sh, y, 17); ctx.fill();
      ctx.fillStyle = '#0c0e12'; for (let k = 0; k < 4; k++) { ctx.fillRect(x - 12 + sh, y - 9 + k * 5, 24, 2.4); }
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6; ctx.fillStyle = '#6a7480'; circ(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 1.8); ctx.fill(); }
      if (st.st === 1) { ctx.globalCompositeOperation = 'lighter'; spikesGlow(x, y, 40, '255,110,30', .25 + .45 * st.k); ctx.strokeStyle = `rgba(255,${180 - 90 * st.k | 0},40,.95)`; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, 28, -Math.PI / 2, -Math.PI / 2 + TAU * st.k); ctx.stroke(); ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(255,200,120,.2)'; ctx.lineWidth = 1.5; circ(x, y, h.R); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    }
  },
  drawOver(h, t) {
    for (let r = 0; r < h.nr; r++) for (let c = 0; c < h.nc; c++) {
      const x = 40 + c * 80, y = h.y + r * 110, st = steamState(h, c, r), rn = mk(h.seed * 131 + c * 7 + r * 19);
      if (st.st === 1) { for (let k = 0; k < 3; k++) { const a = (t * 2 + k * .33 + c) % 1; ctx.fillStyle = `rgba(235,240,245,${.35 * (1 - a) * st.k})`; circ(x + (rn() - .5) * 8, y - a * 22, 4 + a * 7); ctx.fill(); } }
      if (st.st === 2) {
        const k = st.k, e = ss(0, .18, k), fade = 1 - ss(.72, 1, k), R = h.R * (.3 + .72 * e);
        for (let b = 0; b < 8; b++) { const a = b * TAU / 8 + rn() * 1.5 + t * 1.2, d = R * (.2 + .6 * rn()), br = R * (.42 + .3 * rn()), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
          const g = ctx.createRadialGradient(bx - br * .25, by - br * .3, 1, bx, by, br); g.addColorStop(0, `rgba(255,255,255,${.95 * fade})`); g.addColorStop(.6, `rgba(225,232,240,${.7 * fade})`); g.addColorStop(1, `rgba(190,200,215,0)`); ctx.fillStyle = g; circ(bx, by, br); ctx.fill(); }
        const gg = ctx.createRadialGradient(x, y, 1, x, y, R * .7); gg.addColorStop(0, `rgba(255,230,170,${.7 * fade * (1 - e * .4)})`); gg.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = gg; circ(x, y, R * .7); ctx.fill();
      }
    }
  },
};

// ================= ABYSS: angler =================
function anglerLure(h, t) { return [h.x + Math.sin(t * 1.6 + h.seed) * 12, h.y + 148 + Math.sin(t * 2.3 + h.seed) * 5]; }
function anglerBody(x, y, t, tell, seed) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ell(10, 14, 56, 74); ctx.fill();
  const sh = tell > 0 ? (Math.random() - .5) * 3 * tell : 0; ctx.translate(sh, 0);
  ctx.fillStyle = '#04080f'; ctx.beginPath(); ctx.moveTo(-14, -78); ctx.lineTo(0, -58); ctx.lineTo(14, -78); ctx.lineTo(8, -40); ctx.lineTo(-8, -40); ctx.closePath(); ctx.fill();
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * 38, -10); ctx.lineTo(sg * 78, 6 + Math.sin(t * 3 + sg) * 6); ctx.lineTo(sg * 66, 28); ctx.lineTo(sg * 38, 22); ctx.closePath(); ctx.fill(); }
  const g = ctx.createRadialGradient(-12, -14, 6, 0, 0, 74); g.addColorStop(0, '#0b1626'); g.addColorStop(.7, '#050b14'); g.addColorStop(1, '#02050a');
  ctx.fillStyle = g; ell(0, 0, 50, 70); ctx.fill();
  ctx.strokeStyle = 'rgba(70,140,190,.45)'; ctx.lineWidth = 2; ell(0, 0, 50, 70); ctx.stroke();
  const rn = mk(seed * 17 + 3); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) { const a = rn() * TAU, d = .55 + .4 * rn(); ctx.fillStyle = `rgba(90,230,255,${.1 + .22 * (.5 + .5 * Math.sin(t * 2 + i))})`; circ(Math.cos(a) * 46 * d, Math.sin(a) * 66 * d, 1.4); ctx.fill(); }
  const ec = tell > 0 ? '255,110,50' : '210,255,120'; for (const sg of [-1, 1]) { spikesGlow(sg * 26, 36, 14, ec, tell > 0 ? .9 : .4); ctx.fillStyle = `rgb(${ec})`; circ(sg * 26, 36, 3.2); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(210,225,240,.28)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 40, 34, .25, Math.PI - .25); ctx.stroke();
  for (let i = 0; i < 9; i++) { const a = .35 + i * (Math.PI - .7) / 8; ctx.fillStyle = 'rgba(220,235,245,.4)'; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34 - 1.5, 40 + Math.sin(a) * 34); ctx.lineTo(Math.cos(a) * 34 + 1.5, 40 + Math.sin(a) * 34); ctx.lineTo(Math.cos(a) * 34, 40 + Math.sin(a) * 34 + 5); ctx.fill(); }
  ctx.restore();
}
function anglerMaw(x, y, open, t, snap) {       // open: 0 closed .. 1 gaping; seen from above: a toothed ring around a dark throat
  const rx = 62 * (.25 + .75 * open), ry = 48 * (.25 + .75 * open);
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ell(8, 10, rx + 12, ry + 10); ctx.fill();
  ctx.fillStyle = '#05080f'; ell(0, 0, rx + 10, ry + 10); ctx.fill(); ctx.strokeStyle = 'rgba(90,160,210,.5)'; ctx.lineWidth = 2; ctx.stroke();
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx); g.addColorStop(0, '#1a0206'); g.addColorStop(1, '#5a0c1a'); ctx.fillStyle = g; ell(0, 0, rx, ry); ctx.fill();
  const n = 20; ctx.fillStyle = '#e9f1f6'; ctx.strokeStyle = '#1a2230'; ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) { const a = i * TAU / n, c = Math.cos(a), s = Math.sin(a), len = 12 + 5 * (i % 2); ctx.beginPath(); ctx.moveTo((rx + 4) * c - s * 3.4, (ry + 4) * s + c * 3.4); ctx.lineTo((rx + 4) * c + s * 3.4, (ry + 4) * s - c * 3.4); ctx.lineTo((rx - len * .5 * (snap ? 1.6 : 1)) * c, (ry - len * .5 * (snap ? 1.6 : 1)) * s); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
HZ.angler = {
  label: 'Anglerfish', tip: 'The pale lure is bait. Get close and the jaws lunge, so veer away when its eyes flare.', w: 1, max: 2, minDif: .5, gap: 1.2,
  spawn(s, dif) { addHaz('angler', { x: 90 + Math.random() * 300, y: -250, st: 'idle', ts: 0, seed: (Math.random() * 90) | 0, tell: .9 - .03 * dif, zr: 56 + 2 * dif, trig: 175 + 8 * dif, dmg: 2, margin: 420, ax: 0 }); },
  update(h, s, dt, dy) {
    h.y -= dy * .55; h.ts += dt;
    const lure = anglerLure(h, h.age);
    if (h.st === 'idle') { if (h.ts > .6 && Math.hypot(s.px - lure[0], s.py - lure[1]) < h.trig && lure[1] < s.py + 40 && lure[1] > 80) { h.st = 'tell'; h.ts = 0; } }
    else if (h.st === 'tell') { h.zx = lure[0]; h.zy = lure[1]; if (h.ts >= h.tell) { h.st = 'snap'; h.ts = 0; if (hitCircle(h.zx, h.zy, h.zr)) damagePlayer(h.dmg, h.zx, h.zy); } }
    else if (h.st === 'snap') { h.zy += dy * .45; if (h.ts >= .45) { h.st = 'recover'; h.ts = 0; } }
    else if (h.st === 'recover' && h.ts >= 1.8) { h.st = 'idle'; h.ts = 0; }
  },
  drawUnder(h, t) {
    const tell = h.st === 'tell' ? h.ts / h.tell : 0;
    anglerBody(h.x, h.y, t, tell, h.seed);
  },
  drawOver(h, t) {
    const lure = anglerLure(h, t), tell = h.st === 'tell' ? h.ts / h.tell : 0, lit = h.st === 'recover' ? .35 : 1;
    ctx.strokeStyle = '#06101c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(h.x, h.y + 52); ctx.quadraticCurveTo(h.x + 34, h.y + 125, lure[0], lure[1] - 5); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,170,210,.5)'; ctx.lineWidth = 1; ctx.stroke(); ctx.lineCap = 'butt';
    const fl = 1 + .25 * Math.sin(t * 7 + h.seed) + tell * 1.2;
    ctx.globalCompositeOperation = 'lighter'; spikesGlow(lure[0], lure[1], 46 * fl * lit, '255,160,225', .5 * lit + .3 * tell); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ff9fd8'; circ(lure[0], lure[1], 7.5); ctx.fill(); ctx.fillStyle = '#fff4fb'; circ(lure[0] - 1.5, lure[1] - 1.5, 4.2 + tell * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,235,.6)'; ctx.lineWidth = 1; for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + t * 1.3; ctx.beginPath(); ctx.moveTo(lure[0] + Math.cos(a) * 8, lure[1] + Math.sin(a) * 8); ctx.quadraticCurveTo(lure[0] + Math.cos(a + .6) * 13, lure[1] + Math.sin(a + .6) * 13, lure[0] + Math.cos(a + .2) * 17, lure[1] + Math.sin(a + .2) * 17); ctx.stroke(); }
    if (h.st === 'tell') {
      const k = h.ts / h.tell; ctx.strokeStyle = `rgba(255,70,110,${.3 + .5 * k})`; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30; circ(h.zx, h.zy, h.zr); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = `rgba(255,40,80,${.05 + .14 * k})`; circ(h.zx, h.zy, h.zr); ctx.fill();
      ctx.save(); ctx.globalAlpha = .25 + .5 * k; anglerMaw(h.zx, h.zy - 0, .3 + .7 * k, t, false); ctx.restore();
    }
    if (h.st === 'snap') {
      const k = h.ts / .45, close = ss(0, .25, k), ret = ss(.5, 1, k), jy = h.zy; ctx.save(); ctx.globalAlpha = 1 - ret * .9;
      ctx.strokeStyle = '#05080f'; ctx.lineWidth = 36; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(h.x, h.y + 40); ctx.lineTo(h.zx, jy - 6); ctx.stroke(); ctx.lineCap = 'butt';
      anglerMaw(h.zx, jy, 1 - .82 * close, t, true); ctx.restore();
      if (k < .25) { ctx.globalCompositeOperation = 'lighter'; spikesGlow(h.zx, jy, 80, '255,200,230', .5 * (1 - k * 4)); ctx.globalCompositeOperation = 'source-over'; }
    }
  },
};

// ================= ABYSS: tentacle =================
function tentacleAngle(h, q) { return h.th0 + (h.th1 - h.th0) * ss(0, 1, clamp(q, 0, 1)) * 1; }
function tentacleCompute(h, age) {
  const sw = h.Tw, n = 16, pts = [];
  let q = (age - sw) / h.Ts, len;
  if (age < sw) { len = 42 * ss(0, 1, age / sw); q = 0; } else if (q < 1) len = h.L * ss(0, .14, q); else len = h.L * (1 - ss(1, 1.25, q));
  let x = h.bx, y = h.by; pts.push({ x, y, w: 24 });
  for (let i = 0; i < n; i++) {
    const f = (i + .5) / n, th = tentacleAngle(h, q - .17 * f) + (age >= sw ? .1 * Math.sin(age * 3 - i * .5) * f : .08 * Math.sin(age * 4 - i)) + (f > .72 ? .9 * Math.pow((f - .72) / .28, 2) * h.curl : 0);
    x += h.sx * Math.cos(th) * len / n; y += Math.sin(th) * len / n; pts.push({ x, y, w: Math.max(4, 24 * (1 - .8 * f)), th });
  }
  return pts;
}
HZ.tentacle = {
  label: 'Giant tentacle', tip: 'A tentacle swings out of the dark; hide beyond its reach or under its swing.', w: 1, max: 2, minDif: .6, gap: 1.2,
  spawn(s, dif) {
    const sx = Math.random() < .5 ? 1 : -1, by = 320 + Math.random() * 150;
    const h = addHaz('tentacle', { fixed: true, x: 0, y: 0, sx, bx: sx > 0 ? -6 : W + 6, by, L: 300 + 6 * dif, th0: -1.25, th1: 1.0, Tw: Math.max(.95, 1.35 - .08 * dif), Ts: 3.1 - .2 * dif, curl: sx * (Math.random() < .5 ? 1 : -1) * 0 + (Math.random() < .5 ? 1 : -1), dmg: dif > 2 ? 2 : 1, pts: null });
    h.pts = tentacleCompute(h, 0);
  },
  update(h, s, dt, dy) {
    h.pts = tentacleCompute(h, h.age); if (h.age > h.Tw + h.Ts * 1.3) { h.dead = true; return; }
    if (h.age > h.Tw + .1 && h.age < h.Tw + h.Ts * 1.1) {
      for (let i = 1; i < h.pts.length; i++) { const a = h.pts[i - 1], b = h.pts[i]; for (const f of [0, .5]) if (hitCircle(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, b.w * .85)) { damagePlayer(h.dmg, b.x, b.y); return; } }
    }
  },
  drawOver(h, t) {
    const age = h.age, P = h.pts; if (!P) return;
    if (age < h.Tw + h.Ts * .9) {
      const q = Math.max(0, (age - h.Tw) / h.Ts), a0 = q <= 0 ? h.th0 : tentacleAngle(h, q), warn = age < h.Tw ? age / h.Tw : 1, fade = 1 - ss(.8, 1, q);
      ctx.save(); ctx.beginPath(); ctx.moveTo(h.bx, h.by); const a1 = h.th1, steps = 24;
      for (let i = 0; i <= steps; i++) { const th = a0 + (a1 - a0) * i / steps; ctx.lineTo(h.bx + h.sx * Math.cos(th) * h.L, h.by + Math.sin(th) * h.L); } ctx.closePath();
      ctx.fillStyle = `rgba(120,30,90,${(.06 + .08 * Math.sin(t * 10 * warn)) * fade})`; ctx.fill(); ctx.strokeStyle = `rgba(255,90,170,${(.25 + .35 * (age < h.Tw ? warn : .4)) * fade})`; ctx.lineWidth = 2.5; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 25; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    const pw = x => x; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,.35)'; circ(h.bx + 6 * h.sx * -1 + 8, h.by + 10, 40); ctx.fill();
    ctx.save(); ctx.translate(9, 12); ctx.strokeStyle = 'rgba(0,0,0,.32)'; for (let i = 1; i < P.length; i++) { ctx.lineWidth = P[i].w * 2.1; ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke(); } ctx.restore();
    for (let i = 1; i < P.length; i++) { ctx.strokeStyle = '#0c0418'; ctx.lineWidth = P[i].w * 2 + 5; ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke(); }
    ctx.fillStyle = '#0c0418'; circ(h.bx, h.by, 44); ctx.fill();
    for (let i = 1; i < P.length; i++) { const f = i / P.length; ctx.strokeStyle = `hsl(${292 - 25 * f} ${46 + 14 * f}% ${20 + 9 * f}%)`; ctx.lineWidth = P[i].w * 2; ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke(); }
    ctx.fillStyle = '#3a1450'; circ(h.bx, h.by, 39); ctx.fill();
    for (let i = 1; i < P.length; i++) { const f = i / P.length; ctx.strokeStyle = `hsl(${305 - 20 * f} 52% ${38 + 12 * f}%)`; ctx.lineWidth = P[i].w * .85; ctx.beginPath(); ctx.moveTo(P[i - 1].x - 2.5, P[i - 1].y - 3.5); ctx.lineTo(P[i].x - 2.5, P[i].y - 3.5); ctx.stroke(); }
    ctx.lineCap = 'butt';
    for (let i = 1; i < P.length; i++) {
      const p = P[i], pp = P[i - 1], dx = p.x - pp.x, dyy = p.y - pp.y, d = Math.hypot(dx, dyy) || 1, nx = -dyy / d, ny = dx / d, o = p.w * .52 * h.curl * h.sx;
      if (p.w > 4.5) { ctx.fillStyle = '#f0c4e0'; circ(p.x + nx * o, p.y + ny * o, p.w * .32); ctx.fill(); ctx.fillStyle = '#7a2a66'; circ(p.x + nx * o, p.y + ny * o, p.w * .15); ctx.fill(); }
      if (i % 2 === 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(90,240,255,${.5 + .4 * Math.sin(t * 4 + i)})`; circ(p.x - nx * o * .8, p.y - ny * o * .8, 1.9); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    }
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 1; ctx.fillStyle = '#f0c4e0'; circ(h.bx + h.sx * Math.cos(a) * 24, h.by + Math.sin(a) * 24, 3.6); ctx.fill(); ctx.fillStyle = '#7a2a66'; circ(h.bx + h.sx * Math.cos(a) * 24, h.by + Math.sin(a) * 24, 1.6); ctx.fill(); }
  },
};

// ---- D\hz_D.js ----
