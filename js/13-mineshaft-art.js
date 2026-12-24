// ================= THE MINESHAFT: art =================
// Everything is registered from here into the tables the rest of the game already reads (FLOORGEN, FLOORDECAL, OBJ, SEP, GRADE, GBASE, EDGE),
// so js/05-art.js needs no change. Floors and blocks are painted once into canvases; GBASE only does a few cheap flat strokes per frame.
// Zones: mine1 timber gallery (warm, brown), mine2 flooded drift (teal water), mine3 crystal vein (indigo with glowing veins), mine4 deep seam (basalt and magma).

// ---------- floors (480x480 tileable, built a slice per frame by the existing job runner) ----------
FLOORGEN.mine1 = function* (d) {
  const h = yield* fld(211, 6, 5), g2 = yield* fld(212, 70, 2), b = yield* fld(213, 3, 3), k = litOf(h, 8), P = pal([[30,22,16],[72,54,38],[122,94,64],[168,138,96]]), WP = pal([[40,26,14],[96,66,36],[150,108,60]]);
  yield* paintFloor(d, (i, x, y) => {
    let c = P(.36 + h[i] * .55 + k[i] * 1.0 + (g2[i] - .5) * .3 + gr(x, y, 214) * .14);
    const m = ss(.56, .66, b[i]);                                   // patches of old floorboards in the packed earth
    if (m > 0) {
      const bw = 24, col = Math.floor(x / bw), ex = Math.min(x % bw, bw - x % bw), tone = (hash2(col, 3, 215) - .5) * .3;
      let w = WP(.5 + tone + (h[i] - .5) * .5 + gr(x, y, 216) * .2 + Math.sin(y * TAU * 27 / FT + col * 9) * .03);
      if (ex < 1.3) w = [16, 10, 6]; if ((y + col * 97) % 160 < 2) w = [16, 10, 6];
      c = mixc(c, w, m);
    }
    return c;
  });
};
FLOORGEN.mine2 = function* (d) {
  const h = yield* fld(221, 7, 5), w = yield* fld(222, 4, 5), r = yield* fld(223, 5, 4), k = litOf(h, 9), P = pal([[8,22,26],[22,52,58],[48,92,94],[92,138,128]]), Wt = pal([[6,28,42],[14,64,84],[40,120,140]]);
  yield* paintFloor(d, (i, x, y) => {
    let c = P(.34 + h[i] * .5 + k[i] * 1.0 + gr(x, y, 224) * .13);
    const inW = 1 - ss(.5, .56, w[i]);                              // standing pools of black water
    if (inW > 0) { let wc = Wt(.35 + (h[i] - .5) * .5 + k[i] * 1.4); wc = mixc(wc, [170, 240, 240], ss(.9, .98, ridged(r[i])) * .4); c = mixc(c, wc, inW * .92); }
    c = mixc(c, [10, 16, 18], ss(.44, .5, w[i]) * (1 - ss(.5, .56, w[i])) * .45);
    return c;
  });
};
FLOORGEN.mine3 = function* (d) {
  const h = yield* fld(231, 7, 5), r = yield* fld(232, 4, 4), r2 = yield* fld(233, 5, 4), k = litOf(h, 10), P = pal([[8,8,22],[24,22,54],[54,52,100],[98,96,150]]);
  yield* paintFloor(d, (i, x, y) => {
    let c = P(.34 + h[i] * .5 + k[i] * 1.1 + gr(x, y, 234) * .13);
    const v = ridged(r[i]), gv = ss(.962, .99, v), cv = ss(.985, .997, v);
    if (gv > 0) c = mixc(c, [40, 130, 180], gv * .42); if (cv > 0) c = mixc(c, [150, 250, 255], cv * .9);
    const v2 = ridged(r2[i]), g3 = ss(.968, .992, v2), c3 = ss(.988, .998, v2);
    if (g3 > 0) c = mixc(c, [140, 50, 160], g3 * .42); if (c3 > 0) c = mixc(c, [255, 150, 240], c3 * .9);
    return c;
  });
};
FLOORGEN.mine4 = function* (d) {                                    // cracked basalt plates with magma in the seams (a wrapped Voronoi pattern)
  const h = yield* fld(241, 6, 5), k = litOf(h, 9), N = 9, CS = FT / N, pt = new Float32Array(N * N * 2);
  for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) { pt[(cy * N + cx) * 2] = .15 + hash2(cx, cy, 242) * .7; pt[(cy * N + cx) * 2 + 1] = .15 + hash2(cx, cy, 243) * .7; }
  const P = pal([[8,5,6],[28,18,18],[62,44,38],[110,82,66]]), V = pal([[130,24,4],[250,100,18],[255,190,70],[255,240,170]]);
  yield* paintFloor(d, (i, x, y) => {
    const cx = Math.floor(x / CS), cy = Math.floor(y / CS); let d1 = 1e9, d2 = 1e9, id = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = ((cx + ox) % N + N) % N, gy = ((cy + oy) % N + N) % N, q = (gy * N + gx) * 2, dx = (cx + ox + pt[q]) * CS - x, dy = (cy + oy + pt[q + 1]) * CS - y, dd = dx * dx + dy * dy;
      if (dd < d1) { d2 = d1; d1 = dd; id = gy * N + gx; } else if (dd < d2) d2 = dd;
    }
    const e = Math.sqrt(d2) - Math.sqrt(d1);
    let c = P(.32 + (hash2(id, 5, 244) - .5) * .35 + h[i] * .35 + k[i] * 1.0 + Math.min(.14, Math.sqrt(d1) / CS * .24) + gr(x, y, 245) * .12);
    if (e < 7) c = mixc(c, [120, 28, 6], (1 - e / 7) * .5);
    if (e < 3) c = mixc(c, V(.15 + (1 - e / 3) * .7), (1 - e / 3) * .9);
    return c;
  });
};

// ---------- floor details, stamped once (away from the tile edges) ----------
FLOORDECAL.mine1 = (g, rn) => {
  for (let i = 0; i < 28; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28), r = 2 + rn() * 3; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + 1, y + 1.5, r, r * .8, 0, 0, TAU); g.fill(); g.fillStyle = ['#7d7061', '#5e5347', '#928472'][i % 3]; g.beginPath(); g.ellipse(x, y, r, r * .8, rn() * 3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .3, 0, TAU); g.fill(); }
  for (let i = 0; i < 10; i++) { const x = 16 + rn() * (FT - 32), y = 16 + rn() * (FT - 32); g.fillStyle = i % 2 ? '#ffd860' : '#ff9a4a'; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 2.4, y); g.lineTo(x, y + 3); g.lineTo(x - 2.4, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x - .5, y - 1.5, 1, 1); }
  for (let i = 0; i < 5; i++) { const x = 40 + rn() * (FT - 80), y = 40 + rn() * (FT - 80), a = rn() * 3.14, L = 40 + rn() * 26; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(2, 3, L, 11); g.fillStyle = ['#6b4a2a', '#5a3d22', '#7a5632'][i % 3]; g.fillRect(0, 0, L, 11); g.strokeStyle = 'rgba(20,10,4,.6)'; g.lineWidth = 1; g.strokeRect(.5, .5, L - 1, 10); g.beginPath(); g.moveTo(2, 5.5); g.lineTo(L - 2, 4.5); g.stroke(); g.fillStyle = '#2a2a2e'; g.fillRect(4, 4, 2, 2); g.fillRect(L - 6, 5, 2, 2); g.restore(); }
  for (let i = 0; i < 4; i++) { const x = 30 + rn() * (FT - 60), y = 30 + rn() * (FT - 60); g.fillStyle = 'rgba(8,4,0,.28)'; g.beginPath(); g.ellipse(x, y, 16 + rn() * 14, 8 + rn() * 7, rn(), 0, TAU); g.fill(); }
};
FLOORDECAL.mine2 = (g, rn) => {
  for (let i = 0; i < 22; i++) { const x = 24 + rn() * (FT - 48), y = 14 + rn() * (FT - 28); g.strokeStyle = `rgba(190,240,240,${.14 + rn() * .2})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, 10 + rn() * 14, 4 + rn() * 5, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(x, y, 4 + rn() * 5, 2, 0, 0, TAU); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = 50 + rn() * (FT - 100), y = 50 + rn() * (FT - 100), L = 56 + rn() * 30, a = (rn() - .5) * .5; g.save(); g.translate(x, y); g.rotate(a); for (let j = 0; j < 4; j++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(2, j * 12 + 3, L, 11); g.fillStyle = ['#4a4030', '#5a4a36', '#3e382c', '#524634'][j]; g.fillRect(0, j * 12, L, 11); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; g.strokeRect(.5, j * 12 + .5, L - 1, 10); g.fillStyle = 'rgba(120,170,120,.35)'; g.fillRect(rn() * L * .5, j * 12 + 1, L * .3, 4); } g.restore(); }
  for (let i = 0; i < 12; i++) { const x = 16 + rn() * (FT - 32), y = 16 + rn() * (FT - 32); g.fillStyle = 'rgba(40,100,50,.55)'; for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(x + rn() * 10, y + rn() * 8, 2.5 + rn() * 3, 0, TAU); g.fill(); } }
  for (let i = 0; i < 5; i++) { const x = 30 + rn() * (FT - 60), y = 30 + rn() * (FT - 60); g.strokeStyle = '#6a5a3a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 7.6, 0, TAU); g.stroke(); }
};
FLOORDECAL.mine3 = (g, rn) => {
  const cols = [['#e8ffff', '#5ff0ff', '95,240,255'], ['#fff0fb', '#ff7ae8', '255,122,232'], ['#f4fff0', '#9dff9d', '157,255,157']];
  for (let i = 0; i < 16; i++) {
    const x = 26 + rn() * (FT - 52), y = 26 + rn() * (FT - 52), c = cols[i % 3], gg = g.createRadialGradient(x, y, 0, x, y, 30); gg.addColorStop(0, `rgba(${c[2]},.38)`); gg.addColorStop(1, `rgba(${c[2]},0)`); g.fillStyle = gg; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + 3, y + 5, 11, 7, 0, 0, TAU); g.fill();
    const n = 3 + (rn() * 3 | 0); for (let j = 0; j < n; j++) { const a = -1.57 + (j - (n - 1) / 2) * .5 + (rn() - .5) * .3, l = 9 + rn() * 12, w = 2.8 + rn() * 2; const lg = g.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l); lg.addColorStop(0, c[1]); lg.addColorStop(1, c[0]); g.fillStyle = lg; g.beginPath(); g.moveTo(x - w * Math.cos(a + 1.57) , y - w * Math.sin(a + 1.57)); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x + w * Math.cos(a + 1.57), y + w * Math.sin(a + 1.57)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,0,40,.55)'; g.lineWidth = 1; g.stroke(); }
  }
  for (let i = 0; i < 40; i++) { const x = 8 + rn() * (FT - 16), y = 8 + rn() * (FT - 16); g.fillStyle = `rgba(210,240,255,${.25 + rn() * .45})`; g.fillRect(x, y, 1.4, 1.4); }
};
FLOORDECAL.mine4 = (g, rn) => {
  for (let i = 0; i < 16; i++) { const x = 18 + rn() * (FT - 36), y = 18 + rn() * (FT - 36), a = rn() * TAU, L = 8 + rn() * 12; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.moveTo(-L, 2); g.lineTo(L * .2, -5); g.lineTo(L, 3); g.lineTo(-L * .2, 6); g.closePath(); g.fill(); g.fillStyle = '#0a0709'; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * .2, -6); g.lineTo(L, 0); g.lineTo(-L * .2, 4); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,200,160,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * .2, -6); g.lineTo(L, 0); g.stroke(); g.restore(); }
  for (let i = 0; i < 30; i++) { const x = 8 + rn() * (FT - 16), y = 8 + rn() * (FT - 16), r = 1 + rn() * 1.6, gg = g.createRadialGradient(x, y, 0, x, y, r * 5); gg.addColorStop(0, 'rgba(255,200,90,.9)'); gg.addColorStop(.3, 'rgba(255,110,30,.35)'); gg.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gg; g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10); }
  for (let i = 0; i < 12; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.fillStyle = 'rgba(150,140,130,.22)'; g.beginPath(); g.ellipse(x, y, 5 + rn() * 9, 3 + rn() * 5, rn() * 3, 0, TAU); g.fill(); }
};

// ---------- block skins (one sprite per rectangle) ----------
OBJ.mine1 = (g, w, h, rn, seed) => {                                // timber props: planks, iron straps and nails
  const wood = pal([[24,14,8],[70,44,24],[128,88,48],[178,134,78]]), horiz = w >= h;
  matPass(g, w, h, { seed, cr: 3, bevel: 3, edge: 1, f: .04, rough: .35, dome: .5, shadow: 'rgba(20,10,0,.6)',
    color: (lit, n, hg, x, y) => { const gn = horiz ? tn2(x * .02, y * .6, seed + 4) : tn2(x * .6, y * .02, seed + 4); return wood(.46 + lit * .55 + (gn - .5) * .9); } });
  const pl = Math.max(2, Math.round((horiz ? h : w) / 13)), pw = (horiz ? h : w) / pl;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; for (let i = 1; i < pl; i++) { if (horiz) ctx.fillRect(1, i * pw - .7, w - 2, 1.4); else ctx.fillRect(i * pw - .7, 1, 1.4, h - 2); }
  const len = horiz ? w : h, n = Math.max(1, Math.floor(len / 64));
  for (let i = 0; i < n; i++) {
    const p = (i + .5) / n * len; ctx.fillStyle = '#1e2026'; if (horiz) ctx.fillRect(p - 4, 1, 8, h - 2); else ctx.fillRect(1, p - 4, w - 2, 8);
    ctx.fillStyle = 'rgba(180,190,205,.5)'; if (horiz) ctx.fillRect(p - 4, 1, 2, h - 2); else ctx.fillRect(1, p - 4, w - 2, 2);
    ctx.fillStyle = '#8c94a2'; for (const q of horiz ? [5, h - 5] : [5, w - 5]) { circ(horiz ? p : q, horiz ? q : p, 1.5); ctx.fill(); }
  }
  ctx.fillStyle = 'rgba(30,18,8,.9)'; for (let i = 0; i < Math.max(2, w * h / 1200); i++) { circ(4 + rn() * (w - 8), 4 + rn() * (h - 8), 1); ctx.fill(); }
};
OBJ.mine2 = rockObj({ pal: [[8,18,22],[22,48,54],[52,92,92],[104,142,130]], moss: true, cracks: true, rough: .8, edge: 3, shadow: 'rgba(0,20,24,.6)',
  deco: (g, w, h, rn) => { const n = Math.max(1, Math.round(w * h / 900)); for (let i = 0; i < n; i++) { const x = 8 + rn() * (w - 16), y = 8 + rn() * (h - 16); ctx.fillStyle = 'rgba(190,245,245,.28)'; ctx.beginPath(); ctx.ellipse(x, y, 2 + rn() * 3, 1.2, rn(), 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(190,245,245,.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 5, 4, 1.6, 0, 0, TAU); ctx.stroke(); } } });
OBJ.mine3 = rockObj({ pal: [[8,8,22],[26,24,60],[60,58,110],[112,110,170]], cracks: true, rough: .95, edge: 3.5,
  deco: (g, w, h, rn) => crystals(w, h, rn, Math.max(2, Math.round(w * h / 700)), ['#7ff6ff', '#ff7ae8', '#9dff9d']) });
OBJ.mine4 = rockObj({ pal: [[6,3,4],[34,18,16],[76,44,34],[130,84,62]], vein: true, cracks: true, cr: 5, edge: 3.5, rough: 1, shadow: 'rgba(255,90,10,.35)',
  deco: (g, w, h, rn) => { ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2; const R = 15; for (let cy = 8; cy < h; cy += R * 1.5) for (let cx = 8 + ((cy / (R * 1.5) | 0) % 2) * R * .87; cx < w; cx += R * 1.74) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52; ctx.lineTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .55); } ctx.closePath(); ctx.stroke(); } } });
SEP.mine3 = { tint: '#bfe8ff', ta: .1 };
SEP.mine4 = { tint: '#ff7a30', ta: .08 };
SEP.mine2 = { tint: '#a8fff0', ta: .08 };

// ---------- colour grade, ground scenery (cheap, per frame) ----------
GRADE.mine1 = '#ffb25a'; GRADE.mine2 = '#5ad6c8'; GRADE.mine3 = '#9a8aff'; GRADE.mine4 = '#ff6a2a';
GBASE.mine1 = function (d, s) {                                    // shadows of the overhead timber frames, one every so often
  const sp = 520, y0 = (d % sp);
  for (let y = y0 - sp; y < H + 40; y += sp) {
    ctx.fillStyle = 'rgba(8,4,0,.2)'; ctx.fillRect(0, y - 9, W, 18);
    ctx.fillStyle = 'rgba(255,230,180,.07)'; ctx.fillRect(0, y - 9, W, 2);
    ctx.fillStyle = 'rgba(8,4,0,.3)'; ctx.fillRect(0, y - 14, 22, 28); ctx.fillRect(W - 22, y - 14, 22, 28);
  }
};
GBASE.mine2 = function (d, s) {                                    // drips: rings that spread on the black water
  for (let i = 0; i < 6; i++) {
    const cyc = 2.4 + i * .37, ph = ((s.t + i * 1.7) % cyc) / cyc, y = ((d + i * 211) % (H + 160)) - 80, x = 40 + hash2(Math.floor((d + i * 211) / (H + 160)), i, 77) * (W - 80);
    ctx.strokeStyle = `rgba(200,250,250,${.4 * (1 - ph)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, 4 + 20 * ph, 2 + 9 * ph, 0, 0, TAU); ctx.stroke();
  }
};
GBASE.mine3 = function (d, s) {                                    // glints that wink on the crystal floor
  for (let i = 0; i < 16; i++) {
    const seg = Math.floor((d + i * 97) / 700), y = H - (((d + i * 97) % 700) / 700) * (H + 80) + 40 - 0, x = 20 + hash2(seg, i, 91) * (W - 40), a = .5 + .5 * Math.sin(s.t * 3 + i * 2.3);
    if (a < .3) continue; ctx.strokeStyle = `rgba(220,250,255,${.7 * a})`; ctx.lineWidth = 1.4; const L = 3 + 5 * a; ctx.beginPath(); ctx.moveTo(x - L, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - L); ctx.lineTo(x, y + L); ctx.stroke();
  }
};
GBASE.mine4 = function (d, s) {                                    // heat pouring in from the walls
  const f = .85 + .15 * Math.sin(s.t * 4), gl = ctx.createLinearGradient(0, 0, 70, 0); gl.addColorStop(0, `rgba(255,90,20,${.26 * f})`); gl.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = gl; ctx.fillRect(0, 0, 70, H); const gr2 = ctx.createLinearGradient(W, 0, W - 70, 0); gr2.addColorStop(0, `rgba(255,90,20,${.26 * f})`); gr2.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = gr2; ctx.fillRect(W - 70, 0, 70, H);
};

// ---------- edge props: the usual block art hanging in over the sides, with a light of the place on the inner end ----------
(function () {
  const lights = { mine1: ['255,190,90', 'lantern'], mine2: ['120,235,220', 'drip'], mine3: ['150,240,255', 'crystal'], mine4: ['255,110,40', 'magma'] };
  for (const id of MINE_ZONES) {
    const sprites = edgeSprites(id), [rgb, kind] = lights[id];
    sprites.forEach((c, k) => {
      const g = c.getContext('2d'), rn = mk(hashStr(id) + k * 17), ends = [c.width - PAD - 6, PAD + 6];
      for (const ex of ends) {
        const y = c.height * (.3 + .4 * rn());
        const gg = g.createRadialGradient(ex, y, 0, ex, y, 30); gg.addColorStop(0, `rgba(${rgb},.55)`); gg.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gg; g.beginPath(); g.arc(ex, y, 30, 0, TAU); g.fill();
        if (kind === 'lantern') { g.fillStyle = '#20150c'; g.fillRect(ex - 4, y - 9, 8, 14); g.fillStyle = '#ffd890'; g.fillRect(ex - 2.5, y - 6, 5, 8); }
        else if (kind === 'crystal') { g.fillStyle = '#c8f8ff'; g.beginPath(); g.moveTo(ex, y - 12); g.lineTo(ex + 5, y + 4); g.lineTo(ex - 5, y + 4); g.closePath(); g.fill(); g.fillStyle = '#ff9ae8'; g.beginPath(); g.moveTo(ex + 8, y - 4); g.lineTo(ex + 12, y + 6); g.lineTo(ex + 4, y + 6); g.closePath(); g.fill(); }
        else if (kind === 'magma') { g.strokeStyle = '#ffb040'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(ex - 8, y - 10); g.lineTo(ex, y - 2); g.lineTo(ex - 5, y + 6); g.lineTo(ex + 3, y + 14); g.stroke(); g.strokeStyle = '#fff0b0'; g.lineWidth = 1; g.stroke(); }
        else { g.fillStyle = 'rgba(210,250,250,.8)'; g.beginPath(); g.ellipse(ex, y, 3, 5, 0, 0, TAU); g.fill(); }
      }
    });
  }
})();
