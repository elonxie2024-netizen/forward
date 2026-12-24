// ================= ambient particles =================
function ambStep(st, dt) {
  const s = state, k = s.biome.amb.kind, z = st.z;
  switch (k) {
    case 'snow':   st.y += (30 + 40 * z + s.speed * 0.08) * dt; st.x += Math.sin(s.t + st.x) * 12 * dt; break;
    case 'leaf':   st.y += (40 + 60 * z + s.speed * 0.1) * dt;  st.x += Math.sin(s.t * 1.5 + st.x) * 30 * dt; break;
    case 'bubble': case 'ember': st.y -= (30 + 70 * z) * dt; st.x += Math.sin(s.t + st.y * 0.05) * 14 * dt; break;
    case 'rain':   st.y += (520 + 300 * z) * dt; st.x -= 90 * dt; break;
    default:       st.y += s.speed * z * dt * 0.6;
  }
  if (st.y > H) { st.y = 0; st.x = Math.random() * W; }
  else if (st.y < 0) { st.y = H; st.x = Math.random() * W; }
  if (st.x < 0) st.x += W; else if (st.x > W) st.x -= W;
}

// ================= update =================
function update(rdt) {
  const s = state, L = s.lair;
  // bullet time eases the whole world down; rdt is real time, dt is world time
  s.ts += ((L && L.bt ? BT_SLOW : 1) - s.ts) * Math.min(1, rdt * (L && L.bt ? 9 : 6));
  const dt = rdt * s.ts;
  s.t += dt; s.clock += rdt;

  for (const st of s.stars) ambStep(st, dt);
  for (const b of s.bursts) b.t += rdt;
  s.bursts = s.bursts.filter(b => b.t < 0.5);
  for (const f of s.floats) { f.t += rdt; f.y -= 40 * rdt; }
  s.floats = s.floats.filter(f => f.t < 1.4);
  s.banner.t += rdt; s.fade = Math.min(1, s.fade + rdt / 1.2);
  const lk = Math.min(1, rdt * 1.3);
  s.sky.top = s.sky.top.map((v, i) => v + (s.biome.sky[0][i] - v) * lk);
  s.sky.bot = s.sky.bot.map((v, i) => v + (s.biome.sky[1][i] - v) * lk);

  if (s.win) {                                         // boss defeated: let the moment breathe, then show the result
    s.winT += rdt; s.ts = 1;
    if (s.winT > 3.2) finishRun();
    return;
  }
  if (s.over) return;
  if (s.lair && s.lair.card) { s.lair.cardT += rdt; s.lair.clock += rdt; return; }
  if (s.chal && s.chal.card) { s.chal.cardT += rdt; s.clock = 0; return; }

  const fx = s.fx; s.fx = newFx();                       // hazards wrote this last frame; they write the next one during this frame
  const fwd = !s.lair && (keys.ArrowUp || keys.w || mouseFwd), back = !s.lair && (keys.ArrowDown || keys.s || mouseBack);   // in the lair up and down fly the ship instead
  const target = fwd && !back ? 1.3 : back && !fwd ? 0.75 : 1;
  s.boost += (target - s.boost) * Math.min(1, dt * 6);   // ease into faster/slower
  s.bsp += ((s.biome.speed || 1) - s.bsp) * Math.min(1, dt * 1.5);
  // base speed climbs quickly at first, then keeps creeping up (no hard cap). The lair runs at a steady pace.
  s.speed = (L ? 280 : (190 + 140 * (1 - Math.exp(-s.dist / 8800)) + 260 * (1 - Math.exp(-s.dist / 235000))) * s.bsp) * s.boost * build.speed * fx.speed;
  const dy = s.speed * dt;
  s.dist += dy;
  if (!L) { s.distScore += dy / 10 * levelMult(s.dist) * build.score; s.normScore += dy / 10 * levelMult(s.dist) * rankMult(); }   // normScore is the score the rank is read from
  s.rem = (!L && s.bi === s.order.length - 1) ? s.segEnd - s.dist : null;     // distance to the checkpoint, only in a tier's last biome
  s.cd = s.rem !== null && s.rem / s.speed <= 3 ? Math.ceil(s.rem / s.speed) : 0;
  if (!L && s.dist >= s.segEnd) { advanceSegment(); if (mode !== 'play') return; }

  // Steering is momentum-based: the ship eases toward the mouse, and with keys it accelerates and glides to a stop.
  // Biomes can change it (Arctic glides, the Moon floats). Frozen while aiming in bullet time.
  const st = build.steer * (s.biome.steer || 1) * fx.grip, slick = fx.slick;
  if (L) { if (!L.bt) flyShip(s, dt, st, fx, slick); }   // the lair: free flight over the lower half
  else {
    const prev = s.px;
    if (mouseX !== null) {
      const step = ((fx.reverse ? W - mouseX : mouseX) - s.px) * Math.min(1, dt * 7 * st * (1 - .8 * slick));          // exponential ease, fast when far, gentle when near
      const cap = 380 * st * dt;
      s.px += Math.max(-cap, Math.min(cap, step));
      s.vx = (s.px - prev) / dt;
    } else {
      const dir = (((keys.ArrowRight || keys.d) ? 1 : 0) - ((keys.ArrowLeft || keys.a) ? 1 : 0)) * (fx.reverse ? -1 : 1);
      const want = dir * 330 * st;
      const rate = (dir ? 1400 : 1000) * st * (1 - .75 * slick);                              // accelerate / glide-down
      s.vx += Math.max(-rate * dt, Math.min(rate * dt, want - s.vx));
      s.px += s.vx * dt;
    }
    s.px += fx.push * dt;
    if (s.px < s.r || s.px > W - s.r) s.vx = 0;
    s.px = Math.max(s.r, Math.min(W - s.r, s.px));
  }

  s.trail.push({ x: s.px, y: s.py, t: 0 });
  for (const p of s.trail) { p.y += dy; p.t += dt; }
  s.trail = s.trail.filter(p => p.t < 0.45);

  if (replaying(s)) replayEvents(s, dy);                // a master level brings in exactly what was recorded
  else if (!L) s.nextSpawn -= dy;                       // the volcano arena has no blocks
  if (!replaying(s) && s.nextSpawn <= 0) {
    spawnRow();
    if (s.clusterLeft > 0) { s.clusterLeft--; s.nextSpawn = 130; }
    else s.nextSpawn = (rowBaseAt(diffNow()) * (s.biome.gap || 1) + Math.random() * 120) * (s.chal && s.chal.blockMul || 1);
    if (s.haz.length) s.nextSpawn *= 1.25;   // thinner blocks while a hazard is around
    if (s.retry) { s.retry = false; s.nextSpawn = 70; }
  }
  for (const o of s.obstacles) {
    o.y += dy;
    if (o.beh) updateBeh(o, dt, s);
    if (o.vx) {                                        // sliding blocks bounce between the walls
      o.x += o.vx * dt;
      const lo = Math.min(...o.rects.map(r => r.x)), hi = Math.max(...o.rects.map(r => r.x + r.w));
      if (o.x + lo < 4) { o.x = 4 - lo; o.vx = Math.abs(o.vx); } else if (o.x + hi > W - 4) { o.x = W - 4 - hi; o.vx = -Math.abs(o.vx); }
    }
  }
  for (const c of s.coins) {
    c.y += dy;
    if (c.kind !== 'silver' && c.kind !== 'heal') continue;
    // Healing pluses run from you. Their own speed is capped below yours (hold forward to close in) and never drops under a floor,
    // so they keep darting about. They flee, steer off the walls, and turn only so fast, so a corner or a surprise can catch them.
    if (!c.active && c.y > -10) { c.active = true; c.age = 0; c.ox = 0; c.oy = -s.speed / s.boost * .6; }
    if (c.active) {
      c.age += dt;
      const base = s.speed / s.boost, cap = base * (c.kind === 'silver' ? .94 : .86), floor = base * .45;
      const dx = c.x - s.px, dyy = c.y - s.py, dist = Math.hypot(dx, dyy) || 1;
      const alert = clamp(1 - (dist - 100) / 340, 0, 1);
      let ux = dx / dist * alert * 1.9 + Math.sin(c.age * 2.6 + c.ph) * .4 * (1 - alert), uy = dyy / dist * alert * 1.9 - 1;
      ux += (1 - clamp(c.x / 100, 0, 1)) * 1.6 - (1 - clamp((W - c.x) / 100, 0, 1)) * 1.6;               // push off the walls
      if (Math.abs(dx) < 30 && alert > .3) ux += (c.ph % 2 < 1 ? 1 : -1) * .9;                           // dead ahead: pick a side
      uy = Math.min(uy, -.55); const ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
      const v = floor + (cap - floor) * alert, tx = ux * v, ty = uy * v, k = Math.min(1, dt * (4 + alert * 8));
      c.ox += (tx - c.ox) * k; c.oy += (ty - c.oy) * k;
      const sp = Math.hypot(c.ox, c.oy); if (sp > cap) { c.ox *= cap / sp; c.oy *= cap / sp; }
      c.x = clamp(c.x + c.ox * dt, 22, W - 22); c.y += c.oy * dt;
    }
  }
  updateHazards(dt, dy);
  if (s.chal) applyMods(s);
  s.obstacles = s.obstacles.filter(o => o.y < H + 10);
  for (const c of s.coins)                             // slipped past the ship uncollected: that chain is no longer clean
    if (!c.got && !c.missed && c.y > (s.lair ? H - 25 : s.py + 30)) { c.missed = true; if (c.chain) c.chain.broken = true; }
  s.coins = s.coins.filter(c => c.y < H + 40 && !c.got && !(c.active && c.y < -40));   // a plus that outruns the screen is gone

  s.inv = Math.max(0, s.inv - rdt); s.hurt = Math.max(0, s.hurt - rdt);
  for (const o of s.obstacles) {
    if (o.spent || !hitsObstacle(o, s.px, s.py, s.r * 0.8 - 1)) continue;   // a little inside the drawn block: the art has rounded edges
    if (s.inv <= 0) { takeHit(o.beh || o.vx ? Math.ceil(DMG[o.tier] / 2) : DMG[o.tier]);   // moving blocks are harder to dodge, so they hurt half as much
      s.inv = build.inv + HIT_GRACE; }
    else continue;                                     // still recovering from the last hit: pass through
    s.cause = { blk: o.tier, biome: s.biome.id }; o.spent = true; s.hurt = 0.35;
    s.bursts.push({ x: s.px, y: s.py, t: 0, big: true });
  }

  for (const c of s.coins)
    if (!c.got && Math.hypot(c.x - s.px, c.y - s.py) < c.r + s.r + build.magnet) {
      c.got = true; s.flash = 0.15;
      if (c.kind === 'silver') {
        healBy(2, c.x, c.y, '+1 heart', '#e6f0ff'); s.silvers = (s.silvers | 0) + 1;
        s.bursts.push({ x: c.x, y: c.y, t: 0, silver: true });
        continue;
      }
      if (c.kind === 'heal') {                         // separate from chains: just restores half a heart
        healBy(1, c.x, c.y, '+½ heart', '#5dff8a');
        s.bursts.push({ x: c.x, y: c.y, t: 0, heal: true });
        continue;
      }
      const gold = c.kind === 'gold';
      s.bursts.push({ x: c.x, y: c.y, t: 0, gold });
      if (L) L.meter = Math.min(1, L.meter + (gold ? METER.gold : METER.blue));   // lair: diamonds charge the meter, no points
      else {
        const pts = Math.round((gold ? 250 : 50) * levelMult(s.dist) * build.score);
        const ptsN = Math.round((gold ? 250 : 50) * levelMult(s.dist) * rankMult());
        s.coinScore += pts; c.chain.earned += pts; s.normScore += ptsN; c.chain.earnedN += ptsN;
        if (gold) s.floats.push({ x: c.x, y: c.y - 14, t: 0, text: '+' + pts, color: '#ffd23f' });
      }
      c.chain.got++; s.gemsGot = (s.gemsGot | 0) + 1; checkChain(c.chain);
    }
  s.flash = Math.max(0, s.flash - rdt);
  s.score = L ? s.lockedScore : Math.floor(s.distScore) + s.coinScore;

  if (L) updateLair(dt, rdt);
  if (s.hp <= 0) { s.hp = 0; die(); }
}

function finishRun() {
  const s = state, fin = finalScore();
  s.finalScore = fin; s.rank = rankFor(Math.round(s.lockedNorm * (1 - penalty())));
  if (!s.dev) { build.best = Math.max(build.best, fin); localStorage.setItem('fwd-best-' + build.id, build.best); }   // a run that used the dev skip never counts
  mode = 'victory';
}

