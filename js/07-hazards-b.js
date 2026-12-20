// ===== shared helpers (hzB prefix) =====
const hzBC = {};
function hzBSprite(key, w, h, fn) {
  let c = hzBC[key]; if (c) return c;
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), sv = ctx; ctx = g;
  try { fn(g, w, h); } finally { ctx = sv; }
  return (hzBC[key] = c);
}
function hzBSeg(px, py, ax, ay, bx, by) {            // distance from a point to a segment
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; let t = ((px - ax) * dx + (py - ay) * dy) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
const hzBLerp = (a, b, t) => a + (b - a) * t;
function hzBShadow(x, y, rx, ry, a) { ctx.fillStyle = `rgba(0,0,0,${a || .3})`; ell(x, y, rx, ry); ctx.fill(); }
function hzBGlow(x, y, r, col, a) {                    // additive soft glow
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}

// =====================================================================  SWAMP: spores
function sporesPuff() {
  return hzBSprite('sporePuff', 96, 96, (g, w, h) => {
    const gr = g.createRadialGradient(48, 48, 2, 48, 48, 48);
    gr.addColorStop(0, 'rgba(255,190,255,.62)'); gr.addColorStop(.4, 'rgba(214,100,236,.40)'); gr.addColorStop(.75, 'rgba(140,50,190,.16)'); gr.addColorStop(1, 'rgba(100,30,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
function sporesPod(h, t, k) {                          // the fungal pod; k = 0..1 swelling
  const x = h.x, y = h.y, sc = 1 + .55 * k, sh = k > .2 ? Math.sin(t * 60) * 1.6 * k : 0;
  ctx.save(); ctx.translate(x + sh, y);
  hzBShadow(7, 9, 24 * sc, 14 * sc, .32);
  ctx.strokeStyle = '#1c2a14'; ctx.lineWidth = 5; ctx.lineCap = 'round';           // root tendrils
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + h.seed; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.quadraticCurveTo(Math.cos(a + .4) * 24, Math.sin(a + .4) * 24, Math.cos(a) * 34, Math.sin(a) * 30); ctx.stroke(); }
  ctx.strokeStyle = '#3b5a28'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + h.seed; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.quadraticCurveTo(Math.cos(a + .4) * 24, Math.sin(a + .4) * 24, Math.cos(a) * 34, Math.sin(a) * 30); ctx.stroke(); }
  ctx.scale(sc, sc);
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 22);
  g.addColorStop(0, `hsl(${300 - 30 * k} 70% ${62 + 14 * k}%)`); g.addColorStop(.55, `hsl(${290 - 40 * k} 55% ${38 + 12 * k}%)`); g.addColorStop(1, '#2a1638');
  ctx.fillStyle = g; ell(0, 0, 20, 18); ctx.fill(); ctx.strokeStyle = 'rgba(15,6,25,.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(20,6,30,.45)'; ctx.lineWidth = 1.4;                       // ribs
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(i * 5.2, 0, 3 + Math.abs(i) * .6, 16 - Math.abs(i) * 1.6, 0, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + h.seed, d = 8 + (i % 2) * 5; ctx.fillStyle = `rgba(255,${200 + 40 * k | 0},255,${.35 + .5 * k})`; circ(Math.cos(a) * d, Math.sin(a) * d * .85, 1.8 + k * 1.2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ell(-7, -8, 6, 3, -.6); ctx.fill();
  ctx.restore();
  if (k > 0) hzBGlow(x, y, 48 + 40 * k, 'rgba(255,120,235,A)', .25 + .5 * k);
}
HZ.spores = {
  label: 'Spore pods', tip: 'Pods burst into clouds that flip your steering.', w: 1.15, max: 3, minDif: 0, gap: .95,
  spawn(s, dif) {
    const n = 1 + (dif > 1.6 ? 1 : 0) + (dif > 3.3 ? 1 : 0); let lx = s.px;
    for (let i = 0; i < n; i++) {
      let x, tries = 0; do { x = 70 + Math.random() * 340; } while (Math.abs(x - lx) < 150 && ++tries < 8); lx = x;
      addHaz('spores', { x, y: -70 - i * 250, stage: 0, R: 72 + 10 * dif, swell: Math.max(.75, 1.15 - .08 * dif), life: 5.2 + .5 * dif, drift: (Math.random() < .5 ? -1 : 1) * (16 + 7 * dif), seed: Math.random() * 100, margin: 200, cr: 0, inside: false });
    }
  },
  update(h, s, dt, dy) {
    if (h.stage === 0) { if (h.y > 70) { h.stage = 1; h.t1 = h.age; } return; }
    if (h.stage === 1) { if (h.age - h.t1 >= h.swell) { h.stage = 2; h.t2 = h.age; s.bursts.push({ x: h.x, y: h.y, t: 0, big: true }); } return; }
    const c = h.age - h.t2;
    if (c > h.life) { h.dead = true; return; }
    h.x = clamp(h.x + h.drift * dt * (.55 + .45 * Math.sin(c * .9 + h.seed)), -30, W + 30);
    const fade = 1 - ss(h.life - 1.2, h.life, c);
    h.cr = h.R * (1 - Math.pow(1 - Math.min(1, c / .55), 3)) * (.75 + .25 * fade);
    h.fade = fade;
    h.inside = Math.hypot(s.px - h.x, s.py - h.y) < h.cr * .86;
    if (h.inside) s.fx.reverse = true;
  },
  drawUnder(h, t, s) {
    if (h.stage > 1) { ctx.fillStyle = 'rgba(60,10,70,.14)'; circ(h.x, h.y, h.cr * .8); ctx.fill(); return; }
    const k = h.stage === 1 ? clamp((h.age - h.t1) / h.swell, 0, 1) : 0;
    sporesPod(h, t, k);
    if (h.stage === 1) {                                 // the cloud to come, drawn as a dashed warning ring
      ctx.strokeStyle = `rgba(255,150,230,${.25 + .5 * k})`; ctx.lineWidth = 2.5; ctx.setLineDash([9, 8]); ctx.lineDashOffset = -t * 30;
      circ(h.x, h.y, h.R * (.5 + .5 * k)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = `rgba(255,120,220,${.06 + .08 * k})`; circ(h.x, h.y, h.R * (.5 + .5 * k)); ctx.fill();
    }
  },
  drawOver(h, t, s) {
    if (h.stage < 2) return;
    const c = h.age - h.t2, cr = h.cr, puff = sporesPuff(), fade = h.fade;
    ctx.save();
    for (let i = 0; i < 17; i++) {
      const a0 = i * 2.399 + h.seed, fr = .22 + .78 * ((i * .618) % 1), a = a0 + c * (.28 + .1 * (i % 3)) * (i % 2 ? 1 : -1);
      const sz = cr * (.55 + .3 * ((i * .37) % 1)) * (.9 + .1 * Math.sin(c * 2 + i));
      ctx.globalAlpha = (.55 + .25 * Math.sin(c * 1.7 + i)) * fade;
      ctx.drawImage(puff, h.x + Math.cos(a) * fr * cr * .7 - sz, h.y + Math.sin(a) * fr * cr * .7 - sz, sz * 2, sz * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {                     // drifting motes
      const a = i * 1.7 + c * (.5 + (i % 5) * .13), d = cr * (.15 + ((i * .413) % 1) * .8), tw = .5 + .5 * Math.sin(c * 5 + i * 3);
      ctx.fillStyle = `rgba(255,${170 + (i % 3) * 30},255,${(.25 + .6 * tw) * fade})`; const sx = h.x + Math.cos(a) * d, sy = h.y + Math.sin(a) * d * .9 - (c * 12 + i * 7) % 18;
      ctx.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4);
    }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = `rgba(255,140,235,${.55 * fade})`; ctx.lineWidth = 2; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -c * 24;
    circ(h.x, h.y, cr * .9); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255,170,240,${.7 * fade})`; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⇄', h.x, h.y - cr * .9 - 6);
    ctx.restore();
    if (h.inside) {                                      // the ship is dosed: pulsing halo and flipped arrows
      ctx.save(); const p = .5 + .5 * Math.sin(t * 10);
      ctx.strokeStyle = `rgba(255,120,230,${.5 + .4 * p})`; ctx.lineWidth = 3; circ(s.px, s.py, s.r + 8 + 4 * p); ctx.stroke();
      ctx.fillStyle = '#ffd0f4'; ctx.font = '700 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⇄', s.px, s.py - s.r - 18);
      hzBGlow(s.px, s.py, 60, 'rgba(255,100,220,A)', .3);
      ctx.restore();
    }
  },
};

// =====================================================================  SWAMP: gator
function gatorPool(v) {
  return hzBSprite('gatorPool' + v, 280, 200, (g, w, h) => {
    const rn = mk(77 + v * 31), cx = 140, cy = 100;
    const rim = blob(cx, cy, 98, 22, .16, rn);
    ctx.fillStyle = '#3a301c'; polyPath(rim.map(p => [cx + (p[0] - cx) * 1.0, cy + (p[1] - cy) * 1.0 * .72])); ctx.fill();    // mud bank
    const pool = blob(cx, cy, 86, 22, .13, rn);
    const pts = pool.map(p => [cx + (p[0] - cx), cy + (p[1] - cy) * .7]);
    const gr = ctx.createRadialGradient(cx - 14, cy - 10, 8, cx, cy, 92); gr.addColorStop(0, '#0d1c12'); gr.addColorStop(.6, '#1d3a22'); gr.addColorStop(1, '#3d5a2c');
    ctx.fillStyle = gr; polyPath(pts); ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,6,.7)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(190,255,160,.10)'; ell(cx - 22, cy - 18, 38, 14, -.2); ctx.fill();
    for (let i = 0; i < 70; i++) {                       // duckweed scum
      const a = rn() * TAU, d = Math.sqrt(rn()) * 80; const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .66;
      ctx.fillStyle = `rgba(${120 + rn() * 60 | 0},${190 + rn() * 50 | 0},${70 + rn() * 40 | 0},${.35 + rn() * .4})`; circ(x, y, 1.4 + rn() * 2.2); ctx.fill();
    }
    for (let i = 0; i < 3; i++) {                        // lily pads
      const a = rn() * TAU, d = 30 + rn() * 38, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .6, r = 9 + rn() * 6, rot = rn() * TAU;
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ell(x + 2, y + 3, r, r * .8); ctx.fill();
      ctx.fillStyle = '#4c9a3c'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, rot + .25, rot + TAU - .25); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#27561f'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = 'rgba(210,255,170,.25)'; circ(x - r * .25, y - r * .25, r * .45); ctx.fill();
      if (i === 0) { ctx.fillStyle = '#ffd0e8'; circ(x, y, 3.2); ctx.fill(); ctx.fillStyle = '#ffeaa0'; circ(x, y, 1.3); ctx.fill(); }
    }
    for (let i = 0; i < 14; i++) {                       // reeds and cattails round the bank
      const a = rn() * TAU, x = cx + Math.cos(a) * 92, y = cy + Math.sin(a) * 64, l = 18 + rn() * 14;
      ctx.strokeStyle = i % 3 ? '#4a7a2e' : '#7aa83c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 5 - 3, y - l); ctx.stroke();
      if (i % 4 === 0) { ctx.fillStyle = '#5a3a1c'; ell(x + Math.cos(a) * 5 - 3, y - l, 2.4, 6); ctx.fill(); }
    }
  });
}
function gatorBody(len, ext, jaw, t, dir) {             // top-down gator, drawn with its snout at the local origin pointing +x (call after translate/rotate)
  const Lb = 128, N = 26, sw = (u) => Math.sin(u * 5.2 - t * 9) * u * u * 9;
  const wd = u => u < .14 ? 7 + u * 55 : u < .32 ? 14.7 + (u - .14) * 28 : u < .6 ? 19.7 - (u - .32) * 12 : 16.3 * Math.pow(Math.max(0, 1 - (u - .6) / .4), .8) + 1.2;
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) { const u = i / N, x = -u * Lb, w = wd(u), y = sw(u); top.push([x, y - w]); bot.push([x, y + w]); }
  hzBShadow(8, 14, 70, 20, .3);
  ctx.save(); ctx.translate(0, 0);
  for (const sd of [-1, 1]) for (const uu of [.32, .6]) {  // legs
    const lu = uu, x = -lu * Lb, y = sw(lu) + sd * (wd(lu) - 1), lg = 15, a = sd * (.9 + .25 * Math.sin(t * 9 + uu * 9));
    ctx.fillStyle = '#243a1a'; ctx.strokeStyle = '#0c1608'; ctx.lineWidth = 1.5; ctx.save(); ctx.translate(x, y); ctx.rotate(a * (uu > .5 ? 1.3 : .8)); ctx.beginPath(); ctx.ellipse(0, sd * lg * .6, 5.5, lg * .65, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8d0a0'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(k * 3, sd * (lg * 1.2), 1.5, 0, TAU); ctx.fill(); } ctx.restore();
  }
  const pts = top.concat(bot.reverse());
  const g = ctx.createLinearGradient(0, -22, 0, 22); g.addColorStop(0, '#6c8a3a'); g.addColorStop(.4, '#3f5d28'); g.addColorStop(1, '#1d3016');
  ctx.fillStyle = g; polyPath(pts); ctx.fill(); ctx.strokeStyle = '#0b1507'; ctx.lineWidth = 2.2; ctx.stroke();
  for (let i = 1; i < N - 2; i++) {                     // armoured scutes
    const u = i / N, x = -u * Lb, y = sw(u), w = wd(u) * .78;
    for (const sd of [-.42, .42]) { ctx.fillStyle = ((i + (sd > 0)) % 2) ? '#2a431b' : '#3a5524'; ell(x, y + sd * w, 3 + w * .15, 2.6 + w * .08); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = 'rgba(210,255,150,.3)'; circ(x - 1, y + sd * w - 1, 1.1); ctx.fill(); }
  }
  ctx.fillStyle = 'rgba(210,255,150,.12)'; ell(-Lb * .38, -4, Lb * .3, 4); ctx.fill();
  // head: the snout is a wedge; the jaw opens with `jaw`
  const j = jaw * 9;
  ctx.fillStyle = '#e8e2b6'; ctx.beginPath(); ctx.moveTo(-14, 7); ctx.quadraticCurveTo(-3, 11 + j, 0, 6 + j * .4); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();       // lower jaw
  if (jaw > .1) { ctx.fillStyle = '#8a1a2a'; ctx.beginPath(); ctx.moveTo(-14, 3); ctx.lineTo(0, 1); ctx.lineTo(0, 5 + j * .5); ctx.lineTo(-13, 7 + j * .8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(-1 - k * 2.2, 3 + k * .15); ctx.lineTo(-2 - k * 2.2, 6 + j * .4); ctx.lineTo(-3 - k * 2.2, 3); ctx.fill(); } }
  ctx.fillStyle = '#4f7030'; ctx.strokeStyle = '#0b1507'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1, 0); ctx.quadraticCurveTo(1, -6, -6, -8); ctx.lineTo(-16, -13); ctx.lineTo(-16, 13); ctx.lineTo(-6, 8 + j * .3); ctx.quadraticCurveTo(1, 6, 1, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b2a12'; circ(-1, -2.5, 1.2); ctx.fill(); circ(-1, 2.5, 1.2); ctx.fill();     // nostrils
  for (const sd of [-1, 1]) { ctx.fillStyle = '#3a5a24'; ctx.strokeStyle = '#0b1507'; ctx.lineWidth = 1.4; circ(-12, sd * 9, 4.6); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffe14a'; circ(-12.5, sd * 9, 2.5); ctx.fill(); ctx.fillStyle = '#100'; ell(-12.5, sd * 9, .8, 2.2); ctx.fill(); }
  ctx.restore();
}
HZ.gator = {
  label: 'Gator pool', tip: 'Two eyes watch you. When they glow, leave the lane.', w: 1.1, max: 2, minDif: 0, gap: 1.05,
  spawn(s, dif) {
    const x = clamp(s.px + (Math.random() - .5) * 220, 110, 370);
    addHaz('gator', { x, y: -110, v: Math.floor(Math.random() * 2), state: 'watch', ex: 0, ey: 0, lock: 0.95 - .07 * dif > .75 ? .95 - .07 * dif : .75, reach: 250 + 28 * dif, ext: 0, dir: [0, 1], laneLen: 0, margin: 260, jaw: 0, seed: Math.random() * 10 });
  },
  update(h, s, dt, dy) {
    const dx = s.px - h.x; h.ex += (clamp(dx * .12, -18, 18) - h.ex) * Math.min(1, dt * 5); h.ey += (clamp((s.py - h.y) * .04, -6, 10) - h.ey) * Math.min(1, dt * 5);
    if (h.state === 'watch') {
      if (h.age > .5 && h.y > -40 && h.y < s.py + 20) {
        const tx = s.px, ty = s.py - s.speed * (h.lock + .1), d = Math.hypot(tx - h.x, ty - h.y);
        if (d < h.reach - 30 && d > 40) { const L = Math.min(h.reach, d + 90); h.dir = [(tx - h.x) / d, (ty - h.y) / d]; h.laneLen = L; h.state = 'lock'; h.t0 = h.age; }
      }
    } else if (h.state === 'lock') { if (h.age - h.t0 >= h.lock) { h.state = 'lunge'; h.t0 = h.age; s.bursts.push({ x: h.x, y: h.y, t: 0 }); } }
    else if (h.state === 'lunge') { const u = (h.age - h.t0) / .26; h.ext = h.laneLen * (1 - Math.pow(1 - Math.min(1, u), 3)); h.jaw = Math.min(1, u * 1.5); if (u >= 1) { h.state = 'hold'; h.t0 = h.age; } }
    else if (h.state === 'hold') { h.jaw = 1 - (h.age - h.t0) / .12 * .6; if (h.age - h.t0 > .12) { h.state = 'back'; h.t0 = h.age; } }
    else if (h.state === 'back') { const u = (h.age - h.t0) / .55; h.ext = h.laneLen * (1 - Math.min(1, u)); h.jaw = .1; if (u >= 1) { h.state = 'done'; h.ext = 0; } }
    if (h.ext > 40) {
      const hx = h.x + h.dir[0] * (h.ext - 10), hy = h.y + h.dir[1] * (h.ext - 10), tx = hx - h.dir[0] * 120, ty = hy - h.dir[1] * 120;
      if (hzBSeg(s.px, s.py, hx, hy, tx, ty) < 14 + s.r * .8) damagePlayer(2, hx, hy);
    }
  },
  drawUnder(h, t, s) {
    const sp = gatorPool(h.v); ctx.drawImage(sp, h.x - 140, h.y - 100);
    if (h.state === 'lock') {
      const k = clamp((h.age - h.t0) / h.lock, 0, 1), d = h.dir, L = h.laneLen, px = -d[1], py = d[0], w = 24;
      ctx.save(); ctx.translate(h.x, h.y);
      ctx.fillStyle = `rgba(255,90,40,${.08 + .16 * k})`; ctx.beginPath(); ctx.moveTo(px * w, py * w); ctx.lineTo(d[0] * L + px * w, d[1] * L + py * w); ctx.lineTo(d[0] * L - px * w, d[1] * L - py * w); ctx.lineTo(-px * w, -py * w); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,140,60,${.35 + .5 * k})`; ctx.lineWidth = 2; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 40;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(px * w * sd, py * w * sd); ctx.lineTo(d[0] * L + px * w * sd, d[1] * L + py * w * sd); ctx.stroke(); }
      ctx.setLineDash([]); ctx.fillStyle = `rgba(255,200,120,${.4 + .5 * k})`;
      for (let i = 1; i <= 5; i++) { const f = (i - 1 + ((t * 2) % 1)) / 5 * L * .97 + L * .03; ctx.save(); ctx.translate(d[0] * f, d[1] * f); ctx.rotate(Math.atan2(d[1], d[0])); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill(); ctx.restore(); }
      ctx.restore();
    }
  },
  drawOver(h, t, s) {
    const x = h.x, y = h.y, glow = h.state === 'lock' ? clamp((h.age - h.t0) / h.lock, 0, 1) : (h.state === 'lunge' || h.state === 'hold') ? 1 : 0;
    ctx.save();
    for (let i = 0; i < 3; i++) { const p = ((t * (.5 + glow * 1.2) + i / 3) % 1); ctx.strokeStyle = `rgba(200,255,190,${(1 - p) * (.22 + .3 * glow)})`; ctx.lineWidth = 1.6; ell(x + h.ex, y + 3 + h.ey, 16 + p * (30 + glow * 12), 6 + p * (11 + glow * 4)); ctx.stroke(); }
    if (h.ext > 0) {                                      // the gator itself
      const a = Math.atan2(h.dir[1], h.dir[0]), vis = clamp(h.ext / 60, 0, 1);
      { const tl = Math.max(0, h.ext - 130), dx = h.dir[0], dy = h.dir[1];     // churned wake between the pool and the tail
        if (tl > 4) { const g = ctx.createLinearGradient(x, y, x + dx * tl, y + dy * tl); g.addColorStop(0, 'rgba(210,255,200,.55)'); g.addColorStop(1, 'rgba(210,255,200,.05)');
          ctx.strokeStyle = g; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx * tl, y + dy * tl); ctx.stroke(); } }
      ctx.save(); ctx.globalAlpha = vis; ctx.translate(x + h.dir[0] * (h.ext - 10), y + h.dir[1] * (h.ext - 10)); ctx.rotate(a);
      gatorBody(0, h.ext, h.jaw, t, h.dir); ctx.restore();
      const hx = x + h.dir[0] * h.ext, hy = y + h.dir[1] * h.ext;
      ctx.strokeStyle = 'rgba(220,255,210,.5)'; ctx.lineWidth = 2; ell(x, y + 2, 30 + h.ext * .04, 12); ctx.stroke();
      ctx.fillStyle = 'rgba(230,255,230,.55)'; for (let i = 0; i < 8; i++) { const aa = i * .8 + h.seed + t * 2, d = 18 + (i % 3) * 8; circ(hx + Math.cos(aa) * d, hy + Math.sin(aa) * d * .6, 2 + (i % 2)); ctx.fill(); }
    } else if (h.state !== 'done') {
      for (const sd of [-1, 1]) {                         // the eyes: two knobs breaking the water
        const ex = x + h.ex + sd * 11, ey = y + h.ey - 1;
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(ex + 2, ey + 4, 7, 4); ctx.fill();
        ctx.fillStyle = '#35511f'; ctx.strokeStyle = '#0b1507'; ctx.lineWidth = 1.6; ell(ex, ey + 1, 6.4, 5.4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = glow > 0 ? `rgb(255,${190 - 90 * glow | 0},${40})` : '#e8d84a'; circ(ex, ey, 3.4); ctx.fill();
        ctx.fillStyle = '#120'; ell(ex, ey, .9, 2.8); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)'; circ(ex - 1.1, ey - 1.2, .9); ctx.fill();
        if (glow > 0) hzBGlow(ex, ey, 20 + 14 * glow, 'rgba(255,110,30,A)', .5 + .4 * glow);
      }
      ctx.fillStyle = '#2e4a1c'; ell(x + h.ex, y + h.ey + 7, 8, 3); ctx.fill();   // snout tip
    }
    ctx.restore();
  },
};


// =====================================================================  CITY: traffic
function trafficRR(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const TRAFFIC_COLS = [['#d9a21b', '#ffe070'], ['#2f5fa8', '#7fb0f0'], ['#9a2f2a', '#e0786a'], ['#d6d8dc', '#ffffff'], ['#2a2e36', '#6a7484'], ['#2f7a52', '#7fd0a0']];
function trafficSprite(ci, van) {                         // a car seen from above, nose pointing DOWN the screen
  const bw = van ? 52 : 46, bl = van ? 122 : 88;
  return hzBSprite('car' + ci + (van ? 'v' : 'c'), bw + 20, bl + 20, (g, w, h) => {
    const c = TRAFFIC_COLS[ci % TRAFFIC_COLS.length]; ctx.translate(10, 10);
    ctx.fillStyle = 'rgba(0,0,0,.36)'; trafficRR(5, 7, bw, bl, 12); ctx.fill();
    const gr = ctx.createLinearGradient(0, 0, bw, 0); gr.addColorStop(0, c[1]); gr.addColorStop(.35, c[0]); gr.addColorStop(1, c[0]);
    ctx.fillStyle = gr; trafficRR(0, 0, bw, bl, 12); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; trafficRR(3, 3, bw - 6, bl - 6, 10); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.stroke();
    if (!van) {
      ctx.fillStyle = '#12202e'; ctx.beginPath(); ctx.moveTo(7, bl * .60); ctx.lineTo(bw - 7, bl * .60); ctx.lineTo(bw - 10, bl * .43); ctx.lineTo(10, bl * .43); ctx.closePath(); ctx.fill();       // windscreen
      ctx.fillStyle = '#0f1822'; ctx.beginPath(); ctx.moveTo(10, bl * .22); ctx.lineTo(bw - 10, bl * .22); ctx.lineTo(bw - 7, bl * .13); ctx.lineTo(7, bl * .13); ctx.closePath(); ctx.fill();               // rear glass
      const rg = ctx.createLinearGradient(0, 0, bw, 0); rg.addColorStop(0, c[1]); rg.addColorStop(1, c[0]); ctx.fillStyle = rg; trafficRR(9, bl * .23, bw - 18, bl * .2, 5); ctx.fill();          // roof
      ctx.fillStyle = 'rgba(160,210,255,.35)'; ctx.beginPath(); ctx.moveTo(10, bl * .58); ctx.lineTo(22, bl * .58); ctx.lineTo(26, bl * .44); ctx.lineTo(12, bl * .44); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bw / 2, bl * .62); ctx.lineTo(bw / 2, bl - 8); ctx.stroke();                                            // bonnet line
      if (ci === 0) { ctx.fillStyle = '#fff6c0'; trafficRR(bw / 2 - 8, bl * .31, 16, 7, 2); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke(); }                          // taxi lamp
    } else {
      ctx.fillStyle = '#12202e'; ctx.beginPath(); ctx.moveTo(6, bl - 10); ctx.lineTo(bw - 6, bl - 10); ctx.lineTo(bw - 9, bl - 32); ctx.lineTo(9, bl - 32); ctx.closePath(); ctx.fill();
      const rg = ctx.createLinearGradient(0, 0, bw, 0); rg.addColorStop(0, c[1]); rg.addColorStop(.5, c[0]); rg.addColorStop(1, c[0]); ctx.fillStyle = rg; trafficRR(5, 8, bw - 10, bl - 44, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.5; for (let y = 22; y < bl - 40; y += 14) { ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(bw - 8, y); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.18)'; trafficRR(7, 10, 10, bl - 48, 4); ctx.fill();
    }
    ctx.fillStyle = '#333'; for (const sx of [-4, bw]) { trafficRR(sx, bl - (van ? 36 : 30), 4, 8, 2); ctx.fill(); }          // mirrors
    ctx.fillStyle = '#fff8c8'; ctx.shadowColor = '#fff2a0'; ctx.shadowBlur = 8; for (const sx of [4, bw - 14]) { trafficRR(sx, bl - 5, 10, 5, 2); ctx.fill(); } ctx.shadowBlur = 0;      // headlights
    ctx.fillStyle = '#6a1010'; for (const sx of [4, bw - 12]) { trafficRR(sx, 1, 8, 4, 1.5); ctx.fill(); }
  });
}
const TRAFFIC_LANES = [82, 184, 295, 397];
HZ.traffic = {
  label: 'Oncoming traffic', tip: 'Lit lanes mean a car is coming. Stay out of them.', w: 1.2, max: 6, minDif: 0, gap: .95,
  spawn(s, dif) {
    const w0 = Math.max(.85, 1.3 - .09 * dif), waves = dif > 1.8 ? 2 : 1;
    for (let wv = 0; wv < waves; wv++) {
      const n = wv === 0 ? 1 + (dif > .7 ? 1 : 0) : 1 + (dif > 3.4 ? 1 : 0), pick = [];
      const idx = [0, 1, 2, 3].sort(() => Math.random() - .5);
      for (const i of idx) { if (pick.length >= n) break; if (pick.every(p => Math.abs(p - i) > 1)) pick.push(i); }
      pick.forEach((lane, k) => {
        const van = Math.random() < .12 + .07 * dif, w = van ? 52 : 46, l = van ? 122 : 88, wt = w0 + k * .12 + wv * .75;
        addHaz('traffic', { x: TRAFFIC_LANES[lane], y: -l / 2 - 24, w, l, van, ci: Math.floor(Math.random() * 6), wait: wt, w0: wt, v: 240 + 46 * dif + Math.random() * 70, margin: 160 });
      });
    }
  },
  update(h, s, dt, dy) {
    if (h.wait > 0) { h.wait -= dt; h.y -= dy; return; }
    h.y += h.v * dt;
    if (hitRect(h.x - h.w / 2 + 3, h.y - h.l / 2 + 3, h.w - 6, h.l - 6)) damagePlayer(h.van && diffNow() > 3 ? 3 : 2, h.x, h.y);
  },
  drawUnder(h, t, s) {
    if (h.wait > 0) {                                      // a lit lane: the warning
      const p = 1 - h.wait / h.w0, fl = .55 + .45 * Math.sin(t * (14 + 14 * p));
      ctx.save(); const g = ctx.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, `rgba(255,200,70,${(.16 + .26 * p) * fl})`); g.addColorStop(1, 'rgba(255,200,70,0)');
      ctx.fillStyle = g; ctx.fillRect(h.x - 34, 0, 68, 640);
      ctx.strokeStyle = `rgba(255,190,60,${.35 + .45 * p})`; ctx.lineWidth = 2; ctx.setLineDash([16, 12]); ctx.lineDashOffset = t * 90;
      for (const sd of [-34, 34]) { ctx.beginPath(); ctx.moveTo(h.x + sd, 0); ctx.lineTo(h.x + sd, 600); ctx.stroke(); }
      ctx.restore(); return;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';                          // headlight beams on the tarmac
    const by = h.y + h.l / 2 - 4, g = ctx.createLinearGradient(0, by, 0, by + 230); g.addColorStop(0, 'rgba(255,240,170,.42)'); g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(h.x - h.w / 2 + 2, by); ctx.lineTo(h.x - h.w / 2 - 22, by + 230); ctx.lineTo(h.x + h.w / 2 + 22, by + 230); ctx.lineTo(h.x + h.w / 2 - 2, by); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  drawOver(h, t, s) {
    if (h.wait > 0) {
      const p = 1 - h.wait / h.w0, fl = Math.sin(t * (14 + 14 * p)) > -.2 ? 1 : .35, k = (t * 3) % 1;
      hzBGlow(h.x, 0, 90, 'rgba(255,230,140,A)', (.35 + .5 * p) * fl);
      ctx.save(); ctx.fillStyle = `rgba(255,214,90,${(.5 + .5 * p) * fl})`; ctx.strokeStyle = '#3a2800'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) { const y = 24 + ((i + k) % 3) * 36; ctx.globalAlpha = (1 - ((i + k) % 3) / 3) * .9; ctx.beginPath(); ctx.moveTo(h.x - 14, y); ctx.lineTo(h.x + 14, y); ctx.lineTo(h.x, y + 20); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffcf40'; ctx.beginPath(); ctx.moveTo(h.x, 118); ctx.lineTo(h.x + 14, 142); ctx.lineTo(h.x - 14, 142); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3a2800'; ctx.stroke();
      ctx.fillStyle = '#3a2800'; ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', h.x, 139);
      ctx.restore(); return;
    }
    const sp = trafficSprite(h.ci, h.van); ctx.drawImage(sp, h.x - h.w / 2 - 10, h.y - h.l / 2 - 10);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2;               // slipstream
    for (const sx of [-.6, .6]) { ctx.beginPath(); ctx.moveTo(h.x + sx * h.w / 2, h.y - h.l / 2); ctx.lineTo(h.x + sx * h.w / 2, h.y - h.l / 2 - 50 - 20 * Math.sin(t * 20 + sx)); ctx.stroke(); }
    ctx.restore();
  },
};

// =====================================================================  CITY: redlight
function redlightState(tau, off, G, A, R) { const c = (tau + off) % (G + A + R); return c < G ? 0 : c < G + A ? 1 : 2; }      // 0 green 1 amber 2 red
function redlightRedAge(tau, off, G, A, R) { const c = (tau + off) % (G + A + R); return c < G + A ? 0 : c - G - A; }
function redlightXCar(ci, dir) {
  return hzBSprite('xcar' + ci + dir, 100, 52, (g, w, h) => {
    ctx.translate(50, 26); if (dir < 0) ctx.scale(-1, 1); ctx.rotate(-Math.PI / 2); ctx.scale(.6, .6); ctx.translate(-33, -54);
    ctx.drawImage(trafficSprite(ci, false), 0, 0);       // the sprite's nose points down; turned -90deg it points right
  });
}
HZ.redlight = {
  label: 'Red light', tip: 'Cross the junction on green. Hold up or down to time it.', w: .9, max: 1, minDif: .3, gap: 1.1,
  spawn(s, dif) {
    const BH = 150, G = Math.max(1.3, 2.1 - .13 * dif), A = 1.0, R = 1.15, cyc = G + A + R, y0 = -20;
    const T1 = (s.py - y0) / s.speed, du = BH / s.speed; let off = Math.random() * cyc;
    for (let tries = 0; tries < 40; tries++) {                // choose a phase that can always be beaten with the speed keys
      off = Math.random() * cyc; let ok = 0;
      for (const k of [.77, .84, .92, 1, 1.1, 1.22, 1.34]) {
        const a = T1 * k, b = a + du / (k < 1 ? 1.15 : k > 1.1 ? .85 : 1) + .15; let bad = false;
        for (let tt = a; tt <= b; tt += .05) if (redlightRedAge(tt, off, G, A, R) > .2) { bad = true; break; }
        if (!bad) ok++;
      }
      if (ok >= 2) break;
    }
    addHaz('redlight', { x: 0, y: y0, BH, G, A, R, off, margin: BH + 60, seed: Math.random() * 99, ci: Math.floor(Math.random() * 6) });
  },
  update(h, s, dt, dy) {
    h.st = redlightState(h.age, h.off, h.G, h.A, h.R); h.ra = redlightRedAge(h.age, h.off, h.G, h.A, h.R);
    if (h.ra > .2 && hitRect(-6, h.y - h.BH, W + 12, h.BH)) damagePlayer(2, s.px, h.y - h.BH / 2);
  },
  drawUnder(h, t, s) {
    const top = h.y - h.BH, BH = h.BH, st = h.st, pulse = .5 + .5 * Math.sin(t * (st === 2 ? 9 : 5));
    if (h.y < -10 || top > H + 10) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, BH); ctx.clip();
    const g = ctx.createLinearGradient(0, top, 0, h.y); g.addColorStop(0, '#2c2f36'); g.addColorStop(.5, '#24272d'); g.addColorStop(1, '#2c2f36');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, BH);
    const rn = mk(5); ctx.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 90; i++) { ctx.fillRect(rn() * W, top + rn() * BH, 2 + rn() * 5, 1); }
    ctx.fillStyle = 'rgba(0,0,0,.28)'; for (const x of [150, 330]) { ell(x, top + BH * .5 + 6, 30, 7); ctx.fill(); }          // oil stains
    ctx.fillStyle = 'rgba(255,255,255,.88)';                                                               // zebra crossings
    for (const yy of [top + 4, h.y - 24]) for (let x = 6; x < W; x += 26) { ctx.fillRect(x, yy, 14, 20); }
    ctx.fillStyle = 'rgba(0,0,0,.18)'; for (const yy of [top + 4, h.y - 24]) for (let x = 6; x < W; x += 26) { ctx.fillRect(x + 11, yy, 3, 20); }
    ctx.fillStyle = '#e8e8e0'; ctx.fillRect(0, top + 27, W, 4); ctx.fillRect(0, h.y - 31, W, 4);                // stop lines
    ctx.fillStyle = 'rgba(240,210,70,.8)'; for (let x = 0; x < W; x += 44) { ctx.fillRect(x + 6, top + BH / 2 - 1.5, 26, 3); }
    const tint = st === 0 ? [60, 255, 120, .10] : st === 1 ? [255, 190, 40, .16 + .08 * pulse] : [255, 50, 40, .20 + .12 * pulse];
    ctx.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${tint[3]})`; ctx.fillRect(0, top, W, BH);
    if (st === 2) { ctx.fillStyle = `rgba(255,40,40,${.25 + .2 * pulse})`; ctx.font = '900 40px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.save(); ctx.translate(W / 2, top + BH / 2 + 14); ctx.fillText('S T O P', 0, 0); ctx.restore(); }
    ctx.restore();
    const col = st === 0 ? '90,255,140' : st === 1 ? '255,200,60' : '255,70,60';
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${col},${.45 + .35 * pulse})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(W, top); ctx.moveTo(0, h.y); ctx.lineTo(W, h.y); ctx.stroke();
    ctx.strokeStyle = `rgba(${col},.18)`; ctx.lineWidth = 14; ctx.stroke(); ctx.restore();
  },
  drawOver(h, t, s) {
    const top = h.y - h.BH, BH = h.BH, st = h.st;
    if (h.y < -60 || top > H + 60) return;
    // cross traffic: absent on green, creeping in on amber, a full stream on red
    const act = st === 0 ? 0 : st === 1 ? .35 + .65 * clamp(((h.age + h.off) % (h.G + h.A + h.R) - h.G) / h.A, 0, 1) : 1;
    if (act > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, BH); ctx.clip();
      for (let lane = 0; lane < 3; lane++) {
        const dir = lane === 1 ? -1 : 1, cy = top + 46 + lane * 29;
        for (let i = 0; i < 3; i++) {
          const sp = 300 + 60 * lane, pp = (((t * sp + i * 250 + lane * 97 + h.seed * 13) % 750) + 750) % 750 - 130, ci = (i + lane * 2 + h.ci) % 6, cx = dir > 0 ? pp : W - pp;
          ctx.globalAlpha = act; ctx.drawImage(redlightXCar(ci, dir), cx - 50, cy - 26); ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }
    for (const sd of [-1, 1]) {                                                                              // signal heads on the edge poles
      const px = sd < 0 ? 18 : W - 18, py = top + BH / 2;
      ctx.save(); ctx.translate(px, py);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ell(6, 40, 11, 7); ctx.fill();
      ctx.fillStyle = '#16181c'; trafficRR(-12, -34, 24, 68, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#3c4048'; trafficRR(-10, -32, 5, 64, 3); ctx.fill();
      const lamps = [['#ff3b30', '#4a0f0c', 2], ['#ffb020', '#4a3208', 1], ['#35e07a', '#0b3a1f', 0]];
      lamps.forEach((l, i) => { const on = st === l[2]; ctx.fillStyle = on ? l[0] : l[1]; circ(0, -20 + i * 20, 7.4); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke(); if (on) { ctx.fillStyle = 'rgba(255,255,255,.55)'; circ(-2, -22 + i * 20, 2.2); ctx.fill(); } });
      ctx.restore();
      const l = st === 0 ? 'rgba(60,255,120,A)' : st === 1 ? 'rgba(255,190,40,A)' : 'rgba(255,50,40,A)';
      hzBGlow(px, py + (st === 2 ? -20 : st === 1 ? 0 : 20), 70, l, .55);
    }
  },
};


// =====================================================================  JUNGLE: vines
function vinesPts(h, a, n) {                               // the vine as a polyline (also the collision shape)
  const ax = h.side < 0 ? -10 : W + 10, ix = h.side < 0 ? 1 : -1, tx = ax + ix * Math.cos(a) * h.L, ty = h.y + Math.sin(a) * h.L;
  const nx = -(ty - h.y) / h.L, ny = (tx - ax) / h.L, bow = h.bow, out = [];
  for (let i = 0; i <= n; i++) { const u = i / n, k = Math.sin(u * Math.PI) * bow; out.push([ax + (tx - ax) * u + nx * k, h.y + (ty - h.y) * u + ny * k]); }
  return out;
}
HZ.vines = {
  label: 'Swinging vines', tip: 'A vine tugs loose and swings. Slip past it, or round its tip.', w: 1.1, max: 3, minDif: 0, gap: 1,
  spawn(s, dif) {
    const side = Math.random() < .5 ? -1 : 1, L = 225 + 24 * dif, two = dif >= 2.4, T = Math.max(1.9, 2.5 - .14 * dif);
    const n = two ? 2 : 1;
    for (let i = 0; i < n; i++)
      addHaz('vines', { x: 0, y: -L * .92 - 40 - i * 270, side, L, T, ph: i ? Math.PI : 0, amp: 1.12, hang: Math.max(.85, 1.15 - .06 * dif), a: 1.12, bow: 0, seed: Math.random() * 9, margin: L + 70, pts: null });
  },
  update(h, s, dt, dy) {
    const sg = h.side;
    if (h.age < h.hang) { h.a = h.amp * (1 - .02 * Math.sin(h.age * 22)); h.bow = 0; h.live = false; }       // held taut and trembling: the warning
    else {
      const w = TAU / h.T, tt = h.age - h.hang; h.a = h.amp * Math.cos(w * tt + h.ph); h.bow = -sg * h.amp * w * Math.sin(w * tt + h.ph) * 7; h.bow = clamp(h.bow, -14, 14); h.live = true;
    }
    h.pts = vinesPts(h, h.a, 10); h.tip = h.pts[10];
    if (!h.live || h.y < -h.L - 30) return;
    for (let i = 1; i < h.pts.length; i++) if (hzBSeg(s.px, s.py, h.pts[i - 1][0], h.pts[i - 1][1], h.pts[i][0], h.pts[i][1]) < 6.5 + s.r * .8) { damagePlayer(2, s.px, s.py); return; }
    if (Math.hypot(h.tip[0] - s.px, h.tip[1] - s.py) < 17 + s.r * .8) damagePlayer(2, h.tip[0], h.tip[1]);
  },
  drawUnder(h, t, s) {
    if (h.y < -h.L - 40) return;
    const sg = h.side, ax = sg < 0 ? -10 : W + 10, a0 = sg < 0 ? -h.amp : Math.PI - h.amp, a1 = sg < 0 ? h.amp : Math.PI + h.amp;
    ctx.save();                                              // the sweep zone, marked on the ground
    ctx.beginPath(); ctx.moveTo(ax, h.y); ctx.arc(ax, h.y, h.L + 14, a0, a1); ctx.closePath();
    const tg = ctx.createRadialGradient(ax, h.y, 20, ax, h.y, h.L + 14); tg.addColorStop(0, 'rgba(255,150,50,.02)'); tg.addColorStop(1, `rgba(255,150,50,${h.live ? .13 : .2})`);
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = `rgba(255,170,70,${h.live ? .3 : .6})`; ctx.lineWidth = 2; ctx.setLineDash([10, 9]); ctx.lineDashOffset = -t * 20; ctx.beginPath(); ctx.arc(ax, h.y, h.L + 14, a0, a1); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    if (h.pts) {                                              // shadow of the vine, thrown far below because it hangs from the canopy
      ctx.strokeStyle = 'rgba(0,0,0,.26)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); h.pts.forEach((p, i) => i ? ctx.lineTo(p[0] + 10, p[1] + 16) : ctx.moveTo(p[0] + 10, p[1] + 16)); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.28)'; circ(h.tip[0] + 12, h.tip[1] + 19, 17); ctx.fill();
    }
  },
  drawOver(h, t, s) {
    if (!h.pts || h.y < -h.L - 40) return;
    const P = h.pts, sg = h.side, ax = sg < 0 ? -10 : W + 10;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // the canopy bough it hangs from
    ctx.fillStyle = '#2a1c10'; ell(ax, h.y, 34, 24); ctx.fill(); ctx.fillStyle = '#4a3320'; ell(ax - sg * -3, h.y - 2, 28, 18); ctx.fill();
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + h.seed; ctx.fillStyle = i % 2 ? '#2f7a34' : '#3f9a42'; ell(ax + sg * -(8 + (i % 3) * 7), h.y + Math.sin(a) * 18, 15, 7, a); ctx.fill(); }
    const path = () => { ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); };
    ctx.strokeStyle = '#1a0f06'; ctx.lineWidth = 14; path(); ctx.stroke();
    ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 10; path(); ctx.stroke();
    ctx.strokeStyle = '#b8884a'; ctx.lineWidth = 4; ctx.save(); ctx.translate(-1.8, -1.8); path(); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(30,14,4,.7)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) { const a = P[i], b = P[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; ctx.beginPath(); ctx.moveTo(a[0] + (b[1] - a[1]) * .18, a[1] - (b[0] - a[0]) * .18); ctx.lineTo(b[0] - (b[1] - a[1]) * .18, b[1] + (b[0] - a[0]) * .18); ctx.stroke(); }
    for (let i = 1; i < 10; i++) {                                                         // leaves
      const p = P[i], q = P[i + 1], an = Math.atan2(q[1] - p[1], q[0] - p[0]), sw = Math.sin(t * 3 + i + h.seed) * .25;
      for (const sd of [-1, 1]) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(an + sd * (1.15 + sw)); ctx.fillStyle = i % 2 ? '#1e6a2a' : '#154f20'; ctx.beginPath(); ctx.ellipse(11, 0, 12, 4.6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,30,0,.7)'; ctx.lineWidth = 1; ctx.stroke(); ctx.strokeStyle = 'rgba(210,255,170,.35)'; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(20, 0); ctx.stroke(); ctx.restore(); }
    }
    const tp = h.tip, glow = h.live ? .5 : .5 + .5 * Math.sin(t * 16);                  // the thorned seed-pod at the tip
    hzBGlow(tp[0], tp[1], 38, 'rgba(255,140,40,A)', .35 + .25 * glow);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * .4; ctx.fillStyle = '#e8d8a0'; ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tp[0] + Math.cos(a - .2) * 12, tp[1] + Math.sin(a - .2) * 12); ctx.lineTo(tp[0] + Math.cos(a) * 22, tp[1] + Math.sin(a) * 22); ctx.lineTo(tp[0] + Math.cos(a + .2) * 12, tp[1] + Math.sin(a + .2) * 12); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    const pg = ctx.createRadialGradient(tp[0] - 4, tp[1] - 5, 2, tp[0], tp[1], 15); pg.addColorStop(0, '#9a5aa8'); pg.addColorStop(.55, '#5a2a70'); pg.addColorStop(1, '#2a1038');
    ctx.fillStyle = pg; circ(tp[0], tp[1], 14); ctx.fill(); ctx.strokeStyle = '#120618'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ell(tp[0] - 4, tp[1] - 5, 4, 2.5, -.6); ctx.fill();
    ctx.restore();
  },
};

// =====================================================================  JUNGLE: darts
function dartsFlower(open, t, seed, sg) {                    // a snapdragon-like turret: petals unfurl as `open` goes 0 -> 1
  ctx.save(); ctx.scale(sg, 1);
  hzBShadow(5, 8, 36, 28, .3);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed; ctx.fillStyle = i % 2 ? '#2d7a2f' : '#3c9238'; ctx.strokeStyle = '#0c2a0c'; ctx.lineWidth = 1.5; ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(28, 0, 22, 8, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(200,255,160,.4)'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(44, 0); ctx.stroke(); ctx.restore(); }
  const n = 6;
  for (let i = 0; i < n; i++) {                              // petals: closed they hug the centre, open they flare out (and bend toward +x)
    const a = i / n * TAU + .3, sp = .28 + .72 * open, len = 17 + 11 * open;
    ctx.save(); ctx.rotate(a); ctx.translate(5 * sp, 0);
    const pg = ctx.createLinearGradient(0, 0, len, 0); pg.addColorStop(0, '#ff7a3a'); pg.addColorStop(1, open > .5 ? '#ff2fa0' : '#d8308a');
    ctx.fillStyle = pg; ctx.strokeStyle = '#4a0a2a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * .5, -9 * sp - 3, len, 0); ctx.quadraticCurveTo(len * .5, 9 * sp + 3, 0, 0); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = '#2a1030'; ctx.strokeStyle = '#0a0410'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(14 + 8 * open, -6); ctx.lineTo(14 + 8 * open, 6); ctx.lineTo(-4, 9); ctx.closePath(); ctx.fill(); ctx.stroke();       // the dart barrel
  ctx.fillStyle = open > .1 ? `rgb(255,${200 - 100 * open | 0},60)` : '#5a2a50'; circ(16 + 8 * open, 0, 4 + 2 * open); ctx.fill();
  ctx.fillStyle = '#ffd24a'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + seed; circ(Math.cos(a) * 5 - 3, Math.sin(a) * 5, 1.6); ctx.fill(); }
  ctx.restore();
}
function dartsSprite() {
  return hzBSprite('dart', 64, 20, (g, w, h) => {
    ctx.translate(32, 10);
    ctx.strokeStyle = 'rgba(255,200,120,.5)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-8, 0); ctx.stroke();
    ctx.fillStyle = '#ff2fa0'; ctx.strokeStyle = '#3a0820'; ctx.lineWidth = 1.2;                    // fletching
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-30, sd * 7); ctx.lineTo(-14, sd * 2.2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.strokeStyle = '#e8d8a0'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.fillStyle = '#7a2cc8'; ctx.strokeStyle = '#1a0830'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(12, -3.6); ctx.lineTo(26, 0); ctx.lineTo(12, 3.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; circ(23, -.4, 1.1); ctx.fill();
  });
}
HZ.darts = {
  label: 'Dart blossoms', tip: 'A blossom opens, then fires a volley along its row. Cross between the darts.', w: 1.1, max: 4, minDif: .2, gap: 1,
  spawn(s, dif) {
    const two = dif >= 2.2, T = Math.max(.85, 1.1 - .06 * dif);
    const mk1 = (side, y, dly) => addHaz('darts', { x: side < 0 ? 26 : W - 26, y, side, state: 0, T, dly, n: 3 + Math.floor(dif / 1.5), vd: 440 + 34 * dif, gapx: 175, darts: [], seed: Math.random() * 9, margin: 110, open: 0 });
    const side = Math.random() < .5 ? -1 : 1; mk1(side, -60, 0); if (two) mk1(-side, -220, .35);
  },
  update(h, s, dt, dy) {
    if (h.state === 0) { if (h.y > 20) { h.state = 1; h.t0 = h.age; } return; }
    if (h.state === 1) { h.open = clamp((h.age - h.t0) / h.T, 0, 1); if (h.age - h.t0 >= h.T + h.dly) { h.state = 2; h.t1 = h.age; h.fired = 0; } return; }
    const iv = h.gapx / h.vd;
    h.open = Math.max(0, 1 - (h.age - h.t1 - h.n * iv) / .6);
    if (h.state === 2) while (h.fired < h.n && h.age - h.t1 >= h.fired * iv) { h.darts.push({ d: 0 }); h.fired++; }
    for (const d of h.darts) {
      d.d += h.vd * dt; const x = h.x - h.side * -d.d, y = h.y; d.x = h.x + (h.side < 0 ? 1 : -1) * d.d; d.y = h.y;
      const tail = d.x - (h.side < 0 ? 1 : -1) * 34;
      if (d.d > 18 && !d.hit && hzBSeg(s.px, s.py, tail, d.y, d.x, d.y) < 5 + s.r * .8) { if (damagePlayer(2, d.x, d.y)) d.hit = true; }
    }
    h.darts = h.darts.filter(d => d.d < W + 80);
    if (h.fired >= h.n && !h.darts.length) h.state = 3;
  },
  drawUnder(h, t, s) {
    if (h.y < -40) return;
    const k = h.state === 1 ? h.open : h.state === 2 ? 1 : 0;
    if (k > 0 && h.state < 3) {
      const x0 = h.x, dirx = h.side < 0 ? 1 : -1, len = W;
      const g = ctx.createLinearGradient(x0, 0, x0 + dirx * len, 0); g.addColorStop(0, `rgba(255,70,150,${.1 + .22 * k})`); g.addColorStop(1, `rgba(255,70,150,${.03 + .05 * k})`);
      ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x0 + dirx * len), h.y - 8, len, 16);
      ctx.strokeStyle = `rgba(255,120,190,${.3 + .5 * k})`; ctx.lineWidth = 1.8; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -dirx * t * 90;
      for (const o of [-8, 8]) { ctx.beginPath(); ctx.moveTo(x0, h.y + o); ctx.lineTo(x0 + dirx * len, h.y + o); ctx.stroke(); } ctx.setLineDash([]);
    }
    ctx.save(); ctx.translate(h.x, h.y); dartsFlower(h.open, t, h.seed, h.side < 0 ? 1 : -1); ctx.restore();
    if (h.state === 1 && h.open > .3) hzBGlow(h.x + (h.side < 0 ? 22 : -22), h.y, 36, 'rgba(255,120,60,A)', .3 + .6 * h.open);
  },
  drawOver(h, t, s) {
    const sp = dartsSprite(), dirx = h.side < 0 ? 1 : -1;
    for (const d of h.darts) {
      if (d.d < 0) continue;
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(dirx, 1);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ell(-8 + 6, 12, 22, 3); ctx.fill();
      ctx.scale(1.3, 1.3); ctx.drawImage(sp, -32, -10); ctx.restore();
      hzBGlow(d.x, d.y, 26, 'rgba(200,110,255,A)', .5);
    }
  },
};

// =====================================================================  JUNGLE: monkey
function monkeyDraw(h, t, face, carry) {                      // top-down monkey in flight; +x is "forward"
  ctx.save(); ctx.rotate(face);
  const fl = Math.sin(t * 10 + h.seed);
  ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, 0);
  ctx.bezierCurveTo(-30, 8 * fl, -40, -14 + 6 * fl, -52, -6 + 14 * Math.sin(t * 6 + h.seed)); ctx.stroke();       // long curly tail
  ctx.strokeStyle = '#6a4326'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.bezierCurveTo(-30, 8 * fl, -40, -14 + 6 * fl, -52, -6 + 14 * Math.sin(t * 6 + h.seed)); ctx.stroke();
  for (const sd of [-1, 1]) {                                  // legs trailing, arms reaching
    const a = .35 + .18 * fl * sd; ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-8, sd * 6); ctx.lineTo(-22, sd * (11 + 4 * fl * sd)); ctx.stroke();
    ctx.strokeStyle = '#7a4e2c'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-8, sd * 6); ctx.lineTo(-22, sd * (11 + 4 * fl * sd)); ctx.stroke();
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 5.6; ctx.beginPath(); ctx.moveTo(8, sd * 6); ctx.lineTo(24, sd * (8 + 5 * fl * sd)); ctx.stroke();
    ctx.strokeStyle = '#7a4e2c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, sd * 6); ctx.lineTo(24, sd * (8 + 5 * fl * sd)); ctx.stroke();
    ctx.fillStyle = '#d8a878'; ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 1; circ(25, sd * (8 + 5 * fl * sd), 3.2); ctx.fill(); ctx.stroke();
  }
  const bg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17); bg.addColorStop(0, '#a8703c'); bg.addColorStop(.6, '#7a4a26'); bg.addColorStop(1, '#4a2a14');
  ctx.fillStyle = bg; ctx.strokeStyle = '#25140a'; ctx.lineWidth = 2; ell(-4, 0, 17, 10.5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,140,.25)'; ctx.lineWidth = 1; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(-12 + i * 3, -7); ctx.lineTo(-9 + i * 3, -2); ctx.stroke(); }
  ctx.fillStyle = '#7a4a26'; ctx.strokeStyle = '#25140a'; ctx.lineWidth = 2; circ(14, 0, 9.5); ctx.fill(); ctx.stroke();                 // head
  for (const sd of [-1, 1]) { ctx.fillStyle = '#d8a070'; circ(10, sd * 10.5, 4.4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a4a40'; circ(10, sd * 10.5, 2); ctx.fill(); }
  ctx.fillStyle = '#e8c298'; ell(17.5, 0, 6.8, 6.2); ctx.fill(); ctx.strokeStyle = 'rgba(40,20,10,.7)'; ctx.lineWidth = 1; ctx.stroke();                  // face mask
  ctx.fillStyle = '#fff'; for (const sd of [-1, 1]) { circ(18.8, sd * 3, 2); ctx.fill(); } ctx.fillStyle = '#100'; for (const sd of [-1, 1]) { circ(19.4, sd * 3, 1); ctx.fill(); }
  ctx.fillStyle = '#4a1a14'; ell(22.4, 0, 1.6, 1.1); ctx.fill();
  ctx.restore();
}
function monkeyGem(x, y, kind, sc) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  const gold = kind === 'gold'; ctx.fillStyle = gold ? '#ffcb3a' : '#46c8ff'; ctx.strokeStyle = gold ? '#7a4a00' : '#06406a'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, -2); ctx.lineTo(0, 8); ctx.lineTo(-7, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(-5, -2); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill(); ctx.restore();
}
HZ.monkey = {
  label: 'Gem thief', tip: 'A monkey raids a diamond chain. Grab the ringed gems first, or touch it to scare it off.', w: .8, max: 1, minDif: .4, gap: .9,
  spawn(s, dif) { addHaz('monkey', { x: -999, y: -60, state: 'wait', cnt: Math.min(4, 2 + Math.floor(dif / 1.3)), vm: 400 + 55 * dif, targets: [], loot: [], rustle: Math.max(.75, .95 - .04 * dif), seed: Math.random() * 9, margin: 400, side: Math.random() < .5 ? -1 : 1, face: 0 }); },
  update(h, s, dt, dy) {
    const alive = c => !c.got && !c.missed && s.coins.indexOf(c) >= 0;
    if (h.state === 'wait') {                                              // look for a diamond chain on screen
      h.y -= dy; if (h.age > 6) { h.dead = true; return; }
      const cand = s.coins.filter(c => (c.kind === 'blue' || c.kind === 'gold') && c.chain && !c.got && !c.missed && c.y > 70 && c.y < s.py - 230);
      if (cand.length >= 2) {
        cand.sort((a, b) => b.y - a.y); const ch = cand[0].chain, same = cand.filter(c => c.chain === ch);
        h.px = h.side < 0 ? -16 : W + 16; h.pyy = same[0].y - 30; h.x = h.px; h.y = h.pyy;
        h.targets = same.sort((a, b) => b.y - a.y).slice(0, h.cnt); h.state = 'rustle'; h.t0 = h.age;
      }
      return;
    }
    if (h.state === 'rustle') { if (h.age - h.t0 >= h.rustle) { h.state = 'swoop'; h.t0 = h.age; } return; }
    if (h.state === 'swoop') {
      h.targets = h.targets.filter(alive); let tg = h.targets[0];
      if (!tg) { h.state = 'flee'; h.t0 = h.age; }
      else {
        const dx = tg.x - h.x, dd = tg.y - h.y, d = Math.hypot(dx, dd) || 1, sp = h.vm * dt;
        h.face = Math.atan2(dd, dx); h.x += dx / d * Math.min(sp, d); h.y += dd / d * Math.min(sp, d) + Math.sin(h.age * 9) * 18 * dt;
        if (d < 18) {
          tg.chain.broken = true; h.loot.push({ x: tg.x, y: tg.y, r: tg.r, kind: tg.kind, ph: tg.ph, chain: tg.chain });
          s.floats.push({ x: tg.x, y: tg.y - 10, t: 0, text: 'stolen!', color: '#ffb36a' }); removeCoin(tg); h.targets.shift();
        }
      }
    }
    if (h.state === 'flee') {
      const fx = h.side < 0 ? -1 : 1, v = h.vm * 1.25 * dt; h.face = Math.atan2(-.45, fx); h.x += fx * v; h.y -= .45 * v * 0 + 90 * dt * 0 + .45 * v;
      if (h.x < -80 || h.x > W + 80 || h.y < -200) { h.dead = true; return; }
    }
    if (h.state === 'swoop' || h.state === 'flee') {
      if (Math.hypot(h.x - s.px, h.y - s.py) < 30 + s.r * .8 && h.state !== 'scared') {          // bumped: it yelps and drops the loot
        for (const l of h.loot) { l.chain.total++; s.coins.push({ x: h.x + (Math.random() - .5) * 40, y: h.y + (Math.random() - .5) * 30, r: l.r, kind: l.kind, got: false, missed: false, ph: l.ph, chain: l.chain }); }
        if (h.loot.length) s.floats.push({ x: h.x, y: h.y - 16, t: 0, text: 'dropped it!', color: '#fff3a0' });
        s.bursts.push({ x: h.x, y: h.y, t: 0 }); h.loot = []; h.state = 'flee'; h.scared = true; h.side = h.x < s.px ? -1 : 1;
      }
    }
  },
  drawOver(h, t, s) {
    if (h.state === 'wait') return;
    if (h.state === 'rustle') {                                              // foliage shakes at the edge, eyes in the leaves, rings on the target gems
      const k = (h.age - h.t0) / h.rustle, ex = h.side < 0 ? 0 : W;
      ctx.save();
      for (let i = 0; i < 11; i++) { const a = i * 1.7 + h.seed, jx = Math.sin(t * 40 + i) * 3.5 * (.4 + k), jy = Math.cos(t * 37 + i * 2) * 3; ctx.fillStyle = i % 2 ? '#0e3f1c' : '#1a6a2c'; ctx.strokeStyle = 'rgba(0,20,0,.9)'; ctx.lineWidth = 1.5; ell(ex + (h.side < 0 ? 1 : -1) * (12 + (i % 3) * 9) + jx, h.y - 36 + i * 7 + jy, 22, 9, a); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(190,255,150,.4)'; ctx.lineWidth = 1; ell(ex + (h.side < 0 ? 1 : -1) * (12 + (i % 3) * 9) + jx, h.y - 36 + i * 7 + jy, 12, 3, a); ctx.stroke(); }
      ctx.fillStyle = '#ffd24a'; for (const sd of [-1, 1]) { circ(ex + (h.side < 0 ? 22 : -22), h.y + sd * 5, 2.6); ctx.fill(); }
      hzBGlow(ex + (h.side < 0 ? 22 : -22), h.y, 26, 'rgba(255,210,70,A)', .4 + .4 * k);
      ctx.restore();
    }
    if (h.state === 'rustle' || h.state === 'swoop') {                          // marks on gems it means to take
      ctx.save(); ctx.strokeStyle = 'rgba(255,90,30,.95)'; ctx.lineWidth = 3.2; ctx.shadowColor = '#ff6a20'; ctx.shadowBlur = 8;
      for (const c of h.targets) { if (c.got || c.y < -20) continue; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 20; circ(c.x, c.y, c.r * 2.5 + 3 * Math.sin(t * 8 + c.ph)); ctx.stroke(); }
      ctx.restore();
    }
    if (h.state === 'rustle') return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.26)'; ell(h.x + 10, h.y + 24, 22, 8); ctx.fill();         // it flies: a shadow far below
    h.loot.forEach((l, i) => { const a = Math.PI + h.face + (i - (h.loot.length - 1) / 2) * .55 + Math.sin(t * 6 + i) * .08, d = 36 + i * 4; monkeyGem(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, l.kind, .85); });
    ctx.translate(h.x, h.y); ctx.scale(1.45, 1.45); monkeyDraw(h, t, h.face, h.loot.length);
    ctx.restore();
  },
};


// =====================================================================  OCEAN: swell
function swellEnv(u, LEN) { return ss(0, 260, u) * (1 - ss(LEN - 260, LEN, u)); }
HZ.swell = {
  label: 'Heaving swell', tip: 'The sea heaves: slopes speed you up, crests drag you back. Nothing here hurts.', w: .9, max: 1, minDif: 0, gap: 1.2,
  spawn(s, dif) { const LEN = 1500 + 280 * dif; addHaz('swell', { x: 0, y: -10, LEN, P: Math.max(340, 540 - 40 * dif), margin: LEN + 140, f: 1, e: 0, v: 0 }); },
  update(h, s, dt, dy) {
    const u = h.y - s.py; h.e = u < 0 || u > h.LEN ? 0 : swellEnv(u, h.LEN); h.v = Math.sin(TAU * u / h.P) * h.e;
    h.f = 1 + h.e * (.05 + .25 * Math.sin(TAU * u / h.P)); if (h.e > 0) s.fx.speed *= h.f;
  },
  drawUnder(h, t, s) {
    const LEN = h.LEN, P = h.P;
    if (h.y < 0 || h.y - LEN > H) return;
    ctx.save();
    for (let y = 0; y < H; y += 5) {                                       // slope shading: fast troughs darken, slow crests lighten
      const u = h.y - (y + 2.5); if (u < 0 || u > LEN) continue;
      const v = Math.sin(TAU * u / P) * swellEnv(u, LEN);
      ctx.fillStyle = v > 0 ? `rgba(0,30,95,${.36 * v})` : `rgba(225,248,255,${.3 * -v})`; ctx.fillRect(0, y, W, 5.5);
    }
    for (let k = -1; k * P < LEN + P; k++) {
      for (const crest of [true, false]) {
        const u = P * (k + (crest ? .75 : .25)), y = h.y - u; if (u < 0 || u > LEN || y < -30 || y > H + 30) continue;
        const e = swellEnv(u, LEN); if (e < .02) continue;
        if (crest) {                                                       // a breaking crest: glowing foam line with spume
          const wav = x => y + Math.sin(x * .021 + t * 1.3 + k * 2.1) * 8 + Math.sin(x * .06 - t * 2.2 + k) * 3;
          for (const [lw, a] of [[16, .1], [8, .2], [3.2, .8]]) { ctx.strokeStyle = `rgba(240,252,255,${a * e})`; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); for (let x = -10; x <= W + 10; x += 16) x < 0 ? ctx.moveTo(x, wav(x)) : ctx.lineTo(x, wav(x)); ctx.stroke(); }
          for (let i = 0; i < 26; i++) { const x = ((i * 53.7 + k * 31) % (W + 20)), j = Math.sin(t * 3 + i * 1.7) * 3; ctx.fillStyle = `rgba(255,255,255,${(.35 + .3 * Math.sin(t * 4 + i)) * e})`; circ(x, wav(x) + j + (i % 3 - 1) * 5, 1.4 + (i % 3) * .9); ctx.fill(); }
          ctx.fillStyle = `rgba(230,250,255,${.55 * e})`; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
          for (const sx of [22, W - 22]) ctx.fillText('slow', sx, wav(sx) - 10);
        } else {                                                           // a trough: the fast ride, with speed streaks and down-chevrons
          for (let i = 0; i < 16; i++) { const x = (i * 37.3 + k * 91) % W, ln = 26 + (i % 4) * 14; ctx.strokeStyle = `rgba(190,235,255,${.3 * e})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y - ln + ((t * 220 + i * 40) % 90) - 45); ctx.lineTo(x, y + ((t * 220 + i * 40) % 90) - 45); ctx.stroke(); }
          for (const sx of [24, W - 24]) { ctx.strokeStyle = `rgba(150,225,255,${.85 * e})`; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.moveTo(sx - 10, y - 12 + c * 10); ctx.lineTo(sx, y - 3 + c * 10); ctx.lineTo(sx + 10, y - 12 + c * 10); ctx.stroke(); } }
        }
      }
    }
    ctx.restore();
  },
  drawOver(h, t, s) {
    if (h.e < .03) return;
    const f = h.f, fast = f > 1.05, k = clamp(Math.abs(f - 1.05) / .25, 0, 1);
    ctx.save(); ctx.translate(s.px, s.py);
    ctx.strokeStyle = fast ? `rgba(150,235,255,${.2 + .6 * k})` : `rgba(210,225,255,${.2 + .5 * k})`; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]); ctx.lineDashOffset = fast ? -t * 40 : t * 18;
    circ(0, 0, s.r + 9 + (fast ? 0 : 3 * Math.sin(t * 3))); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = fast ? '#bff0ff' : '#dfe6ff'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.toFixed(2) + 'x', 0, s.r + 26);
    ctx.restore();
  },
};

// =====================================================================  OCEAN: whale
function whaleSprite() {
  return hzBSprite('whale', 360, 150, (g, w, h) => {
    ctx.translate(185, 75);
    const body = () => { ctx.beginPath(); ctx.moveTo(118, 0); ctx.bezierCurveTo(116, -20, 82, -34, 30, -37); ctx.bezierCurveTo(-30, -39, -78, -24, -112, -6); ctx.lineTo(-120, -4); ctx.lineTo(-120, 4); ctx.lineTo(-112, 6); ctx.bezierCurveTo(-78, 24, -30, 39, 30, 37); ctx.bezierCurveTo(82, 34, 116, 20, 118, 0); ctx.closePath(); };
    ctx.fillStyle = '#10202e'; ctx.strokeStyle = '#06111a'; ctx.lineWidth = 3;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-116, sd * 2); ctx.bezierCurveTo(-130, sd * 4, -146, sd * 14, -168, sd * 34); ctx.bezierCurveTo(-158, sd * 22, -150, sd * 12, -142, sd * 6); ctx.lineTo(-140, 0); ctx.closePath(); ctx.fillStyle = '#243c52'; ctx.fill(); ctx.stroke(); }      // flukes
    for (const sd of [-1, 1]) { ctx.save(); ctx.translate(38, sd * 30); ctx.rotate(sd * .75); ctx.fillStyle = '#2a465e'; ctx.strokeStyle = '#06111a'; ctx.beginPath(); ctx.ellipse(18, 0, 34, 9, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(210,235,250,.35)'; ctx.beginPath(); ctx.ellipse(16, -2, 22, 3, 0, 0, TAU); ctx.fill(); ctx.restore(); }    // flippers
    const gr = ctx.createLinearGradient(0, -38, 0, 38); gr.addColorStop(0, '#5f86a6'); gr.addColorStop(.35, '#2e506c'); gr.addColorStop(.5, '#1d364b'); gr.addColorStop(.7, '#2e506c'); gr.addColorStop(1, '#6a92b2');
    body(); ctx.fillStyle = gr; ctx.fill(); ctx.stroke();
    ctx.save(); body(); ctx.clip();
    ctx.strokeStyle = 'rgba(205,230,245,.28)'; ctx.lineWidth = 1.4;                  // throat pleats seen at the flanks
    for (let i = 0; i < 16; i++) { const x = -70 + i * 11; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, sd * 36); ctx.quadraticCurveTo(x + 5, sd * 26, x + 9, sd * 20); ctx.stroke(); } }
    const rn = mk(99); ctx.fillStyle = 'rgba(225,240,250,.5)';                        // barnacle scars and scratches
    for (let i = 0; i < 26; i++) { const x = -20 + rn() * 130, y = (rn() - .5) * 46; circ(x, y, .8 + rn() * 2.2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(210,235,250,.3)'; ctx.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const x = -60 + rn() * 140, y = (rn() - .5) * 40; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18, y + (rn() - .5) * 8); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.ellipse(10, -20, 90, 9, -.04, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#06111a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(62, -8); ctx.quadraticCurveTo(70, -2, 62, 5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(72, -7); ctx.quadraticCurveTo(80, -1, 72, 6); ctx.stroke();     // blowholes
    ctx.fillStyle = '#e4eef6'; for (const sd of [-1, 1]) { circ(92, sd * 17, 3.4); ctx.fill(); ctx.fillStyle = '#0a1620'; circ(92.8, sd * 17, 1.9); ctx.fill(); ctx.fillStyle = '#e4eef6'; }
    ctx.strokeStyle = 'rgba(210,235,250,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(108, -3); ctx.quadraticCurveTo(100, 0, 108, 3); ctx.stroke();
  });
}
function whaleSil() {
  return hzBSprite('whaleSil', 360, 150, (g, w, h) => { ctx.drawImage(whaleSprite(), 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#021224'; ctx.fillRect(0, 0, w, h); });
}
HZ.whale = {
  label: 'Breaching whale', tip: 'A shadow glides under the sea. The marked lane is where it will leap.', w: 1.1, max: 1, minDif: .3, gap: 1.1,
  spawn(s, dif) {
    const sg = Math.random() < .5 ? 1 : -1, a = .45 + Math.random() * .4, x0 = sg > 0 ? 50 + Math.random() * 150 : W - 50 - Math.random() * 150;
    addHaz('whale', { x: x0, y: -100, dir: [Math.cos(a) * sg, Math.sin(a)], D: 340 + 22 * dif, Tr: Math.max(.9, 1.5 - .12 * dif), Tb: Math.max(.85, 1.1 - .04 * dif), state: 'wait', trav: 0, z: 0, margin: 520, seed: Math.random() * 9 });
  },
  update(h, s, dt, dy) {
    if (h.state === 'wait') { if (h.y > -70) { h.state = 'rise'; h.t0 = h.age; } return; }
    if (h.state === 'rise') { if (h.age - h.t0 >= h.Tr) { h.state = 'breach'; h.t0 = h.tb = h.age; s.bursts.push({ x: h.x, y: h.y, t: 0, big: true }); } return; }
    if (h.state === 'breach') {
      const u = clamp((h.age - h.t0) / h.Tb, 0, 1); h.trav = h.D * u; h.z = Math.pow(Math.sin(Math.PI * u), .7);
      if (u >= 1) { h.state = 'dive'; h.t0 = h.td = h.age; h.z = 0; }
      else if (h.z > .42) {
        const cx = h.x + h.dir[0] * h.trav, cy = h.y + h.dir[1] * h.trav, sc = .75 + .5 * h.z, dx = s.px - cx, dd = s.py - cy;
        const lx = dx * h.dir[0] + dd * h.dir[1], ly = -dx * h.dir[1] + dd * h.dir[0], a = 100 * sc + s.r * .5, b = 34 * sc + s.r * .5;
        if ((lx / a) * (lx / a) + (ly / b) * (ly / b) < 1) damagePlayer(diffNow() > 3.2 ? 3 : 2, cx, cy);
      }
      return;
    }
    if (h.state === 'dive' && h.age - h.t0 > 1.6) h.dead = true;
  },
  drawUnder(h, t, s) {
    if (h.state === 'wait') return;
    const D = h.D, dx = h.dir[0], dy2 = h.dir[1], ang = Math.atan2(dy2, dx), k = h.state === 'rise' ? clamp((h.age - h.t0) / h.Tr, 0, 1) : 1;
    if (h.state === 'rise') {
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(ang);                    // the lane the leap will cover
      ctx.fillStyle = `rgba(255,150,70,${.07 + .12 * k})`; ctx.fillRect(0, -50, D + 60, 100);
      ctx.strokeStyle = `rgba(255,190,110,${.35 + .5 * k})`; ctx.lineWidth = 2.2; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 50; for (const sd of [-50, 50]) { ctx.beginPath(); ctx.moveTo(0, sd); ctx.lineTo(D + 60, sd); ctx.stroke(); } ctx.setLineDash([]);
      ctx.fillStyle = `rgba(255,225,170,${.5 + .4 * k})`; for (let i = 0; i < 5; i++) { const x = ((i + (t * 1.4) % 1) / 5) * (D + 40); ctx.beginPath(); ctx.moveTo(x + 12, 0); ctx.lineTo(x - 6, -12); ctx.lineTo(x - 2, 0); ctx.lineTo(x - 6, 12); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      const g = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, 150); g.addColorStop(0, `rgba(0,10,30,${.3 + .35 * k})`); g.addColorStop(1, 'rgba(0,10,30,0)');            // the deep darkens
      ctx.fillStyle = g; ctx.fillRect(h.x - 150, h.y - 150, 300, 300);
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(ang); ctx.globalAlpha = .22 + .35 * k; const sc = .55 + .45 * k; ctx.scale(sc, sc * .95); ctx.drawImage(whaleSil(), -185, -75); ctx.restore();   // the silhouette rising
      for (let i = 0; i < 12; i++) { const p = (t * .8 + i / 12) % 1, a = i * 2.1 + h.seed; ctx.strokeStyle = `rgba(210,245,255,${(1 - p) * .6 * k})`; ctx.lineWidth = 1.3; circ(h.x + Math.cos(a) * (30 + (i % 4) * 22), h.y + Math.sin(a) * (14 + (i % 3) * 8) - p * 20, 2 + (i % 3)); ctx.stroke(); }
      for (let i = 0; i < 2; i++) { const p = ((t * .7 + i * .5) % 1); ctx.strokeStyle = `rgba(230,250,255,${(1 - p) * .5 * k})`; ctx.lineWidth = 2; ell(h.x, h.y, 40 + p * 90, 22 + p * 48, ang); ctx.stroke(); }
    }
    if (h.state === 'breach' || h.state === 'dive') {
      for (const [px, py, st] of [[h.x, h.y, (h.age - h.tb) / .9], [h.x + dx * D, h.y + dy2 * D, h.state === 'dive' ? (h.age - h.td) / .9 : -1]]) {
        if (st < 0 || st > 1.8) continue; const p = st / 1.8;
        ctx.strokeStyle = `rgba(235,252,255,${(1 - p) * .85})`; ctx.lineWidth = 5 * (1 - p) + 1; ell(px, py, 28 + p * 110, 16 + p * 62, ang); ctx.stroke();
        ctx.strokeStyle = `rgba(235,252,255,${(1 - p) * .4})`; ctx.lineWidth = 2; ell(px, py, 20 + p * 70, 12 + p * 40, ang); ctx.stroke();
        ctx.fillStyle = `rgba(240,252,255,${(1 - p) * .35})`; ell(px, py, 20 + p * 60, 12 + p * 34, ang); ctx.fill();
      }
      if (h.state === 'breach') {                                                                         // churned wake behind the body
        const cx = h.x + dx * h.trav, cy = h.y + dy2 * h.trav, g = ctx.createLinearGradient(h.x, h.y, cx, cy); g.addColorStop(0, 'rgba(235,252,255,0)'); g.addColorStop(1, `rgba(235,252,255,${.45 * h.z + .1})`);
        ctx.strokeStyle = g; ctx.lineWidth = 46; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.save(); ctx.translate(cx + 16 * h.z, cy + 30 * h.z); ctx.rotate(ang); ctx.fillStyle = `rgba(0,10,30,${.34 * h.z})`; ell(0, 0, 112 * (.7 + .45 * h.z), 36, 0); ctx.fill(); ctx.restore();   // its shadow on the sea
      }
    }
  },
  drawOver(h, t, s) {
    if (h.state !== 'breach') return;
    const ang = Math.atan2(h.dir[1], h.dir[0]), cx = h.x + h.dir[0] * h.trav, cy = h.y + h.dir[1] * h.trav, z = h.z, sc = .75 + .5 * z;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(z * 3, 0, 1); ctx.drawImage(whaleSprite(), -185, -75);
    ctx.globalAlpha = 1; ctx.strokeStyle = `rgba(240,252,255,${.6 * (1 - z * .5)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 118, 38, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    if (z > .4) for (let i = 0; i < 18; i++) { const a = i * 1.3 + t * 3, d = 40 + (i % 5) * 18 * z, px = cx + Math.cos(ang) * (80 - i * 9) + Math.cos(a) * d * .35, py = cy + Math.sin(ang) * (80 - i * 9) + Math.sin(a) * d * .35 - 12 * z * Math.abs(Math.sin(a * 2)); ctx.fillStyle = 'rgba(240,252,255,.65)'; circ(px, py, 1.5 + (i % 3)); ctx.fill(); }
  },
};

// =====================================================================  OCEAN: jellies
const JELLY_COLS = [[255, 130, 205], [190, 140, 255], [255, 168, 120]];
function jellyBell(h, t, r) {
  const c = JELLY_COLS[h.ci], pl = h.pulse, rr = r * (1 - .13 * pl);
  hzBGlow(0, 0, r * 2.6, `rgba(${c[0]},${c[1]},${c[2]},A)`, .3 + .2 * pl);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(7, 12, rr * 1.0, rr * .8); ctx.fill();
  const lobe = 18, pts = []; for (let i = 0; i < lobe * 4; i++) { const a = i / (lobe * 4) * TAU, k = Math.abs(Math.sin(a * lobe / 2)); pts.push([Math.cos(a) * rr * (1 + .045 * k - .03), Math.sin(a) * rr * (1 + .045 * k - .03) * (1 + .1 * pl)]); }
  const g = ctx.createRadialGradient(-rr * .25, -rr * .3, 2, 0, 0, rr * 1.05); g.addColorStop(0, `rgba(255,245,255,.55)`); g.addColorStop(.55, `rgba(${c[0]},${c[1]},${c[2]},.38)`); g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},.72)`);
  ctx.fillStyle = g; polyPath(pts); ctx.fill(); ctx.strokeStyle = `rgba(255,235,250,.9)`; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,.25)`; ctx.lineWidth = 1; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + h.ph; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rr * .22, Math.sin(a) * rr * .22); ctx.lineTo(Math.cos(a) * rr * .92, Math.sin(a) * rr * .92); ctx.stroke(); }
  ctx.strokeStyle = `rgba(${Math.min(255, c[0] + 20)},${c[1] - 40},${c[2] - 40},.85)`; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + h.ph + .4; ctx.beginPath(); ctx.arc(Math.cos(a) * rr * .24, Math.sin(a) * rr * .24, rr * .3, a + .5, a + TAU - .5); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(-rr * .35, -rr * .42, rr * .3, rr * .12, -.7); ctx.fill();
}
HZ.jellies = {
  label: 'Jellyfish drift', tip: 'Stinging tentacles trail behind each bell. Slip through the gaps.', w: 1.1, max: 8, minDif: .2, gap: 1,
  spawn(s, dif) {
    const n = 2 + Math.floor(dif / 1.5), dir0 = Math.random() < .5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? -dir0 : dir0, r = 27 + Math.random() * 7, x = dir > 0 ? 30 + Math.random() * 190 : 260 + Math.random() * 190, y = -90 - i * 215, ph = Math.random();
      const strands = []; for (let k = 0; k < 5; k++) { const pts = []; for (let j = 0; j < 11; j++) pts.push({ x: x - dir * j * 11, y: y + (k - 2) * 4, wy: 0 }); strands.push(pts); }
      addHaz('jellies', { x, y, r, dir, vb: 62 + 17 * dif, rate: .7 + .04 * dif, ph, ci: Math.floor(Math.random() * 3), strands, pulse: 0, margin: 260 });
    }
  },
  update(h, s, dt, dy) {
    for (const st of h.strands) for (const p of st) p.y += dy;
    const ph = (h.age * h.rate + h.ph) % 1; h.pulse = ph < .42 ? Math.sin(Math.PI * ph / .42) : 0;
    h.x += h.dir * h.vb * (.18 + 1.75 * h.pulse) * dt; h.y += Math.sin(h.age * 1.4 + h.ph * 6) * 9 * dt;
    if (h.x < -230 || h.x > W + 230) { h.dead = true; return; }
    h.strands.forEach((st, k) => {
      const ox = -h.dir * h.r * .4, oy = (k - 2) * h.r * .3; st[0].x = h.x + ox; st[0].y = h.y + oy;
      for (let j = 1; j < st.length; j++) {
        const a = st[j - 1], p = st[j]; p.y += Math.sin(h.age * 3.2 + j * .8 + k * 1.7) * 14 * dt * (j / st.length) * (k === 2 ? .3 : 1);
        const dx = p.x - a.x, dd = p.y - a.y, d = Math.hypot(dx, dd) || 1, L = k === 2 ? 12 : 11 + (k % 2); p.x = a.x + dx / d * L; p.y = a.y + dd / d * L; p.wy = Math.sin(h.age * 3.4 + j * .72 + k * 1.9) * (1.5 + j * 1.05) * (k === 2 ? .6 : 1);
      }
    });
    if (h.y < -h.r - 10 && h.y < -60) return;
    if (Math.hypot(s.px - h.x, s.py - h.y) < h.r * (1 - .1 * h.pulse) + s.r * .8) { damagePlayer(2, h.x, h.y); return; }
    for (const st of h.strands) for (let j = 2; j < st.length; j++) if (Math.hypot(s.px - st[j].x, s.py - st[j].y - st[j].wy) < 5.5 + s.r * .8) { damagePlayer(1, st[j].x, st[j].y); return; }
  },
  drawOver(h, t, s) {
    const c = JELLY_COLS[h.ci];
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    h.strands.forEach((st, k) => {
      const arm = k === 2;                                                  // the middle strand is a frilled oral arm, the rest are stingers
      const path = () => { ctx.beginPath(); st.forEach((p, i) => i ? ctx.lineTo(p.x, p.y + p.wy) : ctx.moveTo(p.x, p.y + p.wy)); };
      ctx.strokeStyle = `rgba(0,0,0,.14)`; ctx.lineWidth = arm ? 9 : 3.4; ctx.save(); ctx.translate(6, 11); path(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = arm ? `rgba(255,235,250,.5)` : `rgba(${c[0]},${c[1] + 40},${c[2] + 20},.78)`; ctx.lineWidth = arm ? 7 : 2.4; path(); ctx.stroke();
      if (arm) { ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},.6)`; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); path(); ctx.stroke(); ctx.setLineDash([]); }
      else for (let j = 2; j < st.length; j += 2) { ctx.fillStyle = 'rgba(255,225,120,.95)'; circ(st[j].x, st[j].y + st[j].wy, 2); ctx.fill(); }
      const e = st[st.length - 1]; hzBGlow(e.x, e.y + e.wy, 9, 'rgba(255,120,110,A)', .5); ctx.fillStyle = '#ffc890'; circ(e.x, e.y + e.wy, 2.2); ctx.fill();
    });
    ctx.translate(h.x, h.y); jellyBell(h, t, h.r);
    ctx.restore();
  },
};

// =====================================================================  ARCTIC: icecrack
function icecrackBuild(h) {
  const rn = mk(Math.floor(h.seed * 1e6)), n = 20; h.rv = []; for (let i = 0; i < n; i++) h.rv.push(h.R * (.8 + .25 * rn()));
  h.rv = h.rv.map((v, i, a) => (v + a[(i + 1) % n] + a[(i + n - 1) % n]) / 3 * 1.0);
  h.rays = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rn() * .5, L = h.R * (1.25 + rn() * .75), pts = [[0, 0]]; let cx = 0, cy = 0, aa = a; const segs = 5; for (let j = 1; j <= segs; j++) { aa += (rn() - .5) * .7; cx += Math.cos(aa) * L / segs; cy += Math.sin(aa) * L / segs; pts.push([cx, cy]); } h.rays.push(pts); }
  h.chunks = []; for (let i = 0; i < 6; i++) h.chunks.push({ a: rn() * TAU, d: rn() * .6 + .1, s: 8 + rn() * 12, sp: (rn() - .5) * .4, rot: rn() * TAU, v: [rn(), rn(), rn(), rn(), rn()] });
}
function icecrackR(h, ang) { const n = h.rv.length, f = ((ang % TAU) + TAU) % TAU / TAU * n, i = Math.floor(f) % n, k = f - Math.floor(f); return h.rv[i] * (1 - k) + h.rv[(i + 1) % n] * k; }
function icecrackPoly(h, sc) { const n = h.rv.length * 2, pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push([Math.cos(a) * icecrackR(h, a) * sc, Math.sin(a) * icecrackR(h, a) * sc]); } return pts; }
HZ.icecrack = {
  label: 'Thin ice', tip: 'Cracks spread, then the floor drops into freezing water.', w: 1.1, max: 4, minDif: 0, gap: 1,
  spawn(s, dif) {
    const R = 58 + 9 * dif, n = 1 + (dif > 2.4 ? 1 : 0) + (dif > 3.9 ? 1 : 0); let x = clamp(s.px + (Math.random() - .5) * 260, R + 30, W - R - 30);
    for (let i = 0; i < n; i++) {
      const h = addHaz('icecrack', { x, y: -R - 20 - i * (2 * R + 110), R: R * (1 - .06 * i), st: 'wait', Tc: Math.max(.9, 1.5 - .12 * dif), dly: i * .3, seed: Math.random(), margin: R * 2 + 100, chill: 0 });
      icecrackBuild(h); x = clamp(x + (Math.random() < .5 ? -1 : 1) * (R * 1.6 + 40), R + 30, W - R - 30);
    }
  },
  update(h, s, dt, dy) {
    if (h.st === 'wait') { if (h.y > -h.R * .5) { h.st = 'crack'; h.t0 = h.age; } return; }
    if (h.st === 'crack') { if (h.age - h.t0 >= h.Tc + h.dly) { h.st = 'fall'; h.t0 = h.age; } return; }
    if (h.st === 'fall') { if (h.age - h.t0 >= .5) { h.st = 'pit'; h.t0 = h.age; } }
    const fall = h.st === 'fall' ? (h.age - h.t0) / .5 : 1;
    if (fall > .35) {
      const dx = s.px - h.x, dd = s.py - h.y, d = Math.hypot(dx, dd);
      if (d < icecrackR(h, Math.atan2(dd, dx)) * .94 + s.r * .25) { s.fx.grip *= .6; if (damagePlayer(2, h.x, h.y)) h.chill = 1.2; }
    }
    h.chill = Math.max(0, h.chill - dt);
  },
  drawUnder(h, t, s) {
    if (h.st === 'wait') return;
    const R = h.R, x = h.x, y = h.y;
    if (h.st === 'crack') {
      const p = clamp((h.age - h.t0) / (h.Tc + h.dly), 0, 1), q = clamp((h.age - h.t0 - h.dly * .0) / h.Tc, 0, 1), sh = Math.sin(t * 70) * 1.4 * q;
      ctx.save(); ctx.translate(x + sh, y);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, R * 1.35); g.addColorStop(0, `rgba(235,250,255,${.25 + .3 * q})`); g.addColorStop(1, 'rgba(235,250,255,0)'); ctx.fillStyle = g; ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
      ctx.fillStyle = `rgba(30,90,150,${.22 * q})`; ctx.beginPath(); icecrackPoly(h, 1).forEach((q2, i) => i ? ctx.lineTo(q2[0], q2[1]) : ctx.moveTo(q2[0], q2[1])); ctx.closePath(); ctx.fill(); ctx.strokeStyle = `rgba(255,110,40,${.45 + .5 * q})`; ctx.lineWidth = 2.6; ctx.setLineDash([9, 8]); ctx.lineDashOffset = -t * 25; ctx.beginPath(); icecrackPoly(h, 1).forEach((q2, i) => i ? ctx.lineTo(q2[0], q2[1]) : ctx.moveTo(q2[0], q2[1])); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);   // what will give way
      for (const ray of h.rays) {
        const tot = ray.length - 1, reach = q * tot;
        for (const [col, lw] of [['rgba(120,210,255,.35)', 11], ['rgba(8,34,64,.95)', 6], ['rgba(235,250,255,1)', 2.6]]) {
          ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(0, 0);
          for (let j = 1; j <= tot; j++) { if (reach >= j) ctx.lineTo(ray[j][0], ray[j][1]); else if (reach > j - 1) { const f = reach - (j - 1); ctx.lineTo(ray[j - 1][0] + (ray[j][0] - ray[j - 1][0]) * f, ray[j - 1][1] + (ray[j][1] - ray[j - 1][1]) * f); break; } else break; } ctx.stroke();
        }
      }
      for (let i = 0; i < 8; i++) { const a = i * 2.4 + t * 3, d = R * (.2 + .75 * ((i * .37) % 1)); ctx.fillStyle = `rgba(255,255,255,${.4 * q})`; ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d - Math.abs(Math.sin(t * 9 + i)) * 6 * q, 2, 2); }   // ice dust jumping
      ctx.restore(); return;
    }
    const fall = h.st === 'fall' ? clamp((h.age - h.t0) / .5, 0, 1) : 1;
    ctx.save(); ctx.translate(x, y);
    const poly = icecrackPoly(h, 1), pp = () => { ctx.beginPath(); poly.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };
    ctx.fillStyle = 'rgba(0,30,50,.4)'; ctx.save(); ctx.scale(1.14, 1.14); pp(); ctx.fill(); ctx.restore();                           // meltwater stain around
    const wg = ctx.createRadialGradient(-R * .2, -R * .2, 4, 0, 0, R * 1.1); wg.addColorStop(0, '#031522'); wg.addColorStop(.5, '#06304a'); wg.addColorStop(1, '#0c5a78');
    ctx.fillStyle = wg; pp(); ctx.fill();
    ctx.save(); pp(); ctx.clip();
    for (let i = 0; i < 4; i++) { const p = ((t * .35 + i / 4) % 1); ctx.strokeStyle = `rgba(120,220,255,${(1 - p) * .3})`; ctx.lineWidth = 1.6; circ(0, 0, R * (.2 + p * .9)); ctx.stroke(); }
    const sg = ctx.createLinearGradient(-R, -R, R * .3, R * .3); sg.addColorStop(0, 'rgba(0,10,20,.6)'); sg.addColorStop(1, 'rgba(0,10,20,0)'); ctx.fillStyle = sg; ctx.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6);   // shadow of the near wall
    for (let i = 0; i < 14; i++) { const a = i * 1.9 + t * .4, d = R * (.15 + (i * .31 % .7)); ctx.fillStyle = `rgba(200,250,255,${.1 + .12 * Math.sin(t * 3 + i)})`; ell(Math.cos(a) * d, Math.sin(a) * d, 5, 1.6, a); ctx.fill(); }
    for (const c of h.chunks) { const a = c.a + t * c.sp, d = c.d * R * .9, cx = Math.cos(a) * d, cy = Math.sin(a) * d + Math.sin(t * 1.5 + c.rot) * 1.5, rot = c.rot + t * c.sp * .8, n = c.v.length; ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.fillStyle = 'rgba(0,10,20,.4)'; ctx.beginPath(); ctx.ellipse(3, 4, c.s * .95, c.s * .7, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); for (let i = 0; i < n; i++) { const aa = i / n * TAU, rr = c.s * (.65 + .45 * c.v[i]); i ? ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } ctx.closePath(); ctx.fillStyle = '#eaf8ff'; ctx.fill(); ctx.strokeStyle = '#3a7a98'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = 'rgba(160,215,240,.5)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(c.s * .7, c.s * .3); ctx.lineTo(0, c.s * .7); ctx.fill(); ctx.restore(); }
    ctx.restore();
    ctx.lineJoin = 'round';                                                                                            // the broken lip of the ice
    ctx.strokeStyle = '#1f4f68'; ctx.lineWidth = 11; pp(); ctx.stroke(); ctx.strokeStyle = '#d6f0fb'; ctx.lineWidth = 7; pp(); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.save(); ctx.translate(-1.6, -1.6); pp(); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(5,40,60,.7)'; ctx.lineWidth = 1.4; for (let i = 0; i < poly.length; i += 2) { const q = poly[i]; ctx.beginPath(); ctx.moveTo(q[0] * .96, q[1] * .96); ctx.lineTo(q[0] * 1.08, q[1] * 1.08); ctx.stroke(); }
    if (fall < 1) {                                                                                                   // slabs tipping into the water
      for (let i = 0; i < poly.length; i += 2) { const a = poly[i], b = poly[(i + 2) % poly.length], sc = 1 - .35 * fall, m = i / 2; ctx.save(); ctx.globalAlpha = 1 - fall; ctx.translate(-a[0] * .0, 0); ctx.fillStyle = m % 2 ? '#eaf6fb' : '#d6eaf4'; ctx.strokeStyle = '#3a7a98'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(a[0] * sc, a[1] * sc); ctx.lineTo(b[0] * sc, b[1] * sc); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
    for (let i = 0; i < 7; i++) { const p = ((t * .22 + i * .31) % 1), a = i * 2.4 + h.seed * 6; ctx.fillStyle = `rgba(225,248,255,${(.5 - p * .5) * .45})`; circ(Math.cos(a) * R * .55 + Math.sin(t * .6 + i) * 8, Math.sin(a) * R * .55 - p * 42, 8 + p * 20); ctx.fill(); }   // freezing mist
    ctx.restore();
  },
  drawOver(h, t, s) {
    if (h.chill > 0) { ctx.save(); const a = clamp(h.chill, 0, 1); ctx.strokeStyle = `rgba(190,240,255,${a})`; ctx.lineWidth = 3; ctx.setLineDash([3, 4]); circ(s.px, s.py, s.r + 7); ctx.stroke(); ctx.restore(); hzBGlow(s.px, s.py, 50, 'rgba(120,210,255,A)', .5 * a); }
  },
};

// =====================================================================  ARCTIC: snowball
function snowballSprite() {
  return hzBSprite('snowball', 170, 170, (g, w, h) => {
    const c = 85, rn = mk(31), gr = ctx.createRadialGradient(c - 22, c - 26, 6, c, c, 80);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#f4f9ff'); gr.addColorStop(.8, '#cfe2f2'); gr.addColorStop(1, '#8fb2d2');
    ctx.fillStyle = gr; circ(c, c, 80); ctx.fill();
    ctx.save(); circ(c, c, 80); ctx.clip();
    for (let i = 0; i < 40; i++) { const a = rn() * TAU, d = rn() * 76, r = 4 + rn() * 11; const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d; const lg = ctx.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); lg.addColorStop(0, 'rgba(255,255,255,.85)'); lg.addColorStop(1, 'rgba(120,160,200,.3)'); ctx.fillStyle = lg; circ(x, y, r); ctx.fill(); }
    ctx.strokeStyle = 'rgba(100,140,185,.5)'; ctx.lineWidth = 2.4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(c + (rn() - .5) * 30, c + (rn() - .5) * 30, 28 + i * 14, rn() * TAU, rn() * TAU + 1.6); ctx.stroke(); }   // compacted layers: they make the roll legible
    ctx.fillStyle = 'rgba(70,60,60,.5)'; for (let i = 0; i < 6; i++) { circ(c + (rn() - .5) * 110, c + (rn() - .5) * 110, 1.2 + rn() * 2); ctx.fill(); }   // grit and a few pebbles
    const sg = ctx.createRadialGradient(c - 24, c - 28, 20, c + 6, c + 8, 84); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.6, 'rgba(60,100,150,.2)'); sg.addColorStop(1, 'rgba(25,50,100,.7)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, 170, 170);
    ctx.restore();
    ctx.strokeStyle = 'rgba(30,55,100,.95)'; ctx.lineWidth = 4; circ(c, c, 79); ctx.stroke();
  });
}
HZ.snowball = {
  label: 'Rolling snowball', tip: 'A snowball starts small and grows as it rolls. Read its path.', w: 1.1, max: 3, minDif: 0, gap: 1,
  spawn(s, dif) {
    const sg = Math.random() < .5 ? 1 : -1, n = dif >= 3.1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const sd = i ? -sg : sg;
      addHaz('snowball', { x: sd > 0 ? 30 + Math.random() * 90 : W - 30 - Math.random() * 90, y: -110 - i * 330, sd, vx: sd * (135 + 13 * dif), vy: 155 + 18 * dif, rmax: 44 + 7 * dif, r: 13, dist: 0, rot: 0, trail: [], acc: 0, margin: 260 });
    }
  },
  update(h, s, dt, dy) {
    for (const p of h.trail) p.y += dy;
    const go = ss(.4, 1.1, h.age), mx = h.vx * go * dt, my = h.vy * go * dt, d = Math.hypot(mx, my);
    h.x += mx; h.y += my; h.dist += d; h.acc += d; h.rot += d / h.r * h.sd;
    h.r = Math.min(h.rmax, 13 + .15 * h.dist);
    if (h.acc > 12) { h.acc = 0; h.trail.push({ x: h.x, y: h.y, r: h.r }); if (h.trail.length > 90) h.trail.shift(); }
    if (h.x < -h.r - 30 || h.x > W + h.r + 30) { h.dead = true; return; }
    if (h.age > 1.0 && h.r > 18 && hitCircle(h.x, h.y, h.r * .92)) damagePlayer(h.r > 58 && diffNow() > 3.4 ? 3 : 2, h.x, h.y);
  },
  drawUnder(h, t, s) {
    const tr = h.trail;
    if (tr.length > 1) {                                                                                            // the groove it digs
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let pass = 0; pass < 3; pass++) for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i], f = i / tr.length, w = (a.r + b.r) * (pass === 0 ? 1.05 : pass === 1 ? .8 : .45);
        ctx.strokeStyle = pass === 0 ? `rgba(255,255,255,${.6 * f})` : pass === 1 ? `rgba(125,155,190,${.55 * f})` : `rgba(85,115,155,${.35 * f})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.restore();
    }
    if (h.age < 1.1 || h.r < h.rmax) {                                                                              // the road ahead, widening with the ball
      const nx = h.vx, ny = h.vy, nl = Math.hypot(nx, ny), ux = nx / nl, uy = ny / nl, px = -uy, py = ux, steps = 14, ahead = 520, a = clamp(1 - h.age / 2.5, .35, 1);
      ctx.save(); ctx.beginPath(); const L = [], R2 = [];
      for (let i = 0; i <= steps; i++) { const d = i / steps * ahead, rr = Math.min(h.rmax, 13 + .15 * (h.dist + d)) * .95, cx = h.x + ux * d, cy = h.y + uy * d; L.push([cx + px * rr, cy + py * rr]); R2.push([cx - px * rr, cy - py * rr]); }
      ctx.moveTo(L[0][0], L[0][1]); L.forEach(q => ctx.lineTo(q[0], q[1])); R2.reverse().forEach(q => ctx.lineTo(q[0], q[1])); ctx.closePath();
      ctx.fillStyle = `rgba(255,110,40,${.17 * a})`; ctx.fill();
      ctx.strokeStyle = `rgba(255,100,30,${.95 * a})`; ctx.lineWidth = 2.6; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 45;
      ctx.beginPath(); L.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.beginPath(); R2.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
  },
  drawOver(h, t, s) {
    const r = h.r, sc = r / 80 * 1.0;
    ctx.fillStyle = 'rgba(10,30,60,.3)'; ell(h.x + r * .22, h.y + r * .32, r * 1.02, r * .95); ctx.fill();
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.drawImage(snowballSprite(), -r * 85 / 80, -r * 85 / 80, r * 170 / 80, r * 170 / 80); ctx.restore();
    ctx.save(); for (let i = 0; i < 12; i++) { const a = h.rot * .0 + i * 2.1 + t * 7, d = r * (1 + (i % 3) * .1), ux = h.vx / Math.hypot(h.vx, h.vy), uy = h.vy / Math.hypot(h.vx, h.vy); ctx.fillStyle = `rgba(255,255,255,${.5 - (i % 4) * .1})`; circ(h.x - ux * r * (.6 + (i % 5) * .22) + Math.cos(a) * r * .5, h.y - uy * r * (.6 + (i % 5) * .22) + Math.sin(a) * r * .5, 1.5 + (i % 3)); ctx.fill(); } ctx.restore();   // snow spray
  },
};


// ---- C\hz_C.js ----
