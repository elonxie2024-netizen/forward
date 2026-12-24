// ================= drawing =================
const hslc = (a, dl = 0, al = 1) => `hsl(${a[0]} ${a[1]}% ${clamp(a[2] + dl, 0, 100)}% / ${al})`;

// ================= art: everything is drawn from code, top-down, in the style of each place =================
function mk(seed) {                                    // small seeded random: same seed, same picture
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hashStr = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
const ell = (x, y, rx, ry, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); };
function blob(cx, cy, R, n, jag, rn) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU, r = R * (1 - jag + jag * 2 * rn()); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}
function polyPath(pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
const LIGHT = -2.4;                                    // light comes from the upper left
function facets(pts, cx, cy, h, sa, l, amp) {          // a rock: one lit/shaded triangle per edge
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.closePath();
    const am = Math.atan2((p0[1] + p1[1]) / 2 - cy, (p0[0] + p1[0]) / 2 - cx);
    ctx.fillStyle = `hsl(${h} ${sa}% ${l + Math.cos(am - LIGHT) * amp}%)`; ctx.fill();
  }
}
function canopy(cx, cy, R, rn, c0, c1, c2) {            // tree seen from above
  ctx.fillStyle = 'rgba(0,0,0,.32)'; circ(cx + R * .12, cy + R * .18, R); ctx.fill();
  const g = ctx.createRadialGradient(cx - R * .3, cy - R * .35, R * .1, cx, cy, R);
  g.addColorStop(0, c0); g.addColorStop(.55, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; circ(cx, cy, R); ctx.fill();
  for (let i = 0; i < 7; i++) { const a = rn() * TAU, d = rn() * R * .7; ctx.fillStyle = `rgba(200,255,150,${.10 + rn() * .12})`; circ(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (.14 + rn() * .12)); ctx.fill(); }
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.5; circ(cx, cy, R); ctx.stroke();
}
function frond(cx, cy, len, n, rot, col) {              // palm / fern: leaves fanning out from a point
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, len * .09); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + Math.cos(a + .35) * len * .6, cy + Math.sin(a + .35) * len * .6, cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke(); }
  ctx.lineCap = 'butt';
}

// ---------- noise and colour helpers ----------
function hash2(ix, iy, seed) { let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, seed, px, py) {                  // value noise; px/py make the lattice wrap so textures tile
  const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  let xa = x0, xb = x0 + 1, ya = y0, yb = y0 + 1;
  if (px) { xa = ((xa % px) + px) % px; xb = ((xb % px) + px) % px; }
  if (py) { ya = ((ya % py) + py) % py; yb = ((yb % py) + py) % py; }
  const a = hash2(xa, ya, seed), b = hash2(xb, ya, seed), c = hash2(xa, yb, seed), d = hash2(xb, yb, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, seed, oct = 4, px = 0, py = 0) {
  let sum = 0, amp = .5, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) { sum += amp * vnoise(x * f, y * f, seed + o * 31, px * f, py * f); norm += amp; amp *= .5; f *= 2; }
  return sum / norm;
}
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pal = stops => t => {
  t = t < 0 ? 0 : t > 1 ? 1 : t; const p = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)), f = p - i, a = stops[i], b = stops[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
};

// ================= FLOORS: real per-pixel textures, tileable, scrolled with the run =================
const FT = 480, FLOORS = {};
function* fld(seed, cells, oct, sx = 1, sy = 1) {      // a tileable noise field over the whole texture (a generator, so it can be built a slice per frame)
  const a = new Float32Array(FT * FT), cx = cells * sx, cy = cells * sy;
  for (let y = 0; y < FT; y++) { for (let x = 0; x < FT; x++) a[y * FT + x] = fbm(x / FT * cx, y / FT * cy, seed, oct, cx, cy); if ((y & 31) === 31) yield; }
  return a;
}
function litOf(hf, k) {                                  // emboss: slopes facing the upper-left are bright
  const a = new Float32Array(FT * FT);
  for (let y = 0; y < FT; y++) { const ym = ((y + FT - 1) % FT) * FT, yp = ((y + 1) % FT) * FT;
    for (let x = 0; x < FT; x++) { const xm = (x + FT - 1) % FT, xp = (x + 1) % FT; a[y * FT + x] = (hf[yp + xp] - hf[ym + xm]) * k; } }
  return a;
}
const gr = (x, y, s) => (hash2(x, y, s) - .5) * .5;       // per-pixel grain (kept low so the ground stays clean)
function* paintFloor(d, fn) {
  for (let y = 0, i = 0; y < FT; y++) { for (let x = 0; x < FT; x++, i++) {
    const c = fn(i, x, y), o = i * 4, lum = c[0] * .3 + c[1] * .59 + c[2] * .11;   // grade: punchier colour, a little more contrast
    d[o] = ((lum + (c[0] - lum) * 1.12 - 118) * 1.06 + 118) * .86; d[o + 1] = ((lum + (c[1] - lum) * 1.12 - 118) * 1.06 + 118) * .86; d[o + 2] = ((lum + (c[2] - lum) * 1.12 - 118) * 1.06 + 118) * .86; d[o + 3] = 255; }
    if ((y & 31) === 31) yield; }
}
const ridged = v => 1 - Math.abs(v * 2 - 1);

const FLOORGEN = {
  *forest(d) {
    const h = yield* fld(1, 5, 4), b = yield* fld(2, 3, 3), k = litOf(h, 6), P = pal([[26, 56, 30], [46, 94, 44], [82, 130, 56], [120, 156, 70]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(h[i] * 1.5 - .25 + k[i] + gr(x, y, 5) * .16);
      const lit = ss(.5, .62, b[i]); c = mixc(c, [84, 60, 34], lit * (.55 + gr(x, y, 6) * .6));     // leaf litter
      const dap = ss(.62, .74, b[i]); c = mixc(c, [150, 160, 70], dap * .35);                        // dapples of sunlight
      return c;
    });
  },
  *orchard(d) {
    const h = yield* fld(3, 8, 3), blade = yield* fld(4, 60, 2), k = litOf(h, 4), P = pal([[40, 100, 38], [70, 142, 50], [112, 178, 72]]);
    yield* paintFloor(d, (i, x, y) => {
      const mow = .5 + .5 * Math.sin(y * 6.2832 / 60);
      return P(.38 + h[i] * .5 + k[i] * .4 + (blade[i] - .5) * .5 + (mow - .5) * .22 + gr(x, y, 7) * .12);
    });
  },
  *meadow(d) {
    const h = yield* fld(5, 7, 4), blade = yield* fld(6, 70, 2), k = litOf(h, 4), P = pal([[56, 124, 40], [96, 164, 54], [150, 200, 84]]);
    yield* paintFloor(d, (i, x, y) => P(.4 + h[i] * .55 + k[i] * .35 + (blade[i] - .5) * .55 + gr(x, y, 8) * .1));
  },
  *beach(d) {
    const w = yield* fld(7, 4, 3), g2 = yield* fld(8, 30, 2), P = pal([[170, 138, 88], [214, 184, 132], [240, 222, 176], [252, 242, 208]]);
    yield* paintFloor(d, (i, x, y) => {
      const rip = Math.sin((y + w[i] * 140) * 6.2832 * 11 / FT), t = .5 + rip * .14 + (w[i] - .5) * .5 + (g2[i] - .5) * .25 + gr(x, y, 9) * .2;
      let c = P(t); const wet = ss(.55, .7, w[i]); c = mixc(c, [150, 120, 78], wet * .35); return c;
    });
  },
  *mountains(d) {
    const h = yield* fld(9, 6, 5), r = yield* fld(10, 5, 4), k = litOf(h, 9), sn = yield* fld(11, 3, 3), P = pal([[30, 34, 44], [70, 76, 90], [124, 130, 142], [184, 190, 200]]);
    yield* paintFloor(d, (i, x, y) => {
      let t = .38 + h[i] * .5 + k[i] + gr(x, y, 12) * .14;
      if (ridged(r[i]) > .93) t -= .24;                                                                 // cracks between slabs
      let c = P(t);
      const s = ss(.6, .72, sn[i] + k[i] * .25); if (s > 0) c = mixc(c, pal([[170, 188, 214], [244, 250, 255]])(.5 + k[i] * 1.2), s * .92);   // snow drifts
      return c;
    });
  },
  *desert(d) {
    const w = yield* fld(13, 3, 4), g2 = yield* fld(14, 40, 2), P = pal([[150, 92, 46], [204, 140, 74], [236, 184, 108], [250, 218, 150]]);
    yield* paintFloor(d, (i, x, y) => {
      const ph = (x * 5 + y * 2) / FT * 6.2832 + w[i] * 7, dune = Math.sin(ph);
      const slope = Math.cos(ph);                                                                      // lit side / shadow side
      const t = .52 + slope * .2 + dune * .06 + (w[i] - .5) * .35 + (g2[i] - .5) * .18 + gr(x, y, 15) * .13;
      return P(t);
    });
  },
  *swamp(d) {
    const w = yield* fld(16, 4, 5), m = yield* fld(17, 9, 4), k = litOf(m, 6), g2 = yield* fld(18, 50, 2);
    const mud = pal([[26, 24, 14], [52, 50, 26], [84, 92, 44]]), water = pal([[8, 28, 28], [16, 52, 48], [40, 88, 76]]);
    yield* paintFloor(d, (i, x, y) => {
      const t = w[i], inWater = 1 - ss(.46, .52, t);
      const land = mud(.3 + m[i] * .6 + k[i] * .6 + (g2[i] - .5) * .35 + gr(x, y, 19) * .14);
      const wat = water(.35 + (m[i] - .5) * .5 + k[i] * 1.2 + (ss(.7, .8, g2[i])) * .5);
      let c = mixc(land, wat, inWater);
      const shore = ss(.4, .5, t) * (1 - ss(.5, .56, t)); c = mixc(c, [18, 20, 10], shore * .5);
      return c;
    });
  },
  *city(d) {
    const g1 = yield* fld(20, 90, 2), p = yield* fld(21, 4, 3), r = yield* fld(22, 5, 4), P = pal([[40, 42, 48], [66, 68, 76], [98, 100, 110]]);
    yield* paintFloor(d, (i, x, y) => {
      let t = .42 + (g1[i] - .5) * .5 + (p[i] - .5) * .25 + gr(x, y, 23) * .24;
      if (ridged(r[i]) > .955) t -= .3;                                                                 // cracks
      let c = P(t); const oil = ss(.62, .72, p[i]); c = mixc(c, [28, 30, 38], oil * .5);
      return c;
    });
  },
  *ocean(d) {
    const w = yield* fld(24, 5, 5), r = yield* fld(25, 6, 4), k = litOf(w, 7), P = pal([[6, 52, 98], [12, 92, 148], [28, 140, 186], [86, 194, 220]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(.28 + w[i] * .7 + k[i] * .8);
      const caus = ridged(r[i]); const cs = ss(.9, .985, caus); c = mixc(c, [190, 240, 250], cs * .42);   // caustic light lines
      return c;
    });
  },
  *arctic(d) {
    const s = yield* fld(26, 4, 4, 5, 1), w = yield* fld(27, 5, 4), r = yield* fld(28, 5, 4), k = litOf(s, 8), P = pal([[170, 198, 226], [210, 230, 246], [238, 248, 255], [255, 255, 255]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(.42 + k[i] * .6 + (w[i] - .5) * .5 + gr(x, y, 29) * .1);
      const cr = ridged(r[i]); if (cr > .978) c = mixc(c, [110, 160, 208], ss(.978, .99, cr) * .6);        // cracks in the ice
      if (hash2(x, y, 30) > .9975) c = [255, 255, 255];                                                // glints
      return c;
    });
  },
  *storm(d) {
    const w = yield* fld(31, 5, 5), w2 = yield* fld(32, 9, 4), k = litOf(w, 9), P = pal([[8, 18, 30], [20, 40, 62], [44, 74, 104], [90, 124, 152]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(.3 + w[i] * .6 + k[i] * 1.1);
      const cap = ss(.66, .76, w2[i] + k[i] * .4); c = mixc(c, [214, 226, 238], cap * .8 * (.6 + gr(x, y, 33) * .8));   // whitecaps
      return c;
    });
  },
  *cave(d) {
    const h = yield* fld(34, 7, 5), r = yield* fld(35, 4, 4), k = litOf(h, 10), P = pal([[10, 8, 16], [30, 24, 44], [64, 54, 88], [110, 98, 140]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(.36 + h[i] * .5 + k[i] * 1.1 + gr(x, y, 36) * .14);
      const v = ridged(r[i]); const vs = ss(.972, .99, v); if (vs > 0) c = mixc(c, [150, 110, 255], vs * .5);   // glowing mineral veins
      return c;
    });
  },
  *moon(d) {
    const h = yield* fld(37, 6, 5), k = litOf(h, 8), g2 = yield* fld(38, 80, 2), P = pal([[44, 44, 54], [96, 96, 108], [150, 150, 160], [200, 200, 208]]);
    yield* paintFloor(d, (i, x, y) => P(.4 + (h[i] - .5) * .5 + k[i] * .9 + (g2[i] - .5) * .3 + gr(x, y, 39) * .13));
  },
  *space(d) {
    const n1 = yield* fld(40, 3, 6), n2 = yield* fld(41, 4, 5), n3 = yield* fld(42, 2, 4);
    yield* paintFloor(d, (i, x, y) => {
      let c = [3, 3, 12];
      c = mixc(c, [110, 40, 150], ss(.42, .8, n1[i]) * .55);
      c = mixc(c, [30, 80, 170], ss(.45, .85, n2[i]) * .45);
      c = mixc(c, [190, 70, 120], ss(.62, .85, n3[i] * n1[i] * 2.2) * .35);
      if (hash2(x, y, 43) > .9988) { const b = 140 + hash2(x, y, 44) * 115; c = [b, b, b + 20]; }
      return c;
    });
  },
  *lair(d) {
    const h = yield* fld(45, 6, 5), r = yield* fld(46, 4, 5), k = litOf(h, 9), P = pal([[8, 4, 6], [30, 18, 20], [66, 42, 40], [110, 76, 66]]), V = pal([[110, 18, 4], [240, 90, 16], [255, 190, 70], [255, 245, 190]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(.34 + h[i] * .5 + k[i] * 1.1 + gr(x, y, 47) * .12);
      const v = ridged(r[i]); const glow = ss(.93, .985, v); if (glow > 0) c = mixc(c, [130, 34, 6], glow * .5);
      const core = ss(.974, .994, v); if (core > 0) c = mixc(c, V(.25 + core * .75), core);
      return c;
    });
  },
  *jungle(d) {
    const h = yield* fld(50, 6, 5), b = yield* fld(51, 4, 4), k = litOf(h, 6), P = pal([[6, 34, 28], [14, 82, 50], [36, 138, 62], [108, 198, 84]]);
    yield* paintFloor(d, (i, x, y) => { let c = P(.3 + h[i] * .75 + k[i] * .9 + gr(x, y, 52) * .1); c = mixc(c, [74, 46, 28], ss(.58, .7, b[i]) * .55); return c; });
  },
  *ruins(d) {
    const h = yield* fld(53, 8, 4), m = yield* fld(54, 4, 4), r = yield* fld(55, 5, 4);
    yield* paintFloor(d, (i, x, y) => {
      const row = Math.floor(y / 60), xo = (x + (row & 1) * 30) % FT, cx = Math.floor(xo / 60), tone = (hash2(cx, row, 56) - .5) * .22;
      const ex = Math.min(xo % 60, 60 - xo % 60), ey = Math.min(y % 60, 60 - y % 60), e = Math.min(ex, ey);
      let c = pal([[104, 90, 68], [168, 146, 108], [216, 194, 148]])(.45 + tone + (h[i] - .5) * .55 + gr(x, y, 57) * .12);
      if (e < 2.4) c = [26, 22, 18]; else if (e < 4.4) c = mixc(c, [244, 226, 180], (4.4 - e) / 2 * .22 * (ex < ey ? 1 : .6));
      const mo = ss(.58, .7, m[i] + (e < 6 ? .08 : 0)); c = mixc(c, [54, 112, 46], mo * .7);
      if (ridged(r[i]) > .975) c = mixc(c, [30, 24, 18], .6);
      return c;
    });
  },
  *factory(d) {
    const br = yield* fld(58, 3, 3, 1, 60), st = yield* fld(59, 4, 4);
    yield* paintFloor(d, (i, x, y) => {
      const px = x % 96, py = y % 96, e = Math.min(px, 96 - px, py, 96 - py), tone = (hash2(Math.floor(x / 96), Math.floor(y / 96), 60) - .5) * .12;
      let c = pal([[34, 42, 54], [76, 90, 108], [136, 150, 170]])(.42 + tone + (br[i] - .5) * .5 + gr(x, y, 61) * .12);
      if (e < 1.6) c = [14, 18, 24]; else if (e < 3.2) c = mixc(c, [190, 205, 225], .18);
      c = mixc(c, [26, 22, 18], ss(.62, .74, st[i]) * .45);
      return c;
    });
  },
  *abyss(d) {
    const w = yield* fld(62, 4, 5), r = yield* fld(63, 5, 4), k = litOf(w, 7), P = pal([[2, 8, 22], [6, 26, 56], [12, 60, 100], [30, 110, 150]]);
    yield* paintFloor(d, (i, x, y) => { let c = P(.2 + w[i] * .55 + k[i] * .8); const cs = ss(.93, .99, ridged(r[i])); return mixc(c, [60, 220, 230], cs * .3); });
  },
  *grid(d) {
    const n = yield* fld(64, 4, 4);
    yield* paintFloor(d, (i, x, y) => {
      let c = [8 + n[i] * 14, 6 + n[i] * 8, 28 + n[i] * 30];
      const lx = Math.min(x % 40, 40 - x % 40), ly = Math.min(y % 40, 40 - y % 40), l = Math.min(lx, ly);
      const mx = Math.min(x % 160, 160 - x % 160), my = Math.min(y % 160, 160 - y % 160), m = Math.min(mx, my);
      c = mixc(c, [44, 40, 130], Math.exp(-l * l / 1.1) * .8);
      const glow = Math.exp(-m / 3.2), core = Math.exp(-m * m / 1.6);
      c = [c[0] + 120 * glow * .5 + 90 * core, c[1] + 40 * glow * .5 + 200 * core, c[2] + 200 * glow * .5 + 255 * core];
      return c;
    });
  },
  *ashlands(d) {
    const h = yield* fld(65, 6, 5), r = yield* fld(66, 4, 5), a = yield* fld(67, 3, 4), k = litOf(h, 9), P = pal([[12, 10, 12], [38, 34, 36], [78, 72, 70], [128, 120, 114]]);
    yield* paintFloor(d, (i, x, y) => {
      let c = P(.3 + h[i] * .5 + k[i] * 1.1 + gr(x, y, 68) * .12);
      c = mixc(c, [150, 146, 140], ss(.6, .74, a[i]) * .35);
      const v = ridged(r[i]), gl = ss(.94, .985, v); if (gl > 0) c = mixc(c, [120, 36, 8], gl * .55);
      const co = ss(.975, .995, v); if (co > 0) c = mixc(c, [255, 150, 50], co);
      return c;
    });
  },};

// small stamped details that make each floor read as a place (tile seamlessly: drawn away from the edges)
const FLOORDECAL = {
  meadow(g, rn) { for (let i = 0; i < 70; i++) { const x = 10 + rn() * (FT - 20), y = 10 + rn() * (FT - 20), col = ['#ffffff', '#ffd54a', '#ff8ab4', '#b69cff'][i % 4];
    g.fillStyle = col; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 1.9, 0, TAU); g.fill(); } g.fillStyle = '#f5a623'; g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill(); } },
  orchard(g, rn) { for (let i = 0; i < 18; i++) { const x = 10 + rn() * (FT - 20), y = 10 + rn() * (FT - 20); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x + 1, y + 1.5, 3.4, 0, TAU); g.fill(); g.fillStyle = '#c92a24'; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x - 1, y - 1, 1, 0, TAU); g.fill(); } },
  forest(g, rn) { for (let i = 0; i < 22; i++) { const x = 10 + rn() * (FT - 20), y = 10 + rn() * (FT - 20); g.fillStyle = '#e9e2cf'; g.fillRect(x - 1, y, 2, 5); g.fillStyle = i % 3 ? '#b8452f' : '#d33a2f'; g.beginPath(); g.ellipse(x, y, 5, 3.5, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x - 1.5, y - 1, .9, 0, TAU); g.fill(); }
    for (let i = 0; i < 40; i++) { const x = 8 + rn() * (FT - 16), y = 8 + rn() * (FT - 16); g.save(); g.translate(x, y); g.rotate(rn() * 6); g.strokeStyle = 'rgba(60,150,70,.85)'; g.lineWidth = 1.6; for (let j = 0; j < 7; j++) { const a = j / 7 * TAU; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * 5, Math.sin(a) * 5 - 2, Math.cos(a) * 11, Math.sin(a) * 11); g.stroke(); } g.restore(); } },
  beach(g, rn) { for (let i = 0; i < 20; i++) { const x = 10 + rn() * (FT - 20), y = 10 + rn() * (FT - 20); g.fillStyle = 'rgba(80,55,25,.28)'; g.beginPath(); g.ellipse(x + 1, y + 2, 5, 3.5, 0, 0, TAU); g.fill();
      if (i % 4 === 0) { g.fillStyle = '#f07a3a'; g.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU - 1.57, r2 = j % 2 ? 2.6 : 7; g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); } g.closePath(); g.fill(); }
      else { g.fillStyle = ['#f7ede0', '#f0cfc0', '#e8dcc8'][i % 3]; g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x - 5, y - 3); g.quadraticCurveTo(x, y - 7, x + 5, y - 3); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,90,60,.5)'; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, y - 4); g.stroke(); } } },
  desert(g, rn) { for (let i = 0; i < 14; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28);
      if (i % 3 === 0) { g.strokeStyle = 'rgba(110,70,30,.55)'; g.lineWidth = 1.2; for (let r = 3; r <= 8; r += 2.5) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } }
      else { g.fillStyle = '#efe6cf'; g.beginPath(); g.ellipse(x, y, 6, 3.2, rn() * 3, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(x + 1, y + 2, 6, 3, 0, 0, TAU); g.fill(); } } },
  swamp(g, rn) { for (let i = 0; i < 16; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(x + 1.5, y + 2, 9, 0, TAU); g.fill();
      g.fillStyle = i % 2 ? '#4a9a3c' : '#3a8434'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 9, .5, TAU - .3); g.closePath(); g.fill(); g.strokeStyle = 'rgba(150,230,120,.4)'; g.lineWidth = 1; g.stroke();
      if (i % 5 === 0) { g.fillStyle = '#ff9ec7'; g.beginPath(); g.arc(x + 1, y - 1, 2.4, 0, TAU); g.fill(); } } },
  mountains(g, rn) { for (let i = 0; i < 16; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(x + 2, y + 3, 11, 0, TAU); g.fill(); g.fillStyle = '#17402a'; g.beginPath(); for (let j = 0; j < 18; j++) { const a = j / 18 * TAU, r2 = j % 2 ? 5 : 12; g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); } g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(x - 1, y - 1, 3, 0, TAU); g.fill(); } },
  city(g, rn) { for (let i = 0; i < 8; i++) { const x = 20 + rn() * (FT - 40), y = 20 + rn() * (FT - 40); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.stroke(); g.lineWidth = 1.2; for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(x - 6, y + j * 3.4); g.lineTo(x + 6, y + j * 3.4); g.stroke(); } } },
  ocean(g, rn) { for (let i = 0; i < 40; i++) { const x = 24 + rn() * (FT - 48), y = 14 + rn() * (FT - 28); g.strokeStyle = 'rgba(220,245,255,' + (.16 + rn() * .22) + ')'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 20, y); g.quadraticCurveTo(x - 10, y - 8, x, y); g.quadraticCurveTo(x + 10, y + 8, x + 20, y); g.stroke(); } },
  storm(g, rn) { for (let i = 0; i < 40; i++) { const x = 30 + rn() * (FT - 60), y = 14 + rn() * (FT - 28); g.strokeStyle = 'rgba(210,225,240,' + (.15 + rn() * .3) + ')'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 30, y + 4); g.quadraticCurveTo(x - 15, y - 14, x, y); g.quadraticCurveTo(x + 15, y + 14, x + 30, y - 2); g.stroke(); } },
  arctic(g, rn) { for (let i = 0; i < 12; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.fillStyle = 'rgba(40,90,150,.3)'; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + (j % 2) * 6, y + j * 9, 2.2, 3.4, 0, 0, TAU); g.fill(); } } },
  cave(g, rn) { for (let i = 0; i < 12; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.save(); g.shadowColor = '#9bf'; g.shadowBlur = 12; for (let j = 0; j < 3; j++) { const a = -1.9 + j * .45, l = 8 + rn() * 8; g.fillStyle = ['#8ff3ff', '#c9a0ff', '#ff9ee6'][j]; g.beginPath(); g.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x - 2, y + 2); g.lineTo(x + 3, y + 2); g.closePath(); g.fill(); } g.restore(); } },
  moon(g, rn) { for (let i = 0; i < 22; i++) { const r = 8 + rn() * rn() * 46, x = r + 6 + rn() * (FT - 2 * r - 12), y = r + 6 + rn() * (FT - 2 * r - 12);
      const gg = g.createRadialGradient(x + r * .25, y + r * .25, r * .1, x, y, r); gg.addColorStop(0, 'rgba(20,20,30,.5)'); gg.addColorStop(.8, 'rgba(40,40,54,.3)'); gg.addColorStop(1, 'rgba(255,255,255,.0)');
      g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.lineWidth = Math.max(1.2, r * .09); g.strokeStyle = 'rgba(235,235,245,.28)'; g.beginPath(); g.arc(x, y, r * .97, 3.6, 5.6); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(x, y, r * .97, .45, 2.5); g.stroke(); } },
  space(g, rn) { for (let i = 0; i < 6; i++) { const x = 20 + rn() * (FT - 40), y = 20 + rn() * (FT - 40), r = 3 + rn() * 3; const gg = g.createRadialGradient(x, y, 0, x, y, r * 7); gg.addColorStop(0, 'rgba(255,255,255,.9)'); gg.addColorStop(.12, 'rgba(200,220,255,.4)'); gg.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = gg; g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14); } },
  jungle(g, rn) { for (let i = 0; i < 26; i++) { const x = 20 + rn() * (FT - 40), y = 20 + rn() * (FT - 40), a = rn() * TAU, L = 24 + rn() * 26; g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(4, 5, L, L * .38, 0, 0, TAU); g.fill();
      const lg = g.createLinearGradient(-L, 0, L, 0); lg.addColorStop(0, ['#1f9e55', '#2dbf62', '#14804a'][i % 3]); lg.addColorStop(1, '#7be58f'); g.fillStyle = lg; g.beginPath(); g.ellipse(0, 0, L, L * .38, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0,50,25,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.lineWidth = 1; for (let j = -3; j <= 3; j++) { g.beginPath(); g.moveTo(j * L * .26, 0); g.lineTo(j * L * .26 + L * .16, L * .3); g.moveTo(j * L * .26, 0); g.lineTo(j * L * .26 + L * .16, -L * .3); g.stroke(); } g.restore(); }
    for (let i = 0; i < 14; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.fillStyle = i % 2 ? '#ff5a2a' : '#ffd23a'; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 4.5, 2.4, a, 0, TAU); g.fill(); } g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); } },
  ruins(g, rn) { for (let i = 0; i < 3; i++) { const x = 40 + rn() * (FT - 80), y = 40 + rn() * (FT - 80), r = 16 + rn() * 14; g.save(); g.shadowColor = '#5ff2d6'; g.shadowBlur = 6; g.strokeStyle = 'rgba(110,255,225,.35)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, r * .55, 0, TAU); g.stroke(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + i; g.beginPath(); g.moveTo(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } g.restore(); }
    for (let i = 0; i < 10; i++) { const x = 12 + rn() * (FT - 24), y = 12 + rn() * (FT - 24), pts = blob(x, y, 5 + rn() * 8, 7, .35, rn); g.fillStyle = 'rgba(30,22,14,.4)'; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); } },
  factory(g, rn) { const y0 = 150 + (rn() * 120 | 0); g.save(); g.beginPath(); g.rect(0, y0, FT, 26); g.clip(); g.fillStyle = '#1a1a1a'; g.fillRect(0, y0, FT, 26); g.fillStyle = '#f2c230'; for (let x = -40; x < FT + 40; x += 36) { g.beginPath(); g.moveTo(x, y0 + 26); g.lineTo(x + 18, y0 + 26); g.lineTo(x + 44, y0); g.lineTo(x + 26, y0); g.closePath(); g.fill(); } g.restore();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y0 - 2, FT, 2); g.fillRect(0, y0 + 26, FT, 2);
    for (let px = 0; px < FT; px += 96) for (let py = 0; py < FT; py += 96) for (const [ox, oy] of [[8, 8], [88, 8], [8, 88], [88, 88]]) { const x = px + ox, y = py + oy; g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x + .8, y + 1, 2.6, 0, TAU); g.fill(); g.fillStyle = '#8a98aa'; g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x - .7, y - .8, .9, 0, TAU); g.fill(); }
    for (let i = 0; i < 5; i++) { const x = 30 + rn() * (FT - 60), y = 30 + rn() * (FT - 60); g.fillStyle = '#10141a'; g.fillRect(x, y, 34, 34); g.strokeStyle = '#6a7788'; g.lineWidth = 1.4; for (let j = 4; j < 34; j += 6) { g.beginPath(); g.moveTo(x + j, y + 2); g.lineTo(x + j, y + 32); g.stroke(); } g.strokeStyle = '#98a6ba'; g.lineWidth = 2; g.strokeRect(x, y, 34, 34); } },
  abyss(g, rn) { for (let i = 0; i < 70; i++) { const x = 8 + rn() * (FT - 16), y = 8 + rn() * (FT - 16), r = 1 + rn() * 2.2, col = ['80,240,255', '255,90,220', '120,255,190'][i % 3]; const gg = g.createRadialGradient(x, y, 0, x, y, r * 6); gg.addColorStop(0, `rgba(${col},.9)`); gg.addColorStop(.25, `rgba(${col},.35)`); gg.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gg; g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12); } },
  grid(g, rn) { for (let i = 0; i < 12; i++) { const x = 40 * (1 + (rn() * 10 | 0)), y = 40 * (1 + (rn() * 10 | 0)); g.save(); g.shadowColor = i % 2 ? '#ff2fb3' : '#2ff0ff'; g.shadowBlur = 12; g.fillStyle = i % 2 ? '#ff6fd0' : '#7ffaff'; g.fillRect(x - 3, y - 3, 6, 6); g.restore(); }
    for (let i = 0; i < 6; i++) { const x = 40 * (1 + (rn() * 10 | 0)), y = 40 * (1 + (rn() * 10 | 0)), L = 40 * (2 + (rn() * 3 | 0)); g.strokeStyle = 'rgba(255,60,200,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y); g.lineTo(x + L, y + 40); g.stroke(); } },
  ashlands(g, rn) { for (let i = 0; i < 14; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + 2, y + 3, 10, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#15110f'; g.beginPath(); g.ellipse(x, y, 8, 6, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,120,40,.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 1, y + 2); g.lineTo(x + 5, y - 2); g.stroke(); }
    for (let i = 0; i < 30; i++) { const x = rn() * FT, y = rn() * FT; g.fillStyle = 'rgba(190,184,176,.35)'; g.beginPath(); g.ellipse(x, y, 4 + rn() * 8, 2 + rn() * 4, rn() * 3, 0, TAU); g.fill(); } },  lair(g, rn) { for (let i = 0; i < 20; i++) { const x = 14 + rn() * (FT - 28), y = 14 + rn() * (FT - 28), pts = blob(x, y, 5 + rn() * 9, 7, .35, rn); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); } },
};

const FJOBS = {};                                       // floors being built in the background, a slice per frame
function floorStart(id) {
  if (FLOORS[id] || FJOBS[id]) return;
  FJOBS[id] = (function* () {
    const c = document.createElement('canvas'); c.width = c.height = FT; const g = c.getContext('2d'), img = g.createImageData(FT, FT);
    yield* FLOORGEN[id](img.data); g.putImageData(img, 0, 0);
    if (FLOORDECAL[id]) { const saved = ctx; ctx = g; try { FLOORDECAL[id](g, mk(hashStr(id) + 77)); } finally { ctx = saved; } }
    FLOORS[id] = c;
  })();
}
function floorTex(id) {                                  // if it is not ready yet, finish it right now
  if (FLOORS[id]) return FLOORS[id];
  floorStart(id); const job = FJOBS[id]; while (!job.next().done); delete FJOBS[id];
  return FLOORS[id];
}
function pumpFloors(ms) {
  const t0 = performance.now();
  for (const id in FJOBS) { const j = FJOBS[id]; while (performance.now() - t0 < ms) { if (j.next().done) { delete FJOBS[id]; break; } } if (performance.now() - t0 >= ms) break; }
}
function warmFloors(ids) { ids.forEach(floorStart); }
warmFloors(TIERS[0].pool);

const NT = 256, NTILE = new Float32Array(NT * NT);
for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) NTILE[y * NT + x] = fbm(x / NT * 8, y / NT * 8, 901, 4, 8, 8);
function tn(x, y) {                                      // fast bilinear lookup into the shared noise tile
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) * NT, y1 = ((yi + 1) & 255) * NT;
  const a = NTILE[y0 + x0], b = NTILE[y0 + x1], c = NTILE[y1 + x0], d = NTILE[y1 + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const tn2 = (xl, yl, s) => tn(xl * 32 + ((s | 0) * 7919 % 251) * 3.7, yl * 32 + ((s | 0) * 104729 % 247) * 2.9);
// ================= OBJECTS: each block is one lit, textured sprite, painted once =================
const PAD = 14, previewSprites = {};
function matPass(g, w, h, o) {                           // heightfield + lighting, one pixel at a time, for rock / ice / wood / hay ...
  const SW = Math.ceil(w) + PAD * 2, SH = Math.ceil(h) + PAD * 2, N = SW * SH, seed = o.seed;
  const hg = new Float32Array(N), dep = new Float32Array(N), nz = new Float32Array(N);
  const cr = Math.min(o.cr ?? 8, w / 2, h / 2), hw = w / 2, hh = h / 2, bevel = o.bevel ?? 8, edge = o.edge ?? 2.5, f = o.f ?? .07;
  for (let y = 0, i = 0; y < SH; y++) for (let x = 0; x < SW; x++, i++) {
    const px = x - PAD + .5, py = y - PAD + .5;
    const qx = Math.abs(px - hw) - (hw - cr), qy = Math.abs(py - hh) - (hh - cr);
    let sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - cr;
    sd += edge * (1 - 2 * tn2(x * .12, y * .12, seed + 9)) + edge;   // wobbly outline that never leaves the rectangle
    const dd = -sd; dep[i] = dd;
    if (dd < -1) continue;
    const n = tn2(x * f, y * f, seed); nz[i] = n;
    hg[i] = Math.pow(Math.min(1, Math.max(0, dd) / bevel), .7) * (o.dome ?? 1) + (n - .5) * (o.rough ?? .6);
  }
  const img = new ImageData(SW, SH), D = img.data, K = o.k ?? 3.2;
  for (let y = 1; y < SH - 1; y++) for (let x = 1; x < SW - 1; x++) {
    const i = y * SW + x, dd = dep[i]; if (dd < -1) continue;
    const lit = ((hg[i + 1] - hg[i - 1]) + (hg[i + SW] - hg[i - SW])) * K;
    const c = o.color(lit, nz[i], hg[i], x - PAD, y - PAD, dd), q = i * 4, lum = c[0] * .3 + c[1] * .59 + c[2] * .11;
    const ao = (.76 + .24 * Math.min(1, Math.max(0, dd) / 5)) * (dd < 1.8 ? .3 + .7 * Math.max(0, dd) / 1.8 : 1), sat = o.sat ?? 1.22;   // dark outline + richer colour
    D[q] = (lum + (c[0] - lum) * sat) * ao; D[q + 1] = (lum + (c[1] - lum) * sat) * ao; D[q + 2] = (lum + (c[2] - lum) * sat) * ao; D[q + 3] = clamp(dd + .5, 0, 1) * 255;
  }
  const m = document.createElement('canvas'); m.width = SW; m.height = SH; m.getContext('2d').putImageData(img, 0, 0);
  g.save(); g.shadowColor = o.shadow || 'rgba(0,0,0,.55)'; g.shadowBlur = 7; g.shadowOffsetX = 3; g.shadowOffsetY = 5; g.drawImage(m, 0, 0); g.restore();
  g.translate(PAD, PAD);                                 // decorations that follow are drawn in the rect's own coordinates
}
const rrect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

function grove(w, h, rn, P) {                            // a cluster of trees seen from above: lobes, leaf stipple, drop shadows
  ctx.save(); ctx.translate(PAD, PAD);
  const nx = Math.max(1, Math.round(w / 38)), ny = Math.max(1, Math.round(h / 38)), cw = w / nx, ch = h / ny, trees = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) trees.push({ x: (i + .5) * cw + (rn() - .5) * cw * .1, y: (j + .5) * ch + (rn() - .5) * ch * .1, R: Math.max(cw, ch) / 2 * (1 + rn() * .1) });
  for (const t of trees) { ctx.fillStyle = 'rgba(0,0,0,.4)'; circ(t.x + 5, t.y + 7, t.R); ctx.fill(); }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) {
    if (P.fronds) {                                      // palm-like fronds radiating out
      const n = 9 + (rn() * 3 | 0), rot = rn() * TAU;
      for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
        const a = rot + k / n * TAU, L = t.R * (.95 + rn() * .1), wd = t.R * (pass ? .26 : .31);
        ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(a);
        if (pass === 0) ctx.fillStyle = 'rgba(0,24,12,.9)'; else { const lg = ctx.createLinearGradient(0, 0, L, 0); lg.addColorStop(0, P.c2); lg.addColorStop(.55, P.c1); lg.addColorStop(1, P.c0); ctx.fillStyle = lg; }
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * .45, -wd * 1.3, L, 0); ctx.quadraticCurveTo(L * .45, wd * 1.3, 0, 0); ctx.fill();
        if (pass) { ctx.strokeStyle = 'rgba(0,40,20,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * .94, 0); ctx.stroke(); }
        ctx.restore();
      }
      ctx.fillStyle = P.c2; circ(t.x, t.y, t.R * .16); ctx.fill();
      if (P.fruit) for (let k = 0; k < 4; k++) { const a = rn() * TAU, d = t.R * (.3 + rn() * .4), fx = t.x + Math.cos(a) * d, fy = t.y + Math.sin(a) * d; ctx.fillStyle = P.fruit; circ(fx, fy, 3.6); ctx.fill(); ctx.fillStyle = '#fff3b0'; circ(fx, fy, 1.4); ctx.fill(); }
      continue;
    }
    const lobes = 7 + (rn() * 3 | 0);
    ctx.fillStyle = 'rgba(0,22,8,.85)'; for (let k = 0; k < lobes; k++) { const a = k / lobes * TAU, d = t.R * .44; circ(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.R * .6 + 1.8); ctx.fill(); }   // dark outline under the foliage
    for (let k = 0; k <= lobes; k++) {
      const a = k / lobes * TAU + rn() * .4, d = k === lobes ? 0 : t.R * .44, lx = t.x + Math.cos(a) * d, ly = t.y + Math.sin(a) * d, lr = t.R * (k === lobes ? .62 : .54 + rn() * .1);
      const g = ctx.createRadialGradient(lx - lr * .35, ly - lr * .4, lr * .08, lx, ly, lr);
      g.addColorStop(0, P.c0); g.addColorStop(.55, P.c1); g.addColorStop(1, P.c2); ctx.fillStyle = g; circ(lx, ly, lr); ctx.fill();
    }
    if (P.fronds) continue;
    for (let k = 0; k < 55; k++) { const a = rn() * TAU, d = Math.sqrt(rn()) * t.R * .92; ctx.fillStyle = P.dots[k % 2]; circ(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, .8 + rn() * 1.5); ctx.fill(); }
    if (P.fruit) for (let k = 0; k < 7; k++) { const a = rn() * TAU, d = t.R * (.15 + rn() * .65), fx = t.x + Math.cos(a) * d, fy = t.y + Math.sin(a) * d;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; circ(fx + 1, fy + 1.5, 3.4); ctx.fill(); ctx.fillStyle = P.fruit; circ(fx, fy, 3.3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; circ(fx - 1, fy - 1.1, 1.05); ctx.fill(); }
  }
  ctx.restore();
}

function rockObj(P) {                                    // generic stone-like block
  return (g, w, h, rn, seed) => {
    if (P.halo) { g.fillStyle = P.halo; g.beginPath(); g.roundRect(PAD - 9, PAD - 9, w + 18, h + 18, 16); g.filter = 'blur(5px)'; g.fill(); g.filter = 'none'; }
    const pl = pal(P.pal);
    matPass(g, w, h, { seed, cr: P.cr ?? 12, bevel: P.bevel ?? 9, edge: P.edge ?? 3, f: P.f ?? .07, rough: P.rough ?? .7, dome: P.dome ?? 1, shadow: P.shadow,
      color: (lit, n, hgt, x, y, d) => {
        let t = .42 + lit * 1.05 + (n - .5) * .75;
        if (P.strata) t += Math.sin(y * P.strata + n * 6) * .07;
        if (P.cracks) { const r = Math.abs(tn2(x * .05 + 40, y * .05, seed + 3) * 2 - 1); if (r < .035) t -= .3; }
        let c = pl(t);
        if (P.snow) { const s = ss(.55, .74, hgt * .5 + n * .9 - .15 + lit * .25); if (s > 0) c = mixc(c, pal([[150, 170, 200], [236, 244, 255], [255, 255, 255]])(.55 + lit * .7), s * .95); }
        if (P.moss) { const m = ss(.58, .7, tn2(x * .06, y * .06, seed + 11)); if (m > 0) c = mixc(c, pal([[24, 60, 26], [70, 130, 44], [140, 190, 76]])(.45 + lit * .8), m * .85); }
        if (P.vein) { const r = Math.abs(tn2(x * .035, y * .035, seed + 5) * 2 - 1), glow = 1 - ss(.03, .24, r), core = 1 - ss(.0, .06, r);
          if (glow > 0) c = [c[0] + 70 * glow, c[1] + 18 * glow, c[2]]; if (core > 0) c = mixc(c, pal([[150, 24, 6], [255, 120, 24], [255, 226, 130]])(core), Math.min(1, core * 1.4)); }
        return c;
      } });
    if (P.deco) P.deco(g, w, h, rn, seed);
  };
}
const pit = (x, y, r, a = .4) => { const g = ctx.createRadialGradient(x + r * .25, y + r * .25, r * .1, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; circ(x, y, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = Math.max(1, r * .1); ctx.beginPath(); ctx.arc(x, y, r * .92, 3.4, 5.9); ctx.stroke(); };
function crystals(w, h, rn, n, cols) {
  ctx.save(); ctx.shadowColor = '#b79bff'; ctx.shadowBlur = 14;
  for (let i = 0; i < n; i++) { const px = 8 + rn() * (w - 16), py = 8 + rn() * (h - 16), len = 10 + rn() * 12, ang = rn() * TAU, c = cols[i % cols.length];
    const gg = ctx.createLinearGradient(px, py, px + Math.cos(ang) * len, py + Math.sin(ang) * len); gg.addColorStop(0, 'rgba(255,255,255,.95)'); gg.addColorStop(.5, c); gg.addColorStop(1, c);
    ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); ctx.lineTo(px + Math.cos(ang + 2.6) * len * .32, py + Math.sin(ang + 2.6) * len * .32); ctx.lineTo(px + Math.cos(ang - 2.6) * len * .32, py + Math.sin(ang - 2.6) * len * .32); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

const OBJ = {
  forest(g, w, h, rn) { grove(w, h, rn, { c0: '#8fd36f', c1: '#2f8040', c2: '#0f3a1e', dots: ['rgba(200,255,150,.55)', 'rgba(0,40,10,.5)'] }); },
  orchard(g, w, h, rn) { grove(w, h, rn, { c0: '#9bdc7a', c1: '#3d9142', c2: '#14522a', dots: ['rgba(220,255,170,.5)', 'rgba(0,50,12,.5)'], fruit: '#d8312b' }); },
  meadow(g, w, h, rn, seed) {                            // round hay bales with straw texture and twine
    const hay = pal([[110, 76, 24], [190, 146, 58], [232, 196, 96], [252, 232, 150]]);
    matPass(g, w, h, { seed, cr: 14, bevel: 12, edge: 1.6, f: .05, rough: .3, shadow: 'rgba(40,30,0,.5)',
      color: (lit, n, hgt, x, y) => hay(.5 + lit * .85 + (tn2(x * .03, y * .55, seed + 5) - .5) * .9) });
    const bw = w / Math.max(1, Math.round(w / 46));
    ctx.strokeStyle = 'rgba(70,46,12,.8)'; ctx.lineWidth = 2.2; for (let x = bw / 2 - 9; x < w; x += bw) { ctx.beginPath(); ctx.moveTo(x, 3); ctx.lineTo(x, h - 3); ctx.moveTo(x + 18, 3); ctx.lineTo(x + 18, h - 3); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,240,170,.35)'; ctx.lineWidth = 1; for (let i = 0; i < w * h / 90; i++) { const sx = 4 + rn() * (w - 8), sy = 4 + rn() * (h - 8); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 6 + rn() * 6, sy + (rn() - .5) * 3); ctx.stroke(); }
  },
  beach: rockObj({ pal: [[96, 70, 44], [168, 128, 82], [226, 190, 132], [250, 226, 176]], strata: .5, cracks: true, shadow: 'rgba(60,40,10,.5)' }),
  mountains: rockObj({ pal: [[26, 32, 44], [76, 84, 100], [138, 146, 160], [196, 204, 214]], snow: true, cracks: true, cr: 10, edge: 3.5, rough: .95 }),
  desert(g, w, h, rn, seed) {
    if (w <= 90 && h <= 90 && rn() < .55) {              // a cactus from above: ribbed, spiny, with a flower
      const cx = PAD + w / 2, cy = PAD + h / 2, R = Math.min(w, h) / 2;
      g.save(); g.fillStyle = 'rgba(70,40,10,.4)'; g.beginPath(); g.ellipse(cx + 4, cy + 6, R, R * .9, 0, 0, TAU); g.filter = 'blur(2px)'; g.fill(); g.restore();
      const gg = g.createRadialGradient(cx - R * .35, cy - R * .35, R * .1, cx, cy, R); gg.addColorStop(0, '#7fd08a'); gg.addColorStop(.6, '#3d8a4a'); gg.addColorStop(1, '#1d5030');
      g.fillStyle = gg; g.beginPath(); g.arc(cx, cy, R * .96, 0, TAU); g.fill();
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.strokeStyle = i % 2 ? 'rgba(10,50,25,.55)' : 'rgba(150,230,150,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * .96, cy + Math.sin(a) * R * .96); g.stroke();
        g.fillStyle = '#f6efc5'; for (let r = .35; r < .95; r += .22) { g.beginPath(); g.arc(cx + Math.cos(a + .13) * R * r, cy + Math.sin(a + .13) * R * r, 1, 0, TAU); g.fill(); } }
      g.fillStyle = '#ff7aa8'; g.beginPath(); g.arc(cx, cy, R * .2, 0, TAU); g.fill(); g.fillStyle = '#ffd6e4'; g.beginPath(); g.arc(cx - 1, cy - 1, R * .08, 0, TAU); g.fill();
      return;
    }
    rockObj({ pal: [[96, 40, 24], [170, 84, 44], [226, 138, 78], [250, 190, 120]], strata: .55, cracks: true, shadow: 'rgba(80,30,5,.5)', rough: .8 })(g, w, h, rn, seed);
  },
  swamp(g, w, h, rn, seed) {                             // a mossy log in dark water
    g.fillStyle = 'rgba(6,28,26,.6)'; g.beginPath(); g.roundRect(PAD - 8, PAD - 6, w + 16, h + 14, 18); g.filter = 'blur(5px)'; g.fill(); g.filter = 'none';
    const bark = pal([[18, 12, 8], [58, 40, 24], [110, 80, 50], [150, 118, 76]]), moss = pal([[22, 44, 20], [64, 112, 36], [136, 172, 66]]), along = w >= h;
    matPass(g, w, h, { seed, cr: Math.min(18, h / 2), bevel: 10, edge: 2, f: .06, rough: .5, shadow: 'rgba(0,10,8,.6)',
      color: (lit, n, hgt, x, y) => {
        const gn = along ? tn2(x * .03, y * .5, seed + 4) : tn2(x * .5, y * .03, seed + 4);
        let c = bark(.4 + lit * .8 + (gn - .5) * .9);
        const m = ss(.5, .62, tn2(x * .07, y * .07, seed + 2)); if (m > 0) c = mixc(c, moss(.45 + lit * .7 + (gn - .5) * .5), m * .95);
        return c; } });
  },
  city(g, w, h, rn, seed) {                              // rooftops with kit on them
    const T = [[92, 100, 112], [116, 106, 98], [78, 94, 108], [104, 98, 116]][seed % 4];
    matPass(g, w, h, { seed, cr: 2, bevel: 3, edge: .4, f: .3, rough: .2, dome: .6, shadow: 'rgba(0,0,0,.6)',
      color: (lit, n, hgt, x, y, d) => { const k = .72 + lit * .5 + (n - .5) * .45 + (d < 5 ? .22 : 0); return [T[0] * k, T[1] * k, T[2] * k]; } });
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(5.5, 5.5, w - 11, h - 11);
    const n = Math.max(1, Math.floor(w * h / 2800)); const used = [];
    for (let i = 0; i < n; i++) {
      const kind = Math.floor(rn() * 4), sz = 15 + rn() * 9, x = 10 + rn() * Math.max(1, w - 20 - sz), y = 10 + rn() * Math.max(1, h - 20 - sz);
      if (used.some(u => Math.abs(u[0] - x) < 28 && Math.abs(u[1] - y) < 28)) continue; used.push([x, y]);
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x + 3, y + 4, sz, sz);
      if (kind === 0) { ctx.fillStyle = '#9ba3b0'; ctx.fillRect(x, y, sz, sz); ctx.fillStyle = '#c7ccd6'; ctx.fillRect(x, y, sz, 3); ctx.strokeStyle = '#464c5a'; ctx.lineWidth = 1.5; circ(x + sz / 2, y + sz / 2 + 1, sz * .32); ctx.stroke(); for (let a = 0; a < 3; a++) { const an = a * 2.09; ctx.beginPath(); ctx.moveTo(x + sz / 2, y + sz / 2 + 1); ctx.lineTo(x + sz / 2 + Math.cos(an) * sz * .3, y + sz / 2 + 1 + Math.sin(an) * sz * .3); ctx.stroke(); } }
      else if (kind === 1) { ctx.fillStyle = '#4d6a80'; ctx.fillRect(x, y, sz, sz); const sg = ctx.createLinearGradient(x, y, x + sz, y + sz); sg.addColorStop(0, 'rgba(210,240,255,.75)'); sg.addColorStop(.5, 'rgba(210,240,255,.1)'); sg.addColorStop(1, 'rgba(210,240,255,.4)'); ctx.fillStyle = sg; ctx.fillRect(x, y, sz, sz); ctx.strokeStyle = '#2a323c'; ctx.lineWidth = 2; ctx.strokeRect(x, y, sz, sz); }
      else if (kind === 2) { ctx.fillStyle = '#5a4636'; circ(x + sz / 2, y + sz / 2, sz / 2); ctx.fill(); ctx.fillStyle = '#8a6a4c'; circ(x + sz / 2 - 1.5, y + sz / 2 - 1.5, sz / 2 - 3); ctx.fill(); ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 1; for (let r = 3; r < sz / 2 - 2; r += 3) { circ(x + sz / 2 - 1.5, y + sz / 2 - 1.5, r); ctx.stroke(); } }
      else { ctx.fillStyle = '#c3c9d4'; circ(x + sz / 2, y + sz / 2, sz / 2); ctx.fill(); ctx.fillStyle = '#7c8594'; circ(x + sz / 2, y + sz / 2, sz / 4); ctx.fill(); ctx.strokeStyle = '#4a5160'; ctx.lineWidth = 1.2; circ(x + sz / 2, y + sz / 2, sz / 2); ctx.stroke(); }
    }
  },
  ocean: rockObj({ pal: [[96, 164, 196], [170, 218, 240], [230, 248, 255], [255, 255, 255]], halo: 'rgba(150,235,255,.38)', cr: 14, edge: 4.5, bevel: 12, rough: .8, shadow: 'rgba(0,50,90,.5)', cracks: true }),
  arctic(g, w, h, rn, seed) {
    const ice = pal([[70, 140, 196], [140, 198, 232], [214, 240, 252], [255, 255, 255]]);
    matPass(g, w, h, { seed, cr: 6, bevel: 10, edge: 1.2, f: .05, rough: .25, shadow: 'rgba(10,50,100,.5)',
      color: (lit, n, hgt, x, y, d) => {
        let c = ice(.46 + lit * .9 + (n - .5) * .35 + (d < 3.5 ? .22 : 0));
        const r = Math.abs(tn2(x * .045 + 7, y * .045, seed + 3) * 2 - 1); if (r < .05) c = mixc(c, [240, 252, 255], (1 - r / .05) * .8);
        const r2 = Math.abs(tn2(x * .03, y * .03 + 90, seed + 8) * 2 - 1); if (r2 < .035) c = mixc(c, [40, 100, 170], (1 - r2 / .035) * .45);
        return c; } });
    ctx.fillStyle = '#fff'; for (let i = 0; i < Math.max(2, w * h / 600); i++) { const x = 4 + rn() * (w - 8), y = 4 + rn() * (h - 8), s = 1.5 + rn() * 2.5; ctx.fillRect(x - s, y - .5, s * 2, 1); ctx.fillRect(x - .5, y - s, 1, s * 2); }
  },
  storm(g, w, h, rn, seed) {                             // floating wreckage with a foam ring
    g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.roundRect(PAD - 6, PAD - 6, w + 12, h + 12, 12); g.filter = 'blur(4px)'; g.fill(); g.filter = 'none';
    const wood = pal([[28, 18, 10], [72, 48, 26], [126, 90, 52], [176, 136, 84]]), pl = Math.max(2, Math.round(h / 13)), ph = h / pl;
    matPass(g, w, h, { seed, cr: 3, bevel: 2.5, edge: 1, f: .04, rough: .25, dome: .6, shadow: 'rgba(0,10,25,.65)',
      color: (lit, n, hgt, x, y) => { const row = Math.min(pl - 1, Math.floor(y / ph)), tone = (hash2(row, 3, seed) - .5) * .3, gn = tn2(x * .025 + row * 9, y * .7, seed + 4);
        const edge = Math.abs((y % ph) - ph / 2) > ph / 2 - 1.5 ? -.28 : 0; return wood(.46 + lit * .5 + (gn - .5) * .8 + tone + edge); } });
    ctx.fillStyle = 'rgba(0,0,0,.55)'; for (let r = 1; r < pl; r++) ctx.fillRect(1, r * ph - .7, w - 2, 1.4);
    ctx.fillStyle = 'rgba(30,20,10,.9)'; for (let r = 0; r < pl; r++) { circ(5, r * ph + ph / 2, 1.3); ctx.fill(); circ(w - 5, r * ph + ph / 2, 1.3); ctx.fill(); }
  },
  cave: rockObj({ pal: [[10, 8, 16], [34, 28, 50], [76, 64, 104], [130, 116, 160]], cracks: true, rough: .95, edge: 3.5, deco: (g, w, h, rn) => { if (rn() < .6) crystals(w, h, rn, Math.max(2, Math.round(w * h / 900)), ['#8ff3ff', '#c9a0ff', '#ff9ee6']); } }),
  moon: rockObj({ pal: [[38, 38, 48], [96, 96, 108], [164, 164, 174], [226, 226, 234]], cracks: false, rough: .8, deco: (g, w, h, rn) => { const n = Math.max(1, Math.round(w * h / 1400)); for (let i = 0; i < n; i++) pit(8 + rn() * (w - 16), 8 + rn() * (h - 16), 4 + rn() * Math.min(10, h / 3), .5); } }),
  space: rockObj({ pal: [[22, 18, 18], [74, 62, 54], [138, 120, 102], [214, 192, 164]], cr: 10, edge: 4.5, rough: 1.1, f: .1, deco: (g, w, h, rn) => { const n = Math.max(2, Math.round(w * h / 600)); for (let i = 0; i < n; i++) pit(5 + rn() * (w - 10), 5 + rn() * (h - 10), 2 + rn() * 5, .6);
      ctx.fillStyle = 'rgba(210,225,255,.8)'; for (let i = 0; i < 10; i++) { circ(4 + rn() * (w - 8), 4 + rn() * (h - 8), .8); ctx.fill(); } } }),
  jungle(g, w, h, rn) { grove(w, h, rn, { c0: '#8dffa8', c1: '#16a050', c2: '#04361f', fronds: true, fruit: '#ff5a2a', dots: [] }); },
  ruins: rockObj({ pal: [[66, 52, 34], [150, 124, 84], [214, 186, 134], [252, 230, 178]], moss: true, cracks: true, cr: 5, edge: 2, rough: .6,
    deco: (g, w, h, rn) => { ctx.save(); ctx.shadowColor = '#5ff2d6'; ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(120,255,230,.85)'; ctx.lineWidth = 1.6;
      const n = Math.max(1, Math.round(w * h / 2600)); for (let i = 0; i < n; i++) { const cx = 14 + rn() * Math.max(1, w - 28), cy = 14 + rn() * Math.max(1, h - 28), r = Math.min(10, w / 3, h / 3);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke(); } ctx.restore(); } }),
  factory(g, w, h, rn, seed) {                           // steel crates and machinery with hazard-taped edges
    const st = pal([[20, 26, 36], [78, 92, 112], [150, 164, 184], [226, 234, 246]]);
    matPass(g, w, h, { seed, cr: 3, bevel: 4, edge: .8, f: .2, rough: .2, dome: .5, shadow: 'rgba(0,0,0,.65)',
      color: (lit, n, hgt, x, y) => st(.46 + lit * .8 + (n - .5) * .3 + (tn2(x * .02, y * .5, seed + 3) - .5) * .25) });
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(5, 5, w - 10, h - 10); ctx.clip('evenodd');
    ctx.fillStyle = '#16161a'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f2c230';
    for (let x = -h; x < w + h; x += 18) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 9, h); ctx.lineTo(x + 9 + h, 0); ctx.lineTo(x + h, 0); ctx.closePath(); ctx.fill(); } ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.strokeRect(5.5, 5.5, w - 11, h - 11);
    ctx.fillStyle = '#b8c4d4'; for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) { circ(x, y, 1.6); ctx.fill(); }
    if (w > 60 && h > 40) { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.4; for (let x = 16; x < w - 12; x += 7) { ctx.beginPath(); ctx.moveTo(x, h / 2 - 7); ctx.lineTo(x, h / 2 + 7); ctx.stroke(); } }
  },
  abyss: rockObj({ pal: [[4, 10, 24], [18, 44, 88], [40, 100, 156], [96, 176, 214]], cracks: true, rough: .95, edge: 3.5,
    deco: (g, w, h, rn) => { crystals(w, h, rn, Math.max(2, Math.round(w * h / 500)), ['#35f0ff', '#ff4fd8', '#7affc8']); } }),
  grid(g, w, h, rn, seed) {                              // glossy black cubes with neon edges
    const col = seed % 2 ? '#ff2fb3' : '#ff8a1a', bl = pal([[4, 4, 14], [16, 14, 40], [46, 40, 96]]);
    matPass(g, w, h, { seed, cr: 4, bevel: 6, edge: .6, f: .1, rough: .12, dome: .55, sat: 1, shadow: col + '88',
      color: (lit, n, hgt, x, y) => bl(.34 + lit * .9 + (n - .5) * .15) });
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.shadowBlur = 5; ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.strokeRect(2, 2, w - 4, h - 4); ctx.restore();
    ctx.strokeStyle = col + '66'; ctx.lineWidth = 1; for (let x = 20; x < w - 6; x += 20) { ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, h - 4); ctx.stroke(); } for (let y = 20; y < h - 6; y += 20) { ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(w - 4, y); ctx.stroke(); }
  },
  ashlands: rockObj({ pal: [[6, 4, 4], [30, 24, 22], [70, 60, 54], [118, 104, 94]], vein: true, cracks: true, cr: 6, edge: 3.5, rough: 1, shadow: 'rgba(255,90,10,.35)' }),
};

const SEP = { cave: { tint: '#e0d4ff', ta: .15, rim: '#eadfff', ra: .5 }, ashlands: { tint: '#000', ta: .24, rim: '#ffd2a0', ra: .38 }, jungle: { tint: '#000', ta: 0, glow: '#fff2b0', ga: .8 }, swamp: { tint: '#ffb070', ta: .16, rim: '#f2e6a8', ra: .42 } };
function makeSprite(id, w, h, seed) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w) + PAD * 2; c.height = Math.ceil(h) + PAD * 2;
  const g = c.getContext('2d'), saved = ctx; ctx = g;
  try { (OBJ[id] || OBJ.forest)(g, w, h, mk(seed), seed); } finally { ctx = saved; }
  const p = SEP[id];                                       // a few biomes need a gentle nudge so blocks do not melt into the floor
  if (p) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = p.tint; g.globalAlpha = p.ta; g.fillRect(PAD, PAD, w, h); g.restore(); }
  if (p && p.glow) {                                       // a pale halo round the silhouette, for blocks the same hue as their floor (jungle)
    const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g2 = o.getContext('2d');
    g2.shadowColor = p.glow; g2.shadowBlur = 7; g2.globalAlpha = p.ga; for (let i = 0; i < 3; i++) g2.drawImage(c, 0, 0);
    g2.shadowBlur = 0; g2.globalAlpha = 1; g2.drawImage(c, 0, 0); return o;
  }
  return c;
}
function spriteFor(o, ri) { if (!o.sp) o.sp = []; return o.sp[ri] || (o.sp[ri] = makeSprite(o.art, o.rects[ri].w, o.rects[ri].h, o.seed + ri * 977)); }

function drawObstacle(o, t, part) {                       // part 1 = the art, 2 = the danger markings, none = both
  ctx.save();
  if (o.spent) ctx.globalAlpha = 0.3;
  if (o.off) ctx.globalAlpha = o.warn ? .2 + .5 * (Math.sin(t * 36) > 0 ? 1 : 0) : .15;   // a blinker that is off is only a ghost; it flickers just before it returns
  if (o.beh && o.beh.kind === 'spin' && part !== 1) {                                      // the path a spinner sweeps
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(o.x + o.beh.R, o.y + o.beh.R, o.beh.R + 4, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  if (o.beh && o.beh.kind === 'gate' && part !== 1 && o.beh.gap) {                         // chevrons point into the gap while it is open wide
    ctx.fillStyle = 'rgba(255,255,255,.6)'; const gx = o.beh.gc, gy = o.y + 23;
    for (const d of [-1, 1]) { const bx = gx + d * (o.beh.gap / 2 + 14); ctx.beginPath(); ctx.moveTo(bx - d * 6, gy - 6); ctx.lineTo(bx + d * 2, gy); ctx.lineTo(bx - d * 6, gy + 6); ctx.closePath(); ctx.fill(); }
  }
  o.rects.forEach((r, ri) => {
    const x = o.x + r.x, y = o.y + r.y;
    if (y > H + 20 || y + r.h < -20) return;
    if (part !== 2) ctx.drawImage(spriteFor(o, ri), Math.round(x) - PAD, Math.round(y) - PAD);
    if (part === 1) return;
    if (o.off) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.strokeRect(x + .8, y + .8, r.w - 1.6, r.h - 1.6); ctx.setLineDash([]); return; }
    // danger tiers sit on top of the art so you can always read how much a block hurts
    if (o.tier === 'normal') {
      ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineWidth = 4; ctx.strokeRect(x + 1, y + 1, r.w - 2, r.h - 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.strokeRect(x + 1, y + 1, r.w - 2, r.h - 2);
    } else if (o.tier === 'small') {
      ctx.fillStyle = 'rgba(255,200,60,.14)'; ctx.fillRect(x, y, r.w, r.h);
      ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 3]); ctx.strokeRect(x + .8, y + .8, r.w - 1.6, r.h - 1.6); ctx.setLineDash([]);
    } else if (o.tier === 'heavy') {
      ctx.fillStyle = 'rgba(230,20,40,.30)'; ctx.fillRect(x, y, r.w, r.h);
      if (!o.spent) { ctx.shadowColor = '#ff2a3d'; ctx.shadowBlur = 14 + 6 * Math.sin(t * 5); }
      ctx.strokeStyle = '#ff5a66'; ctx.lineWidth = 2.5; ctx.strokeRect(x + 1, y + 1, r.w - 2, r.h - 2); ctx.shadowBlur = 0;
    } else if (o.tier === 'deadly') {
      ctx.fillStyle = 'rgba(6,0,6,.74)'; ctx.fillRect(x, y, r.w, r.h);
      if (!o.spent) { ctx.shadowColor = '#ff0020'; ctx.shadowBlur = 20 + 12 * Math.sin(t * 8); }
      ctx.strokeStyle = '#ff1e32'; ctx.lineWidth = 3; ctx.strokeRect(x + 1, y + 1, r.w - 2, r.h - 2);
      ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + r.w - 6, y + r.h - 6); ctx.moveTo(x + r.w - 6, y + 6); ctx.lineTo(x + 6, y + r.h - 6); ctx.stroke(); ctx.shadowBlur = 0;
    }
  });
  if (o.vx && part !== 1) {                              // sliding blocks wear arrows so you can read their motion
    const lo = Math.min(...o.rects.map(r => r.x)), hi = Math.max(...o.rects.map(r => r.x + r.w)), my = o.y + o.h / 2, d = Math.sign(o.vx);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    for (const bx of [o.x + lo + (hi - lo) * .3, o.x + lo + (hi - lo) * .7]) { ctx.beginPath(); ctx.moveTo(bx + d * 7, my); ctx.lineTo(bx - d * 4, my - 7); ctx.lineTo(bx - d * 4, my + 7); ctx.closePath(); ctx.fill(); }
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// ================= atmosphere: edge props, grading, darkness, bloom =================
const GRADE = { forest: '#ffd86a', orchard: '#ffe08a', meadow: '#ffe9a0', beach: '#ffd49a', mountains: '#8fb4ff', desert: '#ff9a4a', swamp: '#7dffa0', city: '#9fb0ff', jungle: '#5aff9a', ocean: '#4ab8ff',
  arctic: '#9ad6ff', ruins: '#ffcf7a', storm: '#6a8aff', cave: '#a070ff', factory: '#ff9a4a', abyss: '#2a6aff', moon: '#aab8ff', space: '#b070ff', grid: '#ff40d0', ashlands: '#ff7a3a' };
const EDGE = {};
function edgeSprites(id) {                               // big dark props that hang in over the edges of the course; they cannot hurt you
  if (EDGE[id]) return EDGE[id];
  return EDGE[id] = [0, 1, 2].map(k => {
    const sp = makeSprite(id, 70 + k * 16, 80 + k * 12, hashStr(id) % 99991 + k * 131), c = document.createElement('canvas'); c.width = sp.width; c.height = sp.height;
    const g = c.getContext('2d'); g.drawImage(sp, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(2,8,16,.55)'; g.fillRect(0, 0, c.width, c.height); return c;
  });
}
function drawEdgeProps(s) {
  const B = s.biome; if (B.id === 'space' || B.id === 'grid' || B.id === 'beach' && false) return;
  const sprites = edgeSprites(B.id), STEP = 190, i0 = Math.floor((s.dist - H - 120) / STEP), i1 = Math.floor((s.dist + 120) / STEP), seed = hashStr(B.id);
  ctx.save(); ctx.globalAlpha = .95;
  for (let i = i0; i <= i1; i++) {
    const rn = mk(i * 4421 + seed); if (rn() < .35) continue;
    const sp = sprites[(rn() * 3) | 0], left = rn() < .5, y = s.dist - i * STEP + (rn() - .5) * 60, vis = 20 + rn() * 12;
    ctx.drawImage(sp, left ? vis - sp.width + PAD : W - vis - PAD, y - sp.height / 2);
  }
  ctx.restore();
}
function drawDark(s) {                                   // a pool of light around the ship; the rest of the course fades into the dark
  const d = s.biome.dark, g = ctx.createRadialGradient(s.px, s.py - 120, 110, s.px, s.py - 120, 600);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,4,14,${d})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
const FILTER_OK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
const bloomCv = document.createElement('canvas'); bloomCv.width = 120; bloomCv.height = 200; const bloomCtx = bloomCv.getContext('2d');
function drawBloom(strength) {                           // the bright parts of the picture bleed light into their surroundings
  if (!FILTER_OK) return;
  bloomCtx.globalCompositeOperation = 'copy'; bloomCtx.filter = 'brightness(.62) contrast(2.8) saturate(1.5)'; bloomCtx.drawImage(cv, 0, 0, 120, 200); bloomCtx.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = strength; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bloomCv, 0, 0, W, H); ctx.restore();
}
// ================= PICKUPS: faceted gems that glow and hover, so they never read as terrain =================
const GEM = {};
function gemSprite(kind) {
  if (GEM[kind]) return GEM[kind];
  const S = 96, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const gold = kind === 'gold', cx = S / 2, cy = S / 2 + 2, R = S * .42;
  const C = gold ? { tbl: ['#fffbe0', '#ffe27a'], lt: '#ffd23a', rt: '#e0a010', pl: '#f0b820', pc: '#ffd860', pr: '#b87408', line: '#7a4a00' }
                 : { tbl: ['#f2ffff', '#a8f2ff'], lt: '#7fe4ff', rt: '#3fb4ec', pl: '#2f9ede', pc: '#66d2fa', pr: '#1a68b4', line: '#0a3b78' };
  const P = (x, y) => [cx + x * R, cy + y * R * .95];
  const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); };
  const tl = P(-.52, -.58), tr = P(.52, -.58), gl = P(-1, -.12), gr2 = P(1, -.12), g1 = P(-.34, -.12), g2 = P(.34, -.12), bt = P(0, 1);
  const tg = g.createLinearGradient(tl[0], tl[1], g1[0], g1[1]); tg.addColorStop(0, C.tbl[0]); tg.addColorStop(1, C.tbl[1]);
  poly([tl, tr, g2, g1], tg); poly([gl, tl, g1], C.lt); poly([tr, gr2, g2], C.rt);
  poly([gl, g1, bt], C.pl); poly([g1, g2, bt], C.pc); poly([g2, gr2, bt], C.pr);
  g.strokeStyle = C.line; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); [tl, tr, gr2, bt, gl].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(gl[0], gl[1]); g.lineTo(gr2[0], gr2[1]); g.moveTo(tl[0], tl[1]); g.lineTo(g1[0], g1[1]); g.moveTo(tr[0], tr[1]); g.lineTo(g2[0], g2[1]); g.moveTo(g1[0], g1[1]); g.lineTo(bt[0], bt[1]); g.moveTo(g2[0], g2[1]); g.lineTo(bt[0], bt[1]); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(cx - R * .3, cy - R * .42, R * .2, R * .08, -.35, 0, TAU); g.fill();
  return GEM[kind] = c;
}
function drawGem(c, t) {
  const gold = c.kind === 'gold', r = c.r * 1.55 * (1 + .05 * Math.sin(t * 5 + c.ph)), bob = Math.sin(t * 3 + c.ph) * 1.6, sp = gemSprite(c.kind);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(c.x + 4, c.y + r + 7, r * .75, r * .25, 0, 0, TAU); ctx.fill();   // soft shadow far below: it floats
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createRadialGradient(c.x, c.y + bob, 0, c.x, c.y + bob, r * 2.5); gl.addColorStop(0, gold ? 'rgba(255,196,60,.55)' : 'rgba(80,220,255,.5)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gl; ctx.fillRect(c.x - r * 2.5, c.y + bob - r * 2.5, r * 5, r * 5); ctx.restore();
  ctx.drawImage(sp, c.x - r, c.y + bob - r, r * 2, r * 2);
  const ph = (t * 1.6 + c.ph * .37) % 1;                  // a twinkle that sweeps across each gem in turn
  if (ph < .35) { const a = Math.sin(ph / .35 * Math.PI), sx = c.x - r * .3, sy = c.y + bob - r * .45, L = r * (.5 + .7 * a);
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(sx - L, sy); ctx.lineTo(sx, sy - L * .14); ctx.lineTo(sx + L, sy); ctx.lineTo(sx, sy + L * .14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx, sy - L); ctx.lineTo(sx + L * .14, sy); ctx.lineTo(sx, sy + L); ctx.lineTo(sx - L * .14, sy); ctx.closePath(); ctx.fill(); ctx.restore(); }
}
function drawPlus(x, y, a, kind, t, ph) {                 // heal plus: a bevelled glass cross; silver: polished metal
  const w = a * (kind === 'silver' ? .4 : .42), silver = kind === 'silver';
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(3, a + 6, a * .8, a * .22, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, a * 2.4); hg.addColorStop(0, silver ? 'rgba(190,220,255,.55)' : 'rgba(60,255,120,.5)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg; ctx.fillRect(-a * 2.4, -a * 2.4, a * 4.8, a * 4.8); ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = silver ? '#cfe3ff' : '#2bff6a'; ctx.shadowBlur = silver ? 24 : 18;
  const pth = () => { ctx.beginPath(); ctx.roundRect(-a, -w, a * 2, w * 2, w * .45); ctx.roundRect(-w, -a, w * 2, a * 2, w * .45); };
  const sg = ctx.createLinearGradient(-a, -a, a, a);
  if (silver) { sg.addColorStop(0, '#ffffff'); sg.addColorStop(.4, '#c4d0e2'); sg.addColorStop(.58, '#ffffff'); sg.addColorStop(1, '#a6b4ca'); }
  else { sg.addColorStop(0, '#b6ffcc'); sg.addColorStop(.5, '#2fe068'); sg.addColorStop(1, '#0c8a3a'); }
  pth(); ctx.fillStyle = sg; ctx.fill('nonzero'); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4.2; pth(); ctx.stroke();
  ctx.strokeStyle = silver ? '#4a5668' : '#06602a'; ctx.lineWidth = 1.8; pth(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-a + w * .5, -w * .55); ctx.lineTo(-w * .55, -w * .55); ctx.lineTo(-w * .55, -a + w * .5); ctx.stroke();
  const sw = ((t * 1.2 + ph) % 1.6) - .3; if (sw > 0 && sw < 1) { ctx.globalAlpha = Math.sin(sw * Math.PI) * .7; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-a * .5 + sw * a, -a * .5 + sw * a, a * .13, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------- ground: continuous scenery (BASE) plus scattered details along the way (ROW) ----------
const GBASE = {
  beach(d, s) {                                          // the sea along the left, with a living shoreline and foam
    const edge = y => 56 + 26 * Math.sin((d - y) * 0.011) + 10 * Math.sin((d - y) * 0.031);
    ctx.fillStyle = 'rgba(90,70,30,.14)'; ctx.beginPath(); ctx.moveTo(0, -10); for (let y = -10; y <= H + 10; y += 12) ctx.lineTo(edge(y) + 16, y); ctx.lineTo(0, H + 10); ctx.closePath(); ctx.fill();   // wet sand
    const g = ctx.createLinearGradient(0, 0, 110, 0); g.addColorStop(0, '#0a5f8f'); g.addColorStop(1, '#3fc3d6');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -10); for (let y = -10; y <= H + 10; y += 12) ctx.lineTo(edge(y), y); ctx.lineTo(0, H + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath();
    for (let y = -10; y <= H + 10; y += 12) { const x = edge(y) + 2 + 3 * Math.sin((d - y) * .08 + s.t * 2); y === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let y = -10; y <= H + 10; y += 12) { const x = edge(y) - 22 + 5 * Math.sin((d - y) * .05 - s.t * 1.5); y === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  },
  city(d) {                                              // asphalt with lane markings, sidewalks and curbs
    ctx.fillStyle = '#5c6068'; ctx.fillRect(0, 0, 34, H); ctx.fillRect(W - 34, 0, 34, H);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(34, 0, 3, H); ctx.fillRect(W - 37, 0, 3, H);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let y = -(d % 34); y < H; y += 34) { ctx.fillRect(0, y, 34, 1); ctx.fillRect(W - 34, y, 34, 1); }   // paving joints
    ctx.fillStyle = 'rgba(255,205,60,.75)';  for (let y = (d % 80) - 80; y < H; y += 80) { ctx.fillRect(W / 2 - 2, y, 4, 44); }
    ctx.fillStyle = 'rgba(255,255,255,.5)';  for (let y = (d % 80) - 80; y < H; y += 80) { ctx.fillRect(W * .27 - 2, y, 3, 36); ctx.fillRect(W * .73 - 1, y, 3, 36); }
    const zi = Math.floor(d / 1500); const zy = d - zi * 1500;   // a zebra crossing every so often
    if (zy < H + 40) { ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 44; x < W - 44; x += 26) ctx.fillRect(x, zy - 18, 14, 36); }
  },
  space(d, s) {                                          // drifting nebula clouds and a far planet
    for (let k = 0; k < 4; k++) {
      const y = ((d * .18 + k * 330) % (H + 600)) - 300, x = (k * 197 + 80) % W;
      const g = ctx.createRadialGradient(x, y, 10, x, y, 240); const c = [[270, 60], [320, 55], [215, 60], [290, 50]][k];
      g.addColorStop(0, `hsla(${c[0]} ${c[1]}% 42% / .28)`); g.addColorStop(1, 'hsla(260 50% 30% / 0)');
      ctx.fillStyle = g; ctx.fillRect(x - 240, y - 240, 480, 480);
    }
    const pi = Math.floor(d / 9000), py = (d - pi * 9000) * .5 - 150, px = (pi % 2 ? W - 40 : 50), R = 110;
    if (py > -R && py < H + R) {
      const g = ctx.createRadialGradient(px - R * .35, py - R * .35, R * .1, px, py, R); const warm = pi % 2;
      g.addColorStop(0, warm ? '#f5c58a' : '#9ad0ff'); g.addColorStop(.6, warm ? '#b0643a' : '#3a6bb5'); g.addColorStop(1, warm ? '#4a2416' : '#14234a');
      ctx.fillStyle = g; circ(px, py, R); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 3; ell(px, py, R * 1.5, R * .28, -.35); ctx.stroke();
    }
  },
  storm(d, s) {                                          // lightning flashes now and then
    const f = Math.sin(s.t * 1.7) * Math.sin(s.t * 0.9 + 1) * Math.sin(s.t * 6.3);
    if (f > 0.82) { ctx.fillStyle = `rgba(210,225,255,${(f - .82) * 2.6})`; ctx.fillRect(0, 0, W, H); }
  },
  forest(d, s) {                                         // sunlight slanting through the canopy
    ctx.fillStyle = 'rgba(255,245,170,.05)';
    for (let k = 0; k < 4; k++) { const x = ((k * 150 + d * .1) % (W + 200)) - 100; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x - 90, H); ctx.lineTo(x - 160, H); ctx.closePath(); ctx.fill(); }
  },
  swamp(d, s) {                                          // low fog
    for (let k = 0; k < 3; k++) { const y = ((d * .3 + k * 300) % (H + 300)) - 150; const g = ctx.createLinearGradient(0, y - 90, 0, y + 90);
      g.addColorStop(0, 'rgba(180,220,190,0)'); g.addColorStop(.5, 'rgba(180,220,190,.10)'); g.addColorStop(1, 'rgba(180,220,190,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - 90, W, 180); }
  },
};

const tuft = (x, y, len, col) => { ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(x, y); ctx.lineTo(x + i * len * .5, y - len); } ctx.stroke(); };
const edgeX = rn => (rn() < .5 ? -4 + rn() * 26 : W + 4 - rn() * 26);

const GROUND = {
  forest(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      if (r < .3) { ctx.fillStyle = 'rgba(70,150,70,.2)'; ell(x, y, 16 + rn() * 26, 9 + rn() * 12); ctx.fill(); }
      else if (r < .55) frond(x, y, 9 + rn() * 7, 6, rn() * TAU, 'rgba(60,140,70,.8)');
      else if (r < .88) { for (let j = 0; j < 5; j++) { ctx.fillStyle = ['#a8642a', '#c98a3a', '#8a4b1e'][j % 3]; ctx.save(); ctx.translate(x + rn() * 16, y + rn() * 10); ctx.rotate(rn() * 6); ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); } }
      else { ctx.fillStyle = '#e9e2cf'; ctx.fillRect(x - 1, y, 2, 5); ctx.fillStyle = '#d33a2f'; ell(x, y, 5, 3.5); ctx.fill(); ctx.fillStyle = '#fff'; circ(x - 1.5, y - 1, .9); ctx.fill(); } }
    if (rn() < .55) canopy(edgeX(rn), y + rn() * 30, 34 + rn() * 22, rn, '#2f6b38', '#1a4a28', '#0b2b17');
  },
  orchard(rn, y, i) {
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(0, y - 22, W, 44); }   // mowed stripes
    for (let k = 0; k < 2; k++) { const x = rn() * W, r = rn();
      if (r < .5) tuft(x, y, 7, 'rgba(40,110,40,.8)');
      else if (r < .8) { ctx.fillStyle = '#d8312b'; circ(x, y, 3.3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; circ(x - 1, y - 1, 1); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(255,200,220,.7)'; for (let j = 0; j < 4; j++) circ(x + rn() * 10, y + rn() * 8, 1.6), ctx.fill(); } }
    if (rn() < .5) { const ex = edgeX(rn), ey = y + rn() * 30; canopy(ex, ey, 34 + rn() * 14, rn, '#6db85b', '#3c8a3e', '#1c5a2c');
      for (let j = 0; j < 6; j++) { ctx.fillStyle = '#d8312b'; circ(ex + (rn() - .5) * 40, ey + (rn() - .5) * 40, 3); ctx.fill(); } }
  },
  meadow(rn, y) {
    for (let k = 0; k < 4; k++) { const x = rn() * W, r = rn();
      if (r < .45) tuft(x, y, 6 + rn() * 4, 'rgba(70,150,50,.85)');
      else { const col = ['#fff', '#ffd54a', '#ff8ab4', '#b69cff'][Math.floor(rn() * 4)]; ctx.fillStyle = col;
        for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; circ(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2); ctx.fill(); } ctx.fillStyle = '#f5a623'; circ(x, y, 1.6); ctx.fill(); } }
    if (rn() < .4) { const x = rn() < .5 ? 10 : W - 10; ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x - 3, y, 6, 22); ctx.fillStyle = '#a46c36'; ctx.fillRect(x < W / 2 ? 0 : W - 36, y + 6, 36, 4); }   // fence post and rail
  },
  beach(rn, y) {
    for (let k = 0; k < 3; k++) { const x = 100 + rn() * (W - 100), r = rn();
      if (r < .45) { ctx.strokeStyle = 'rgba(140,100,50,.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 + rn() * 12, 3.5, 5.9); ctx.stroke(); }
      else if (r < .7) { ctx.fillStyle = 'rgba(120,100,70,.5)'; circ(x, y, 1.6 + rn() * 1.4); ctx.fill(); }
      else if (r < .88) { ctx.fillStyle = '#f7ede0'; ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x - 5, y - 3); ctx.quadraticCurveTo(x, y - 7, x + 5, y - 3); ctx.closePath(); ctx.fill(); }
      else { ctx.fillStyle = '#f07a3a'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU - 1.57, r2 = j % 2 ? 3 : 7; ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); } ctx.closePath(); ctx.fill(); } }
    if (rn() < .35) { const x = W - 8 + rn() * 10, py = y + rn() * 30; ctx.fillStyle = 'rgba(0,0,0,.25)'; circ(x + 5, py + 6, 22); ctx.fill(); frond(x, py, 40, 7, rn() * TAU, '#2f8a3a'); ctx.fillStyle = '#6b4a22'; circ(x, py, 4); ctx.fill(); }   // a palm
    if (rn() < .2) { ctx.fillStyle = '#7a5a34'; ctx.save(); ctx.translate(120 + rn() * 300, y); ctx.rotate(rn() * 3); ctx.fillRect(-26, -3, 52, 6); ctx.restore(); }   // driftwood
  },
  mountains(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      if (r < .4) { ctx.fillStyle = 'rgba(0,0,0,.2)'; polyPath(blob(x, y, 3 + rn() * 5, 5, .4, rn)); ctx.fill(); }
      else if (r < .6) { ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) ctx.lineTo(x + (rn() - .5) * 26, y + (j + 1) * 7); ctx.stroke(); }
      else if (r < .85) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(x, y, 12 + rn() * 16, 6 + rn() * 8, rn()); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(0,0,0,.3)'; circ(x + 3, y + 4, 12); ctx.fill(); ctx.fillStyle = '#17402a'; ctx.beginPath(); for (let j = 0; j < 16; j++) { const a = j / 16 * TAU, r2 = j % 2 ? 6 : 13; ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); } ctx.closePath(); ctx.fill(); } }
    if (rn() < .6) { const ex = edgeX(rn), ey = y + rn() * 30, R = 30 + rn() * 22; const pts = blob(ex, ey, R, 8, .3, rn); ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(ex + 4, ey + 6, R, R * .9); ctx.fill(); facets(pts, ex, ey, 215, 10, 30, 12); }
  },
  desert(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      if (r < .5) { ctx.strokeStyle = 'rgba(120,70,20,.2)'; ctx.lineWidth = 2; for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(x, y + j * 6, 22 + rn() * 14, 3.3, 6.1); ctx.stroke(); } }
      else if (r < .8) { ctx.fillStyle = 'rgba(110,70,30,.5)'; for (let j = 0; j < 3; j++) circ(x + rn() * 12, y + rn() * 8, 1.4 + rn() * 1.6), ctx.fill(); }
      else if (r < .93) { ctx.strokeStyle = 'rgba(110,70,30,.5)'; ctx.lineWidth = 1.3; circ(x, y, 7); ctx.stroke(); circ(x, y, 3.5); ctx.stroke(); }   // tumbleweed
      else { ctx.fillStyle = '#efe6cf'; circ(x, y, 5); ctx.fill(); ctx.fillStyle = '#6a5a3a'; circ(x - 1.8, y - .5, 1.1); ctx.fill(); circ(x + 1.8, y - .5, 1.1); ctx.fill(); } }
    if (rn() < .5) { const ex = edgeX(rn), ey = y + rn() * 30; ctx.fillStyle = 'rgba(150,80,20,.25)'; ell(ex, ey, 60 + rn() * 30, 26 + rn() * 14, rn() - .5); ctx.fill(); ctx.fillStyle = 'rgba(255,230,170,.12)'; ell(ex - 8, ey - 6, 40, 14, rn() - .5); ctx.fill(); }
  },
  swamp(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      if (r < .3) { ctx.fillStyle = 'rgba(15,60,55,.55)'; ell(x, y, 22 + rn() * 28, 11 + rn() * 14); ctx.fill(); ctx.strokeStyle = 'rgba(160,230,200,.18)'; ctx.lineWidth = 1; ell(x, y, 14, 7); ctx.stroke(); }
      else if (r < .6) { ctx.fillStyle = '#3f8a3a'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 9, .5, TAU - .3); ctx.closePath(); ctx.fill(); if (rn() < .25) { ctx.fillStyle = '#ff9ec7'; circ(x + 1, y - 1, 2.4); ctx.fill(); } }
      else if (r < .85) { ctx.strokeStyle = '#6a5a2a'; ctx.lineWidth = 1.6; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.moveTo(x + j * 3, y + 8); ctx.lineTo(x + j * 3 + (rn() - .5) * 4, y - 6); ctx.stroke(); ctx.fillStyle = '#4a3320'; ctx.fillRect(x + j * 3 - 1, y - 9, 2.6, 5); } }
      else { ctx.strokeStyle = '#4a3320'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 12, y - 10, x + 24, y); ctx.stroke(); } }
    if (rn() < .5) canopy(edgeX(rn), y + rn() * 30, 32 + rn() * 20, rn, '#2c5a3a', '#173d2a', '#0a2218');
  },
  city(rn, y) {
    for (let k = 0; k < 2; k++) { const x = 44 + rn() * (W - 88), r = rn();
      if (r < .3) { ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) ctx.lineTo(x + (rn() - .5) * 30, y + (j + 1) * 6); ctx.stroke(); }
      else if (r < .5) { ctx.fillStyle = 'rgba(0,0,0,.28)'; circ(x, y, 9); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; circ(x, y, 9); ctx.stroke(); for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(x - 6, y + j * 3); ctx.lineTo(x + 6, y + j * 3); ctx.stroke(); } }
      else if (r < .65) { ctx.fillStyle = 'rgba(90,120,150,.28)'; ell(x, y, 18 + rn() * 14, 8 + rn() * 8); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1; ell(x, y, 10, 4); ctx.stroke(); } }
    if (rn() < .22) { const x = rn() < .5 ? 17 : W - 17; ctx.fillStyle = 'rgba(255,225,150,.2)'; circ(x, y, 22); ctx.fill(); ctx.fillStyle = '#2a2d33'; circ(x, y, 4); ctx.fill(); ctx.fillStyle = '#ffe9a8'; circ(x, y, 2); ctx.fill(); }   // street lamp from above
  },
  ocean(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      ctx.strokeStyle = r < .7 ? 'rgba(200,240,255,.2)' : 'rgba(255,255,255,.4)'; ctx.lineWidth = r < .7 ? 2 : 3; ctx.beginPath();
      ctx.moveTo(x - 20, y); ctx.quadraticCurveTo(x - 10, y - 8, x, y); ctx.quadraticCurveTo(x + 10, y + 8, x + 20, y); ctx.stroke(); }
    if (rn() < .12) { ctx.fillStyle = 'rgba(235,250,255,.65)'; polyPath(blob(rn() * W, y, 14 + rn() * 14, 7, .3, rn)); ctx.fill(); }   // ice floe
    if (rn() < .15) { ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let j = 0; j < 8; j++) circ(rn() * W, y + rn() * 20, 1.5), ctx.fill(); }   // foam
  },
  arctic(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      if (r < .3) { ctx.strokeStyle = 'rgba(30,90,150,.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) ctx.lineTo(x + (rn() - .5) * 40, y + (j + 1) * 8); ctx.stroke(); }
      else if (r < .6) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(x, y, 20 + rn() * 26, 8 + rn() * 10, rn() * .6); ctx.fill(); }
      else if (r < .8) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(60,100,140,.4)'; for (let j = 0; j < 4; j++) { ell(x + (j % 2) * 5, y + j * 8, 2, 3); ctx.fill(); } } }   // footprints
  },
  storm(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      ctx.strokeStyle = r < .6 ? 'rgba(150,180,220,.22)' : 'rgba(255,255,255,.4)'; ctx.lineWidth = r < .6 ? 3 : 2.5; ctx.beginPath();
      ctx.moveTo(x - 30, y + 4); ctx.quadraticCurveTo(x - 15, y - 14, x, y); ctx.quadraticCurveTo(x + 15, y + 14, x + 30, y - 2); ctx.stroke(); }
    if (rn() < .3) { ctx.fillStyle = 'rgba(255,255,255,.18)'; for (let j = 0; j < 10; j++) circ(rn() * W, y + rn() * 16, 1.4 + rn() * 1.4), ctx.fill(); }
  },
  cave(rn, y) {
    for (let k = 0; k < 3; k++) { const x = rn() * W, r = rn();
      if (r < .35) { ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) ctx.lineTo(x + (rn() - .5) * 30, y + (j + 1) * 7); ctx.stroke(); }
      else if (r < .6) { ctx.fillStyle = 'rgba(70,40,120,.4)'; ell(x, y, 16 + rn() * 20, 8 + rn() * 9); ctx.fill(); ctx.fillStyle = 'rgba(200,170,255,.18)'; ell(x - 3, y - 2, 6, 2.5); ctx.fill(); }
      else if (r < .85) { ctx.fillStyle = 'rgba(255,255,255,.1)'; circ(x, y, 1.5 + rn() * 2); ctx.fill(); }
      else { ctx.save(); ctx.shadowColor = '#9bf'; ctx.shadowBlur = 12; for (let j = 0; j < 3; j++) { const a = -1.9 + j * .45, l = 8 + rn() * 8; ctx.fillStyle = ['#8ff3ff', '#c9a0ff', '#ff9ee6'][j]; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.lineTo(x - 2, y + 2); ctx.lineTo(x + 3, y + 2); ctx.closePath(); ctx.fill(); } ctx.restore(); } }
    if (rn() < .6) { const ex = edgeX(rn), ey = y + rn() * 30, R = 26 + rn() * 20; const pts = blob(ex, ey, R, 8, .3, rn); facets(pts, ex, ey, 270, 14, 14, 8); }
  },
  moon(rn, y) {
    for (let k = 0; k < 2; k++) { const x = rn() * W, r = 6 + rn() * rn() * 44;
      ctx.fillStyle = 'rgba(30,30,45,.35)'; circ(x, y, r); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 3.4, 5.9); ctx.stroke();      // lit rim
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(x, y, r, .3, 2.7); ctx.stroke(); }
    if (rn() < .5) { ctx.fillStyle = 'rgba(210,210,220,.5)'; circ(rn() * W, y, 1.5 + rn() * 2); ctx.fill(); }
    if (rn() < .06) { ctx.fillStyle = 'rgba(0,0,0,.25)'; const x = rn() * W; for (let j = 0; j < 5; j++) { ell(x + (j % 2) * 6, y + j * 12, 3, 5); ctx.fill(); } }   // bootprints
  },
  space(rn, y) {
    if (rn() < .25) { ctx.fillStyle = 'rgba(255,255,255,.5)'; circ(rn() * W, y, .8 + rn() * 1.2); ctx.fill(); }
    if (rn() < .06) { const x = rn() * W; ctx.strokeStyle = 'rgba(160,200,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 18, y - 36); ctx.stroke(); }   // distant comet
  },
};

function drawGround(s, B, alpha) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha;
  const d = s.dist, tex = floorTex(B.id), par = B.id === 'space' ? .5 : 1, off = ((d * par) % FT + FT) % FT;
  for (let y = off - FT; y < H; y += FT) ctx.drawImage(tex, 0, Math.round(y));
  if (B.id === 'ocean' || B.id === 'storm' || B.id === 'swamp') {          // water: a second copy drifting sideways makes the surface shimmer
    const sx = (s.t * (B.id === 'storm' ? 26 : 12)) % FT, off2 = ((d * .8 + 120) % FT + FT) % FT;
    ctx.globalAlpha = alpha * .16; ctx.globalCompositeOperation = 'lighter';
    for (let y = off2 - FT; y < H; y += FT) for (let x = sx - FT; x < W; x += FT) ctx.drawImage(tex, Math.round(x), Math.round(y));
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha;
  }
  if (GBASE[B.id]) GBASE[B.id](d, s);
  ctx.restore();
}


// heart centred at (x,y), width ~ s. fill: 0 empty, 0.5 left half, 1 full
function heartPath(x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.45);
  ctx.bezierCurveTo(x - s * 0.9, y - s * 0.1, x - s * 0.5, y - s * 0.7, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.7, x + s * 0.9, y - s * 0.1, x, y + s * 0.45);
  ctx.closePath();
}
function drawHeart(x, y, s, fill, color = '#ff3b5c') {
  heartPath(x, y, s); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  if (fill > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(x - s, y - s, s * 2 * fill, s * 2); ctx.clip();
    heartPath(x, y, s); ctx.shadowColor = color; ctx.shadowBlur = state.lair ? 0 : 8; ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }
  heartPath(x, y, s); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function drawAmbient(s) {
  const A = s.biome.amb, k = A.kind;
  ctx.fillStyle = A.color; ctx.strokeStyle = A.color;
  for (const p of s.stars) {
    ctx.globalAlpha = 0.25 + p.z * 0.55;
    if (k === 'snow') { ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.z * 2, 0, TAU); ctx.fill(); }
    else if (k === 'leaf') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(s.t * 2 + p.x) * 1.2); ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); }
    else if (k === 'bubble') { ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 2 + p.z * 3, 0, TAU); ctx.stroke(); }
    else if (k === 'ember') { ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.z * 2, 0, TAU); ctx.fill(); }
    else if (k === 'rain') { ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 3, p.y - (10 + p.z * 14)); ctx.stroke(); }
    else ctx.fillRect(p.x, p.y, 1 + p.z * 1.5, 2 + p.z * 6 * (s.speed / 300));
  }
  ctx.globalAlpha = 1;
}

// ================= the dragon fight's picture =================
// Built to be cheap on the graphics chip: the dragon, its fire and the ship are painted once; every frame is only drawImage and flat fills.
let bossArt = null, shipArt = null;
function paintBoss() {
  const sheet = (w, h, ox, oy, fn) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.translate(ox, oy); g.lineJoin = 'round'; g.lineCap = 'round';
    const path = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
    const shape = (pts, fill, line = '#140306', lw = 3) => { path(pts); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = lw; g.stroke(); };
    const rad = (x, y, r, stops) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col)); return gr; };
    const dot = (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const oval = (x, y, rx, ry, fill, rot = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
    fn({ g, shape, rad, dot, oval }); return c;
  };
  const wing = sheet(240, 180, 10, 115, ({ g, shape, rad }) => {      // the right wing; the shoulder is the origin
    shape([[0, 0], [62, -52], [120, -70], [224, -62], [180, -34], [196, 10], [146, -6], [146, 48], [104, 18], [82, 62], [52, 30], [10, 56]], rad(0, 0, 210, ['#b03a1e', '#6a101a', '#2a040c']));
    g.strokeStyle = '#d8b088'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(62, -52); g.lineTo(120, -70); g.stroke();
    g.lineWidth = 2.5; for (const [x, y] of [[224, -62], [196, 10], [146, 48], [82, 62]]) { g.beginPath(); g.moveTo(120, -70); g.quadraticCurveTo((120 + x) / 2 + 8, (y - 70) / 2 - 8, x, y); g.stroke(); }
    shape([[116, -71], [132, -88], [130, -66]], '#ecdcb8', '#140306', 1.5);
  });
  const body = sheet(220, 220, 110, 105, ({ g, shape, rad, dot }) => {     // heart-stone at the origin
    shape([[-12, -58], [0, -100], [12, -58]], '#5a1412');
    shape([[0, -84], [32, -66], [56, -30], [58, 10], [36, 48], [0, 62], [-36, 48], [-58, 10], [-56, -30], [-32, -66]], rad(-14, -26, 100, ['#b0402c', '#6a1a18', '#24060a']), '#140306', 4);
    g.strokeStyle = 'rgba(255,150,90,.42)'; g.lineWidth = 1.5;
    for (let row = 0; row < 6; row++) for (let i = -3; i <= 3; i++) { const x = i * 15 + (row % 2) * 7, y = -58 + row * 17; if (Math.hypot(x / 52, y / 72) < 0.9) { g.beginPath(); g.arc(x, y, 7, 0.3, Math.PI - 0.3); g.stroke(); } }
    for (const sg of [-1, 1]) { g.save(); g.scale(sg, 1);
      g.strokeStyle = '#4a1012'; g.lineWidth = 17; g.beginPath(); g.moveTo(40, 14); g.lineTo(76, 34); g.lineTo(80, 62); g.stroke();
      for (const dx of [-10, 0, 10]) shape([[76 + dx, 62], [84 + dx, 62], [80 + dx * 1.5, 86]], '#e4d2ae', '#140306', 1.5);
      g.restore(); }
    dot(0, 0, 31, '#1c080a');                                   // the socket the stone sits in
  });
  const heart = sheet(108, 108, 54, 54, ({ shape, rad, dot }) => {
    dot(0, 0, 52, rad(0, 0, 52, ['rgba(255,190,80,.95)', 'rgba(255,90,20,.55)', 'rgba(255,40,0,0)']));
    const stone = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 22 : 30; stone.push([Math.cos(a) * r, Math.sin(a) * r]); }
    shape(stone, '#1c080a', '#ff7a32', 2);
    dot(0, 0, 18, rad(-4, -5, 22, ['#fff3c8', '#ffc840', '#ff5a14', '#8c1006']));
  });
  const head = sheet(170, 170, 85, 35, ({ g, shape, rad, oval }) => {       // the neck joint is the origin, the snout points down
    for (const sg of [-1, 1]) { g.save(); g.scale(sg, 1);
      shape([[18, 18], [44, 4], [66, -28], [78, -26], [62, 12], [34, 38]], '#dcc7a0', '#1a0a0a', 2);
      for (const [y, x] of [[48, 54], [62, 50]]) shape([[28, y - 7], [x, y + 2], [28, y + 6]], '#d9c4a0', '#140306', 1.5);
      g.restore(); }
    shape([[0, 0], [24, 8], [38, 28], [36, 50], [24, 64], [16, 86], [0, 94], [-16, 86], [-24, 64], [-36, 50], [-38, 28], [-24, 8]], rad(-10, 26, 76, ['#bc4a32', '#76221e', '#30090c']), '#140306', 4);
    g.strokeStyle = 'rgba(10,0,2,.55)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 10); g.lineTo(0, 72); g.stroke();
    for (const sg of [-1, 1]) { g.save(); g.scale(sg, 1);
      oval(20, 40, 12, 6.5, '#0a0204', 0.5);
      shape([[6, 37], [15, 28], [36, 28], [34, 37], [22, 33]], '#3a0b0e', 'rgba(255,150,100,.6)', 1);
      oval(7, 82, 2.2, 3.6, '#050102', 0.5);
      for (const [x, h] of [[13, 10], [6, 7]]) shape([[x - 3, 88], [x + 3, 88], [x, 88 + h]], '#efe2c4', '#140306', 1);
      g.restore(); }
  });
  const glowBall = (size, stops) => sheet(size, size, size / 2, size / 2, ({ rad, dot }) => dot(0, 0, size / 2, rad(0, 0, size / 2, stops)));
  const flame = (cols) => sheet(64, 200, 32, 196, ({ shape }) => {           // a column of fire, foot at the origin
    for (const [w, h, col] of [[30, 192, cols[0]], [21, 160, cols[1]], [11, 112, cols[2]]])
      shape([[-w, 0], [-w * .8, -h * .45], [-w * .95, -h * .7], [-w * .3, -h * .6], [0, -h], [w * .35, -h * .62], [w, -h * .76], [w * .75, -h * .4], [w, 0]], col, 'rgba(0,0,0,0)', 0);
  });
  const rock = sheet(48, 90, 24, 64, ({ shape, rad, dot }) => {
    shape([[-13, -4], [-4, -62], [0, -40], [8, -56], [13, -4]], 'rgba(255,120,20,.75)', 'rgba(0,0,0,0)', 0);
    dot(0, 0, 17, rad(-3, -3, 17, ['#ffb860', '#c8400c', '#3a1008']));
    shape([[-9, -4], [-2, -11], [9, -5], [10, 5], [1, 11], [-8, 6]], '#4a2018', '#1a0806', 1.5);
  });
  return { wing, body, head, rock, heart,
    fire: glowBall(44, ['#fff6c8', '#ffc040', '#ff5a10', 'rgba(200,30,0,.55)', 'rgba(160,0,0,0)']),
    ember: glowBall(44, ['#ffe8f4', '#ff6ad0', '#c01a80', 'rgba(150,0,90,.5)', 'rgba(120,0,60,0)']),
    ring: glowBall(44, ['#ffe0c0', '#ff5030', '#b00818', 'rgba(130,0,10,.55)', 'rgba(100,0,0,0)']),
    wisp: glowBall(48, ['#f0fff8', '#5affc0', 'rgba(20,200,140,.6)', 'rgba(0,120,90,0)']),
    jet: flame(['#c2260a', '#ff7a12', '#ffd24a']), black: flame(['#2a0050', '#12001e', '#000000']) };
}
function paintShip() {                                   // the ship with its glow, painted once per build
  const R = build.r, c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d'); g.translate(48, 48);
  const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
  g.globalAlpha = 0.5; const glow = g.createRadialGradient(0, 0, R * .6, 0, 0, R + 22); glow.addColorStop(0, build.glow); glow.addColorStop(1, 'rgba(0,0,0,0)'); disc(R + 22, glow); g.globalAlpha = 1;
  disc(R, build.core);
  const sh = g.createRadialGradient(-R * .35, -R * .4, R * .05, 0, 0, R); sh.addColorStop(0, 'rgba(255,255,255,.95)'); sh.addColorStop(.35, 'rgba(255,255,255,.12)'); sh.addColorStop(1, 'rgba(0,10,40,.45)'); disc(R, sh);
  g.strokeStyle = 'rgba(0,25,55,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  g.strokeStyle = build.glow; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, R + 4, 0, TAU); g.stroke();
  return { id: build.id, c };
}

const flat = (pts, fill) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
function outline(w, col) { ctx.lineWidth = w + 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); }
const oval = (x, y, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); };
const spr = (img, x, y, w, h = w) => ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
const jet = (img, x, foot, w, h) => ctx.drawImage(img, x - w / 2, foot - h * 0.98, w, h);
function cracks(x, y, half, col, seed, grow = 1) {        // jagged splits in the floor
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < 4; i++) { let cx = x + (i - 1.5) * half * 0.35, cy = y + ((i * 7 + seed) % 5 - 2) * 4; ctx.moveTo(cx, cy);
    for (let j = 1; j <= 3; j++) { const a = seed + i * 2.4 + j * 1.9; cx += Math.sin(a * 3.1) * half * 0.22 * grow; cy += Math.cos(a * 1.7) * 11 * grow; ctx.lineTo(cx, cy); } }
  ctx.stroke();
}

function drawDragon(s, L) {
  const art = bossArt || (bossArt = paintBoss()), q = L.pose, wp = weakPos(L), fall = s.win ? s.winT : 0, dv = L.dive;
  const x = wp.x + (L.diveX - wp.x) * Math.max(0, dv), y = wp.y + fall * 45 + dv * (L.diveY - wp.y);
  ctx.save(); ctx.globalAlpha = Math.max(0, 1 - fall / 2.6);
  ctx.translate(x, y); ctx.rotate(q.lean + Math.sin(L.clock * 0.9) * 0.03 + fall * 0.05); ctx.scale(q.size, q.size);
  const beat = q.wing * (1 + 0.05 * Math.sin(L.clock * 3.2));
  for (const sg of [-1, 1]) { ctx.save(); ctx.translate(sg * 30, -30); ctx.scale(sg, 1); ctx.rotate((1 - beat) * 0.5); ctx.drawImage(art.wing, -10, -115 * beat, 240, 180 * beat); ctx.restore(); }
  ctx.drawImage(art.body, -110, -105);
  spr(art.heart, 0, 0, 108 * stoneScale(L));
  ctx.translate(q.hx, 40 + q.hy); ctx.rotate(q.hr);
  const P = POSES[L.look], open = q.jaw * 18;
  if (P.throat && q.glow > 0.05) { ctx.save(); ctx.globalAlpha *= q.glow * (0.75 + 0.25 * Math.sin(L.clock * 14));
    oval(0, 94 + open * 0.4, 13 + q.jaw * 5, 4 + open * 0.55, P.throat); ctx.globalAlpha *= 0.4; oval(0, 94 + open * 0.4, 24, 10 + open * 0.6, P.throat); ctx.restore(); }
  ctx.drawImage(art.head, -85, -35);
  flat([[-20, 82 + open], [-12, 98 + open], [0, 103 + open], [12, 98 + open], [20, 82 + open], [8, 94 + open], [-8, 94 + open]], '#5a1614'); ctx.strokeStyle = '#140306'; ctx.lineWidth = 2; ctx.stroke();
  for (const sg of [-1, 1]) { ctx.save(); ctx.translate(20 * sg, 40); ctx.rotate(0.5 * sg);
    if (L.look !== 'calm') { ctx.globalAlpha *= 0.3; oval(0, 0, 17 + 2 * Math.sin(L.clock * 12), 10, P.eye); ctx.globalAlpha /= 0.3; }
    oval(0, 0, 10, 4.2, P.eye); oval(0, 0, 1.8, 4, '#100000'); ctx.restore(); }
  ctx.restore();
  if (L.roar && !s.win) for (let i = 0; i < 3; i++) {
    const u = (L.roar.t * 0.9 + i / 3) % 1; ctx.strokeStyle = `rgba(255,170,90,${0.4 * (1 - u)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y + 135, 30 + u * 220, (30 + u * 220) * 0.4, 0, 0, TAU); ctx.stroke();
  }
}

// motes that move differently for each attack: part of the warning
function drawMotes(s, L) {
  const a = L.atk; if (!a || a.t > a.warn + 0.4) return;
  const k = clamp(a.t / a.warn, 0, 1), look = a.types[0], col = POSES[look].eye, wp = weakPos(L), m = { x: wp.x + L.pose.hx, y: wp.y + 135 + L.pose.hy };
  ctx.fillStyle = col; ctx.globalAlpha = 0.35 + 0.45 * k;
  for (let i = 0; i < 16; i++) {
    const u = (L.clock * 0.9 + i * 0.137) % 1, an = i * 2.4; let x, y;
    if (look === 'volley' || look === 'black') { x = m.x + Math.cos(an) * 70 * (1 - u); y = m.y + Math.sin(an) * 50 * (1 - u); }   // drawn into the mouth
    else if (look === 'rings') { const r = 130 * (1 - u) + 28; x = wp.x + Math.cos(an) * r; y = wp.y + Math.sin(an) * r; }
    else if (look === 'pinwheel') { const r = 26 + 40 * u; x = m.x + Math.cos(an + L.clock * 7) * r; y = m.y + Math.sin(an + L.clock * 7) * r * 0.6; }
    else if (look === 'meteors') { x = m.x + Math.sin(an) * 60 * u; y = m.y - 40 - 200 * u; }
    else if (look === 'wisps') { x = (i % 2 ? W - 30 : 30) + Math.sin(an + L.clock * 3) * 22; y = 370 - 70 * u; }
    else if (look === 'walls') { x = ((a.side > 0 ? u : 1 - u) * (W + 80) + i * 31) % (W + 80) - 40; y = 330 + (i * 83) % 420; }
    else if (look === 'closing') { const r = 320 - 220 * u; x = W / 2 + Math.cos(an) * r; y = 590 + Math.sin(an) * r * 0.75; }
    else if (look === 'hunter') { x = s.px + Math.sin(an) * 26; y = s.py + 12 - 30 * u; }
    else if (look === 'lines') { x = (i * 67 + L.clock * 120) % W; y = TOP + (i * 83) % (BOT - TOP); }
    else break;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function stroke(w, col) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); }
function ringPath(e, R) {                                // the ring without its openings
  const gs = e.gaps.map(g => ((g % TAU) + TAU) % TAU).sort((p, q) => p - q);
  for (let i = 0; i < gs.length; i++) { const from = gs[i] + e.h, to = i + 1 < gs.length ? gs[i + 1] - e.h : gs[0] + TAU - e.h; if (to > from) { ctx.beginPath(); ctx.arc(e.x, e.y, R, from, to); stroke(17, 'rgba(255,60,40,.55)'); stroke(8, '#ff7a30'); stroke(3, '#ffd890'); } }
}
function spokes(e, ang, w, col) { ctx.beginPath(); for (let i = 0; i < e.n; i++) { const a = ang + i * TAU / e.n; ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(a) * 440, e.y + Math.sin(a) * 440); } stroke(w, col); }
const lineEnds = e => { ctx.beginPath(); ctx.moveTo(e.x - e.nx * 800, e.y - e.ny * 800); ctx.lineTo(e.x + e.nx * 800, e.y + e.ny * 800); };
function outside(x, y, R, col) { ctx.beginPath(); ctx.rect(0, TOP - 30, W, H - TOP + 30); ctx.arc(x, y, Math.max(1, R), 0, TAU); ctx.fillStyle = col; ctx.fill('evenodd'); }
function outsideFloor(x, y, R, col) { ctx.save(); ctx.beginPath(); ctx.rect(0, TOP - 30, W, H - TOP + 30); ctx.clip(); outside(x, y, R, col); ctx.restore(); }

function drawHints(s, L) {                               // faint signs on the floor where something is about to happen
  const a = L.atk; if (!a) return;
  for (let i = 0; i < a.ev.length; i++) {
    const e = a.ev[i], lead = e.k === 'out' || e.k === 'spoke' ? a.warn : 0.9;
    if (e.off || e.wait || e.k === 'wisp' || a.t >= e.t0 || a.t < e.t0 - lead) continue;
    const k = clamp((a.t - e.t0 + lead) / lead, 0, 1), flick = 0.75 + 0.25 * Math.sin(L.clock * 17 + i * 1.7);
    ctx.globalAlpha = (0.2 + 0.6 * k) * flick;
    if (e.k === 'disc') {
      if (e.look === 'meteor') { oval(e.x, e.y, 8 + 28 * k, 6 + 20 * k, '#000'); oval(e.x, e.y, 2 + 5 * k, 2 + 4 * k, '#ff8a2a'); }
      else if (e.look === 'black') { oval(e.x, e.y, e.R * (0.3 + 0.7 * k), e.R * (0.3 + 0.7 * k), '#12001c'); for (let j = 0; j < 8; j++) { const u = (L.clock * 0.8 + j / 8) % 1; oval(e.x + Math.cos(j) * e.R * (1 - u), e.y + Math.sin(j) * e.R * (1 - u), 3, 3, '#8a2ad0'); } }
      else { cracks(e.x, e.y, e.R, '#ff6a1a', i, 0.5 + k * 0.6); oval(e.x, e.y, 3 + 4 * k, 3 + 3 * k, '#ffb040'); }
    } else if (e.k === 'line') { lineEnds(e); ctx.setLineDash([16, 9, 5, 12]); stroke(2 + 2 * k, '#fff0a0'); ctx.setLineDash([]); }
    else if (e.k === 'ring') { ctx.beginPath(); ctx.arc(e.x, e.y, 34 + 10 * k, 0, TAU); stroke(3, '#ff5020'); }
    else if (e.k === 'out') { ctx.globalAlpha = 0.12 + 0.25 * k; outsideFloor(e.x, e.y, 560 - 260 * k, '#c8340a'); ctx.globalAlpha = 0.6 * k * flick; ctx.beginPath(); ctx.arc(e.x, e.y, e.R, 0, TAU); ctx.setLineDash([3, 14]); stroke(2, '#ffd060'); ctx.setLineDash([]); }
    else if (e.k === 'spoke') { spokes(e, e.a0, 3, '#ff6ad0'); ctx.beginPath(); ctx.arc(e.x, e.y, 24, -e.w * L.clock * 3, -e.w * L.clock * 3 + 4.6); stroke(3, '#ffb0e8'); }
    else if (e.k === 'wall') { const y = e.axis === 'y', p = clamp(e.p0, y ? TOP - 20 : 8, y ? BOT + 30 : W - 8);
      for (let j = 0; j < 14; j++) { const q = y ? (j + 0.5) * W / 14 : TOP + (j + 0.5) * (BOT - TOP) / 14; if (Math.abs(q - e.gap) > e.gh) oval(y ? q : p, y ? p : q, 4 + 6 * k, 4 + 6 * k, '#ff7a20'); } }
    else if (e.k === 'ball' && e.look === 'charge') { ctx.globalAlpha = 0.1 + 0.3 * k; ctx.beginPath(); ctx.moveTo(e.x0, e.y0); ctx.lineTo(e.x0 + e.vx * 1.7, e.y0 + e.vy * 1.7); ctx.setLineDash([26, 30]); stroke(e.R * 1.6, '#000'); ctx.setLineDash([]); }
    ctx.globalAlpha = 1;
  }
}

function drawActive(s, L) {
  const a = L.atk; if (!a) return;
  const art = bossArt, t = a.t;
  for (const e of a.ev) {
    if (e.off || e.wait) continue;
    if (e.k === 'wisp') { if (e.born && !e.dead) { for (let j = 3; j >= 0; j--) { ctx.globalAlpha = 1 - j * 0.24; spr(art.wisp, e.x - e.vx * j * 0.05, e.y - e.vy * j * 0.05, 38 - j * 6); } ctx.globalAlpha = 1; } continue; }
    const u = t - e.t0, after = t - e.t1;
    if (u < 0 || after > 0.2) continue;
    ctx.globalAlpha = after > 0 ? 1 - after / 0.2 : 1;
    const rise = Math.min(1, u / 0.1);
    if (e.k === 'ball') {
      if (after <= 0) {
        if (e.look === 'charge') { for (let j = 1; j < 5; j++) spr(art.fire, e.x0 + e.vx * (u - j * 0.06), e.y0 + e.vy * (u - j * 0.06), 110 - j * 18); }
        else for (let j = 3; j >= 0; j--) { const v = u - j * 0.028; if (v < 0) continue; ctx.globalAlpha = 1 - j * 0.26; spr(art.fire, e.x0 + e.vx * v, e.y0 + e.vy * v, 34 - j * 6); }
      }
    } else if (e.k === 'disc') {
      if (e.look === 'black') { oval(e.x, e.y, e.R, e.R, '#08000d'); for (let j = 0; j < 5; j++) jet(art.black, e.x - 48 + j * 24, e.y + 36, 34, (90 + 20 * Math.sin(t * 17 + j)) * rise); ctx.beginPath(); ctx.arc(e.x, e.y, e.R, 0, TAU); stroke(3, '#8a1ac0'); }
      else if (e.look === 'meteor') { oval(e.x, e.y, e.R, e.R * 0.8, '#c8340a'); oval(e.x, e.y, e.R * 0.55, e.R * 0.45, '#ffb040'); ctx.drawImage(art.rock, e.x - 24, e.y - 58); }
      else { oval(e.x, e.y, e.R, e.R * 0.85, '#e0480a'); for (let j = 0; j < 3; j++) jet(art.jet, e.x + (j - 1) * 24, e.y + 16, 32, (70 - Math.abs(j - 1) * 20) * rise * (1 + 0.1 * Math.sin(t * 30 + j))); }
    } else if (e.k === 'line') { lineEnds(e); stroke(e.R * 2, 'rgba(230,70,10,.75)'); stroke(e.R, '#ffb830'); stroke(5, '#fff0b0'); }
    else if (e.k === 'ring') { if (after <= 0) ringPath(e, e.v * u); }
    else if (e.k === 'out') { const c = outAt(e, Math.min(t, e.t1)); outsideFloor(c.x, c.y, c.R, 'rgba(215,60,10,.62)'); ctx.beginPath(); ctx.arc(c.x, c.y, c.R, 0, TAU); stroke(6, '#ff9a20'); stroke(2, '#fff0b0');
      for (let j = 0; j < 12; j++) { const an = j * TAU / 12 + t * 0.3; jet(art.jet, c.x + Math.cos(an) * (c.R + 22), c.y + Math.sin(an) * (c.R + 22), 26, 46 + 10 * Math.sin(t * 16 + j)); } }
    else if (e.k === 'spoke') { const ang = e.a0 + e.w * u; spokes(e, ang, 18, 'rgba(230,60,120,.6)'); spokes(e, ang, 7, '#ff9a40'); spokes(e, ang, 2, '#ffe8b0'); spr(art.fire, e.x, e.y, 76); }
    else if (e.k === 'wall') { const y = e.axis === 'y', p = e.p0 + e.v * u;
      for (let j = 0; j < 22; j++) { const q = y ? (j + 0.5) * W / 22 : TOP - 20 + (j + 0.5) * (BOT - TOP + 40) / 22; if (Math.abs(q - e.gap) < e.gh) continue; const fx = y ? q : p, fy = y ? p : q; spr(art.fire, fx, fy, 34); jet(art.jet, fx, fy + 12, 24, 40 + 10 * Math.sin(t * 18 + j)); } }
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
}

function drawCard() {                                     // the one thing worth saying out loud before the fight: you can move freely now
  ctx.fillStyle = 'rgba(3,4,10,.6)'; ctx.fillRect(0, 0, W, H);
  ctx.beginPath(); ctx.roundRect(40, 250, W - 80, 280, 14); ctx.fillStyle = 'rgba(16,10,18,.96)'; ctx.fill(); ctx.strokeStyle = '#ff7a2a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ff9a5a'; ctx.font = '700 24px system-ui, sans-serif'; ctx.fillText('You are free to move', W / 2, 296);
  ctx.fillStyle = '#eee'; ctx.font = '15px system-ui, sans-serif';
  ['Here you can fly anywhere in the lower half.', 'Mouse: the ship follows your pointer.', 'Keys: WASD or the arrow keys.', 'Up and down no longer change your speed.', 'Esc or P pauses.'].forEach((m, i) => ctx.fillText(m, W / 2, 338 + i * 28));
  ctx.fillStyle = '#fff'; ctx.font = '600 15px system-ui, sans-serif'; ctx.fillText('Click or press Space to begin', W / 2, 500);
}

function drawArena(s) {                                   // the whole fight: floor, dragon, attack, diamonds, ship
  const L = s.lair, t = s.t, tex = floorTex('lair'), off = ((s.dist % FT) + FT) % FT, live = !s.win && !s.over;
  for (let y = off - FT; y < H; y += FT) ctx.drawImage(tex, 0, Math.round(y));
  ctx.fillStyle = 'rgba(8,2,6,.35)'; ctx.fillRect(0, 0, W, H);    // dim the floor so every warning reads
  drawAmbient(s);
  if (live) drawHints(s, L);
  const art = bossArt || (bossArt = paintBoss()), diving = L.dive > 0.3;
  if (!diving) drawDragon(s, L);
  if (live) { drawMotes(s, L); drawActive(s, L); }
  if (diving) drawDragon(s, L);                           // in mid-dive it is over everything on the ground
  for (const c of s.coins) { const r = c.r * 1.55; ctx.drawImage(gemSprite(c.kind), c.x - r, c.y + Math.sin(t * 3 + c.ph) * 1.6 - r, r * 2, r * 2); }
  for (const b of s.bursts) {
    const k = b.t / 0.5;
    ctx.strokeStyle = b.big ? `rgba(255,90,120,${1 - k})` : b.gold ? `rgba(255,220,90,${1 - k})` : `rgba(170,255,255,${1 - k})`;
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, 8 + k * (b.big || b.gold ? 70 : 40), 0, TAU); ctx.stroke();
  }
  if (!s.over) {
    for (const p of s.trail) { const k = 1 - p.t / 0.45; ctx.globalAlpha = k * 0.35; ctx.fillStyle = build.glow; ctx.beginPath(); ctx.arc(p.x, p.y, s.r * k, 0, TAU); ctx.fill(); }
    if (!shipArt || shipArt.id !== build.id) shipArt = paintShip();
    ctx.globalAlpha = s.inv > 0 && Math.floor(s.t * 14) % 2 === 0 ? 0.45 : 1;   // flicker while recovering, never invisible
    ctx.drawImage(shipArt.c, s.px - 48, s.py - 48);
    ctx.globalAlpha = 1;
    if (s.hurt > 0) { ctx.strokeStyle = '#ff2a4a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(s.px, s.py, s.r + 12, 0, TAU); ctx.stroke(); }
  }
  if (L.card) drawCard();
  if (s.win) { ctx.fillStyle = `rgba(3,4,10,${Math.min(0.65, s.winT * 0.25)})`; ctx.fillRect(0, 0, W, H); }   // a slow, dark fade: no flash
}
// Progress bar along the top: one segment per checkpoint tier (proportional to its length), four biome ticks in each, and a last segment for the dragon.
const TIER_LEN = SEG_LEN.map(l => l * 4), RUN_LEN = TIER_LEN.reduce((a, b) => a + b, 0);
function runPct(s) { if (s.chal && s.chal.len) return Math.floor(clamp((s.dist - s.chal.dist0) / s.chal.len, 0, 1) * 99); return s.lair ? 100 : Math.floor(clamp(s.dist / RUN_LEN, 0, 1) * 99); }
function biomePct(s) { const len = (s.chal && s.chal.segLen) || SEG_LEN[Math.min(s.tier, TIERS.length - 1)]; return Math.floor(clamp(1 - (s.segEnd - s.dist) / len, 0, 1) * 100); }
function drawProgress(s) {
  if (s.chal && s.chal.level) { drawChalProgress(s); return; }
  const L = s.lair, x0 = 8, y = 67, h = 10, gap = 3, lairW = 0.06;
  const usable = W - 16 - gap * TIER_LEN.length, accent = (s.biome.amb && s.biome.amb.color) || '#fff';
  s.far = Math.max(s.far || 0, s.dist);
  ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, y - 3, W, h + 6);                  // dark backing so the bar reads on bright floors
  let x = x0, start = 0;
  for (let i = 0; i < TIER_LEN.length; i++) {
    const w = usable * (1 - lairW) * TIER_LEN[i] / RUN_LEN, f = L ? 1 : clamp((s.dist - start) / TIER_LEN[i], 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = (!L && i === s.tier) ? accent : 'rgba(255,255,255,.75)'; ctx.fillRect(x, y, w * f, h);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; for (let k = 1; k < 4; k++) ctx.fillRect(x + k * w / 4 - .5, y, 1, h);
    const ff = clamp((s.far - start) / TIER_LEN[i], 0, 1);          // furthest point reached this run, after a fall
    if (!L && ff > f + .01 && ff < 1) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(x + w * ff - .5, y - 1, 1.5, h + 2); }
    x += w + gap; start += TIER_LEN[i];
  }
  const w = usable * lairW;
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ff6a4a'; ctx.fillRect(x, y, w * (L ? L.hits / BOSS_HITS : 0), h);
}
// The same bar, larger, for screens where you are not playing (pause, checkpoint briefing, death): tier numbers underneath and a pip where you are.
function drawProgressPanel(s, y, label, atLair) {
  const L = s.lair || atLair, x0 = 40, h = 12, gap = 4, lairW = 0.06, usable = W - 80 - gap * TIER_LEN.length;
  const accent = (s.biome && s.biome.amb && s.biome.amb.color) || '#fff', dist = atLair ? RUN_LEN : s.dist, far = Math.max(s.far || 0, dist);
  ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText(label, W / 2, y - 9);
  let x = x0, start = 0;
  for (let i = 0; i < TIER_LEN.length; i++) {
    const w = usable * (1 - lairW) * TIER_LEN[i] / RUN_LEN, f = L ? 1 : clamp((dist - start) / TIER_LEN[i], 0, 1), here = !L && f > 0 && f < 1 || (!L && i === s.tier);
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = here ? accent : 'rgba(255,255,255,.55)'; ctx.fillRect(x, y, w * f, h); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.5)'; for (let k = 1; k < 4; k++) ctx.fillRect(x + k * w / 4 - .5, y, 1, h);
    const ff = clamp((far - start) / TIER_LEN[i], 0, 1);
    if (!L && ff > f + .01 && ff < 1) { ctx.fillStyle = '#fff'; ctx.fillRect(x + w * ff - 1, y - 3, 2, h + 6); }
    ctx.fillStyle = here ? '#fff' : 'rgba(255,255,255,.5)'; ctx.font = '600 11px system-ui, sans-serif'; ctx.fillText('T' + (i + 1), x + w / 2, y + h + 15);
    x += w + gap; start += TIER_LEN[i];
  }
  const w = usable * lairW;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = '#ff6a4a'; ctx.fillRect(x, y, w * (s.lair ? s.lair.hits / BOSS_HITS : 0), h); ctx.restore();
  ctx.fillStyle = L ? '#ff9a7a' : 'rgba(255,255,255,.5)'; ctx.font = '600 11px system-ui, sans-serif'; ctx.fillText('Boss', x + w / 2, y + h + 15);
  ctx.restore();
}
const runLabel = s => 'Run ' + runPct(s) + '%' + (s.lair ? '  ·  The Volcano' : s.biome ? '  ·  ' + s.biome.name + ' ' + biomePct(s) + '%' : '');
function drawLairHud(s) {
  const L = s.lair;
  for (let i = 0; i < BOSS_HITS; i++) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(118 + i * 49, 86, 47, 10); ctx.fillStyle = i < BOSS_HITS - L.hits ? '#ff6a2a' : 'rgba(255,255,255,.18)'; ctx.fillRect(120 + i * 49, 88, 43, 6); }
  const mx = 90, mw = W - 180, my = H - 26, full = L.meter >= 1;            // charge meter along the bottom
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(mx - 2, my - 2, mw + 4, 14);
  ctx.fillStyle = full ? '#d8ffff' : '#4ac8ec'; ctx.fillRect(mx, my, mw * clamp(L.meter, 0, 1), 10);
}
function drawBulletTime(s) {
  const L = s.lair, k = L.bt.t / BT_TIME, wp = weakPos(L);
  ctx.fillStyle = 'rgba(10,30,80,.25)'; ctx.fillRect(0, 0, W, H);
  const rh = R_HIT * stoneScale(L), rp = R_PERFECT * stoneScale(L);
  ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.arc(wp.x, wp.y, rh, 0, TAU); outline(1.5, 'rgba(255,255,255,.7)'); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(wp.x, wp.y, rp, 0, TAU); outline(2, '#ffe066');
  const d = Math.hypot(aimX - wp.x, aimY - wp.y), col = d <= rp ? '#ffe066' : d <= rh ? '#9ff' : '#fff';
  ctx.beginPath(); ctx.arc(aimX, aimY, 20, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); outline(2.5, col);
  ctx.beginPath(); ctx.moveTo(aimX - 30, aimY); ctx.lineTo(aimX - 10, aimY); ctx.moveTo(aimX + 10, aimY); ctx.lineTo(aimX + 30, aimY);
  ctx.moveTo(aimX, aimY - 30); ctx.lineTo(aimX, aimY - 10); ctx.moveTo(aimX, aimY + 10); ctx.lineTo(aimX, aimY + 30); outline(2.5, col);
}
