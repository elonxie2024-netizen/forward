function drawWorld(s, t) {
  ctx.save();
  if (s.hurt > 0) ctx.translate((Math.random() - .5) * 10 * s.hurt / .35, (Math.random() - .5) * 10 * s.hurt / .35);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, hslc(s.sky.top)); g.addColorStop(1, hslc(s.sky.bot));
  ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);

  // the ground: the previous place fades out under the new one as you cross over
  if (s.prev && s.fade < 1) { drawGround(s, s.prev, 1); drawGround(s, s.biome, s.fade); } else drawGround(s, s.biome, 1);
  drawEdgeProps(s);
  drawAmbient(s);
  drawHazards('Under');
  if (s.biome.dark) { for (const o of s.obstacles) drawObstacle(o, t, 1); drawDark(s); for (const o of s.obstacles) drawObstacle(o, t, 2); }
  else for (const o of s.obstacles) drawObstacle(o, t);

  for (const c of s.coins) {
    const pulse = 1 + 0.2 * Math.sin(t * 6 + c.ph);
    if (c.kind === 'silver') { drawPlus(c.x, c.y, 20 * (1 + 0.05 * Math.sin(t * 5 + c.ph)), 'silver', t, c.ph); continue; }
    if (c.kind === 'heal') { drawPlus(c.x, c.y, 12 * (1 + 0.08 * Math.sin(t * 5 + c.ph)), 'heal', t, c.ph); continue; }
    drawGem(c, t);
  }
  ctx.shadowBlur = 0;
  drawHazards('Over');

  for (const b of s.bursts) {
    const k = b.t / 0.5;
    ctx.strokeStyle = b.big ? `rgba(255,90,120,${1 - k})` : b.gold ? `rgba(255,220,90,${1 - k})` : b.heal ? `rgba(90,255,140,${1 - k})` : b.silver ? `rgba(230,240,255,${1 - k})` : `rgba(170,255,255,${1 - k})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, 8 + k * (b.big || b.gold ? 70 : 40), 0, TAU); ctx.stroke();
  }

  if (!s.over) {
    for (const p of s.trail) {
      const k = 1 - p.t / 0.45;
      ctx.globalAlpha = k * 0.35; ctx.fillStyle = build.glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, s.r * k, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    const blink = s.inv > 0 && Math.floor(s.t * 14) % 2 === 0;   // flicker while recovering
    ctx.globalAlpha = blink ? 0.3 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(s.px + 5, s.py + s.r + 9, s.r * .9, s.r * .32, 0, 0, TAU); ctx.fill();   // shadow below: the ship hovers
    ctx.shadowColor = build.glow; ctx.shadowBlur = 22; ctx.fillStyle = s.flash ? '#fff' : build.core;
    ctx.beginPath(); ctx.arc(s.px, s.py, s.r, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    const og = ctx.createRadialGradient(s.px - s.r * .35, s.py - s.r * .4, s.r * .05, s.px, s.py, s.r);
    og.addColorStop(0, 'rgba(255,255,255,.95)'); og.addColorStop(.35, 'rgba(255,255,255,.12)'); og.addColorStop(1, 'rgba(0,10,40,.45)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(s.px, s.py, s.r, 0, TAU); ctx.fill();               // glossy sphere shading
    ctx.strokeStyle = 'rgba(0,25,55,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.px, s.py, s.r, 0, TAU); ctx.stroke();   // dark rim so it reads on pale ground
    ctx.strokeStyle = build.glow; ctx.globalAlpha *= .8; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(s.px, s.py, s.r + 4 + Math.sin(s.t * 6) * .8, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.restore();

  const gc = GRADE[s.biome.id];
  if (gc) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .3; ctx.fillStyle = gc; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  drawBloom(.3);

  const vg = ctx.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, H * .85);   // darkened edges: depth and focus
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  drawFx();
  if (s.hurt > 0) { ctx.fillStyle = `rgba(255,0,40,${0.3 * s.hurt / .35})`; ctx.fillRect(0, 0, W, H); }
}

function draw() {
  const s = state, t = s.t, L = s.lair;
  if (L) { drawArena(s); if (L.bt) drawBulletTime(s); } else drawWorld(s, t);

  for (const f of s.floats) {
    ctx.globalAlpha = Math.min(1, (1.4 - f.t) * 1.5); ctx.fillStyle = f.color;
    ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(f.text, clamp(f.x, 90, W - 90), f.y);
  }
  ctx.globalAlpha = 1;

  // HUD: score on the left, hearts on the right
  ctx.fillStyle = L ? 'rgba(255,255,255,.6)' : '#fff'; ctx.font = '600 22px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(s.score, 16, 34);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 14px system-ui, sans-serif';
  if (L) ctx.fillText('locked', 16, 54);
  else if (levelMult(s.dist) >= 1.05) ctx.fillText('x' + levelMult(s.dist).toFixed(1), 16, 54);
  for (let i = 0; i < s.maxHp / 2; i++)
    drawHeart(W - 24 - (s.maxHp / 2 - 1 - i) * 28, 27, 22, clamp((s.hp - i * 2) / 2, 0, 1));
  for (let i = 0; i < Math.ceil((s.armor || 0) / 2); i++)                  // armor: golden hearts to the left of the row
    drawHeart(W - 24 - (s.maxHp / 2) * 28 - i * 28, 27, 22, clamp(((s.armor || 0) - i * 2) / 2, 0, 1), '#ffc93c');
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = L ? 0 : 4; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText(L ? s.biome.name : s.chal ? s.biome.name + ' ' + biomePct(s) + '%' + (s.chal.level && s.chal.level.order.length > 1 ? '  ·  ' + (s.bi + 1) + ' of ' + s.chal.level.order.length : '') : s.biome.name + ' ' + biomePct(s) + '%  ·  T' + (s.tier + 1) + '  ·  run ' + runPct(s) + '%', W - 16, 58);
  ctx.shadowBlur = 0;
  drawProgress(s);
  if (L) drawLairHud(s);
  if (s.chal && s.chal.level) drawChalGoal(s);

  // checkpoint countdown: a checkered finish line rolls in, and 3, 2, 1 appears
  if (!s.over && s.rem != null && s.rem < 1100) {
    const ly = s.py - s.rem;
    if (ly > -40 && ly < H) {
      for (let i = 0; i < W / 20; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(i * 20, ly - 10, 20, 10); ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(i * 20, ly, 20, 10); }
    }
  }
  if (!s.over && s.cd > 0) {
    const frac = 1 - ((s.rem / s.speed) % 1 || 1) + 0;         // 0 -> 1 across each second
    ctx.save(); ctx.textAlign = 'center'; ctx.globalAlpha = 0.9 - 0.5 * frac;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 6;
    ctx.font = '600 20px system-ui, sans-serif'; ctx.fillText(s.chal ? 'Finish in' : s.tier === TIERS.length - 1 ? 'Dragon in' : 'Checkpoint in', W / 2, 250);
    ctx.font = '700 ' + Math.round(130 - 30 * frac) + 'px system-ui, sans-serif';
    ctx.strokeText(String(s.cd), W / 2, 360); ctx.fillText(String(s.cd), W / 2, 360);
    ctx.restore();
  }

  // biome banner on entering a new place
  if (s.banner.t < 3 && !s.over) {
    const a = Math.min(1, s.banner.t * 3, (3 - s.banner.t) * 1.5);
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = '600 34px system-ui, sans-serif'; ctx.fillText(s.banner.text, W / 2, 330);
    ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(s.banner.sub, W / 2, 358);
    ctx.globalAlpha = 1;
  }

  if (s.chal && s.chal.card) drawChalCard(s);
  if (s.over && s.chal) drawChalOver(s);
  else if (s.over) {
    ctx.fillStyle = 'rgba(3,4,10,.7)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    const boss = s.deathKind === 'boss';
    drawProgressPanel(s, H / 2 - 150, boss ? 'Run 100%  ·  The Volcano' : 'Run ' + runPct(s) + '%  ·  furthest ' + Math.floor(clamp((s.far || 0) / RUN_LEN, 0, 1) * 99) + '%');
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = '600 36px system-ui, sans-serif';
    ctx.fillText(boss ? 'The dragon wins this round' : 'Sent back', W / 2, H / 2 - 50);
    ctx.font = '19px system-ui, sans-serif';
    if (boss) {
      ctx.fillText('Retry ' + s.bossRetries + '  ·  score penalty -' + Math.round(penalty() * 100) + '%' + (penalty() >= PENALTY_CAP ? ' (max)' : ''), W / 2, H / 2 - 10);
      ctx.fillText('Full hearts. The dragon is whole again.', W / 2, H / 2 + 20);
    } else {
      const cp = s.cp;
      ctx.fillText(cp.tier === 0 ? 'Back to the start' : 'Back to the start of tier ' + (cp.tier + 1), W / 2, H / 2 - 10);
      ctx.fillText('You return with ' + (cp.restartHp / 2) + ' hearts  ·  final score -' + Math.round(penalty() * 100) + '%' + (penalty() >= PENALTY_CAP ? ' (max)' : ''), W / 2, H / 2 + 20);
      const c = s.cause, bn = c && BIOMES[c.biome] ? BIOMES[c.biome].name : '';
      const what = !c ? '' : c.hz ? (HZ[c.hz] && HZ[c.hz].label || c.hz) + ' in ' + bn : c.blk ? (c.blk === 'deadly' ? 'A black block' : c.blk === 'heavy' ? 'A heavy red block' : 'A block') + ' in ' + bn : (c.text || '') + ' in ' + bn;
      if (what) { ctx.fillStyle = '#ffb27a'; ctx.fillText('What got you: ' + what, W / 2, H / 2 + 50); ctx.fillStyle = '#fff'; }
    }
    ctx.fillText(boss ? 'Click or press Space for the briefing' : 'Click or press Space to review the briefing', W / 2, H / 2 + 86);
    if (!s.lair) { const d = DEATH_SWAP; ctx.beginPath(); ctx.roundRect(d.x, d.y, d.w, d.h, 10); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = build.glow; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '600 15px system-ui, sans-serif'; ctx.fillText('Change build', W / 2, d.y + 24); }
  } else if (mode === 'play' && s.t < 3 && !L && s.tier === 0 && s.dist < 3500) {
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.textAlign = 'center'; ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Mouse, A/D or ← → to steer', W / 2, H - 86);
    ctx.fillText('W/↑/left click faster, S/↓/right click slower', W / 2, H - 62);
    ctx.fillText('Red blocks hurt most. Collect whole chains for x2.', W / 2, H - 38);
  }
}

function drawStars(n) { return n >= 1 ? '★'.repeat(n) + '☆'.repeat(TIERS.length - n) : ''; }

function wrapText(text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = test;
  }
  ctx.fillText(line, x, y); return y + lh;
}

// ===== live hazard previews for the briefing: a sandbox copy of the game runs just that hazard, over and over =====
const hzPrev = {};
// The picture first works out a safe way through (the same dice are thrown for the rehearsal and the showing), so the ship you watch does the right thing.
const PV_DT = 1 / 60, PV_W = 352, PV_H = 296, PV_Y = 476;                  // the slice of the game the camera shows
function hzDice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PV_PLANS = (() => {                                                   // ways of flying to try, gentlest first
  const xs = [240, 190, 290, 140, 340, 90, 390, 45, 435], out = [];
  for (const x of xs) out.push({ x1: x, x2: x, at: 9, boost: 1 });
  for (const at of [1.2, 1.8, .7, 2.6, 1.5, 2.1, 3, .4, 3.5]) for (const x1 of xs) for (const x2 of xs) if (x1 !== x2) out.push({ x1, x2, at, boost: 1 });
  for (const at of [1.6, 1.8, 2, 2.2]) for (const gap of [2.3, 1.6]) for (const x1 of xs) for (const x2 of xs) if (x1 !== x2) out.push({ x1, x2, at, at2: at + gap, boost: 1 });   // there and back, for things that strike twice
  for (const boost of [.75, 1.3]) for (const x of xs) out.push({ x1: x, x2: x, at: 9, boost });
  return out;
})();
function hzBegin(p) {                                                       // a fresh sandbox with this showing's dice
  const B = BIOMES[p.biomeId], s = p.sb;
  Object.assign(s, { biome: B, sky: { top: B.sky[0].slice(), bot: B.sky[1].slice() }, prev: null, fade: 1, order: [p.biomeId], bi: 0, tier: Math.min(p.tier, TIERS.length - 1), t: 0, dist: 1000, flareSeen: false,
    haz: [], obstacles: [], coins: [], bursts: [], floats: [], trail: [], fx: newFx(), px: W / 2, py: H - 90, vx: 0, inv: 0, over: false, sandbox: true, sbHit: false, lair: null, hzNext: 1e9, nextSpawn: 1e9 });
  s.segEnd = s.dist + SEG_LEN[s.tier] * .5; s.banner = { text: '', sub: '', t: 99 }; p.age = 0;
  p.dice = hzDice(p.seed);
  const keep = state, real = Math.random; state = s; Math.random = p.dice;
  try { if (p.name === 'quake') for (const lift of [330, 120]) { spawnRow(); for (const o of s.obstacles) o.y += lift; }   // something for the quake to shift
    HZ[p.name].spawn(s, p.tier + .6); const mv = s.haz.filter(h => !h.fixed); if (mv.length) { const shift = 330 - Math.min(...mv.map(h => h.y)); if (shift > 0) for (const h of mv) h.y += shift; } } catch (e) { p.bad = true; } finally { state = keep; Math.random = real; }   // start the hazard just above the picture
}
function hzStep(p) {                                                        // one tick of the sandbox; false once the showing is over
  const s = p.sb, plan = p.plan, keep = state, real = Math.random;
  state = s; Math.random = p.dice;
  try {
    const dt = PV_DT; s.t += dt; const fx = s.fx; s.fx = newFx(); s.speed = 240 * fx.speed * plan.boost; const dy = s.speed * dt; s.dist += dy;
    const target = p.age < .25 ? W / 2 : p.age < plan.at || (plan.at2 && p.age >= plan.at2) ? plan.x1 : plan.x2, x = fx.reverse ? W - target : target;
    s.px = clamp(s.px + clamp((x - s.px) * dt * 7, -300 * dt, 300 * dt) + fx.push * dt, s.r, W - s.r);
    s.trail.push({ x: s.px, y: s.py, t: 0 }); for (const q of s.trail) { q.y += dy; q.t += dt; } s.trail = s.trail.filter(q => q.t < .45);
    for (const o of s.obstacles) o.y += dy; s.obstacles = s.obstacles.filter(o => o.y < H + 10);
    for (const c of s.coins) c.y += dy; s.coins = s.coins.filter(c => c.y < H + 40 && !c.got);
    for (const h of s.haz) {
      const def = HZ[h.type]; if (!h.fixed) h.y += dy; h.age += dt;
      s.curHaz = h.type; if (def && def.update) def.update(h, s, dt, dy); s.curHaz = null;
      if (!h.fixed && h.y > H + h.margin) h.dead = true;
    }
    s.haz = s.haz.filter(h => !h.dead);
    for (const b of s.bursts) b.t += dt; s.bursts = s.bursts.filter(b => b.t < .5); s.floats = [];
    s.hp = s.maxHp; s.inv = 0; s.hurt = 0; s.over = false;
    for (const o of s.obstacles) if (hitsObstacle(o, s.px, s.py, s.r * .8)) s.sbHit = true;
    p.age += dt;
    return !((s.haz.length === 0 && p.age > .8) || p.age > 7);
  } finally { state = keep; Math.random = real; }
}
function hzPreviewFor(biomeId, name, tier) {
  const key = biomeId + ':' + name; let p = hzPrev[key]; if (p) return p;
  const keep = state; reset(); const sb = state; state = keep;                 // a throwaway game state; the real one is untouched
  p = hzPrev[key] = { sb, biomeId, name, tier, age: 0, seen: -1e9, bad: false, seed: 1, plan: PV_PLANS[0], try: 0, ready: false, acc: 0, cam: W / 2, cv: document.createElement('canvas') };
  p.cv.width = W; p.cv.height = H; p.cx = p.cv.getContext('2d');
  return p;
}
function hzRehearse(p, budget) {                                            // tries plans for a few milliseconds a frame until one gets through untouched
  const end = performance.now() + budget;
  while (!p.ready && performance.now() < end) {
    p.plan = PV_PLANS[p.try]; hzBegin(p); while (!p.bad && !p.sb.sbHit && hzStep(p)) {}
    if (!p.sb.sbHit) {                                        // if flying straight on already works there is nothing to show: throw other dice
      if (p.try === 0 && p.seed < 8 && !p.dull) p.seed++; else if (p.try === 0 && !p.dull) { p.dull = true; p.seed = 1; } else p.ready = true;
    }
    else if (++p.try >= PV_PLANS.length) { p.try = 0; if (++p.seed > 4) { p.ready = true; p.plan = PV_PLANS[0]; } }
    if (p.ready) hzBegin(p);
  }
}
function hzTick(p, dt, now) {
  if (p.bad) return;
  if (now - p.seen > 400 && p.ready) hzBegin(p);                             // the picture restarts each time you look at it afresh
  p.seen = now;
  const keepCtx = ctx;
  try {
    if (!p.ready) { hzRehearse(p, 12); return; }
    p.acc = Math.min(.1, p.acc + dt);
    while (p.acc >= PV_DT) { p.acc -= PV_DT; if (!hzStep(p)) { hzBegin(p); p.acc = 0; } }
    const keep = state; state = p.sb; ctx = p.cx; try { draw(); } finally { state = keep; }
  } catch (e) { p.bad = true; } finally { ctx = keepCtx; }
}
const briefPages = cp => cp.order.flatMap(id => (BIOMES[id].haz || []).filter(n => HZ[n]).map(name => ({ id, name })));   // one hazard to a page, big enough to see
function drawBriefing(cp, p) {
  const pages = briefPages(cp), n = pages.length, { id, name } = pages[Math.min(p, n) - 1], B = BIOMES[id], h = HZ[name];
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText('Briefing ' + p + ' of ' + n + '   ·   Tier ' + (cp.tier + 1) + ' ' + drawStars(cp.tier + 1), W / 2, 158);
  ctx.fillStyle = '#fff'; ctx.font = '600 24px system-ui, sans-serif'; ctx.fillText(B.name, W / 2, 188);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '14px system-ui, sans-serif'; ctx.fillText('Teaches: ' + B.skill, W / 2, 210);
  const extra = [B.speed > 1 ? 'faster' : B.speed < 1 ? 'slower' : '', B.steer < 1 ? 'less grip' : '', B.heal > 1 ? 'more hearts' : '', B.chain > 0.8 ? 'long chains' : '', B.mix.pair ? 'tight gaps' : '', B.sweep ? 'sliding blocks' : '', B.dark ? 'dark: only a flashlight' : ''].filter(Boolean);
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText(extra.length ? extra.join('  ·  ') : 'a bit of everything', W / 2, 229);
  const got = state.cause && state.cause.hz === name;
  ctx.fillStyle = '#ffd2a8'; ctx.font = '700 19px system-ui, sans-serif'; ctx.fillText(h.label || name, W / 2, 255);
  const now = performance.now(), pdt = Math.min(.05, (now - (drawBriefing.last || now)) / 1000); drawBriefing.last = now;
  const bx = 20, by = 264, bw = 440, bh = 370, pv = hzPreviewFor(id, name, cp.tier); hzTick(pv, pdt, now);
  ctx.save(); ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.clip();
  if (pv.ready && !pv.bad) {
    const s = pv.sb, near = s.haz.filter(q => q.x !== undefined && !q.fixed && q.x > 0 && q.x < W);   // the camera keeps the ship in view and leans toward the trouble
    let want = s.px; if (near.length) want = (s.px + near.reduce((a, q) => a + q.x, 0) / near.length) / 2;
    pv.cam += (clamp(clamp(want, s.px - PV_W / 2 + 40, s.px + PV_W / 2 - 40), PV_W / 2, W - PV_W / 2) - pv.cam) * Math.min(1, pdt * 4);
    ctx.drawImage(pv.cv, pv.cam - PV_W / 2, PV_Y, PV_W, PV_H, bx, by, bw, bh);
  } else { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(bx, by, bw, bh); }
  ctx.restore(); ctx.strokeStyle = got ? '#ff6b6b' : 'rgba(255,178,122,.6)'; ctx.lineWidth = got ? 3 : 1.5; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.stroke();
  if (got) { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(W / 2 - 75, by + 8, 150, 22); ctx.fillStyle = '#ff8a8a'; ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('got you last time', W / 2, by + 23); }
  ctx.textAlign = 'center'; ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.88)';
  wrapText(h.tip || '', W / 2, 660, W - 48, 20);
  const nx = pages[p]; if (nx && pv.ready) hzRehearse(hzPreviewFor(nx.id, nx.name, cp.tier), 8);          // get the next page's picture ready meanwhile
  for (let i = 0; i <= n; i++) { ctx.fillStyle = i === p ? '#fff' : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(W / 2 + (i - n / 2) * 16, H - 66, 4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Click or press Space to ' + (p >= n ? (cp.tier === 0 ? 'start' : 'continue') : 'see the next hazard'), W / 2, H - 36);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText('← back', W / 2, H - 14);
}
// ================= pause, and the dev biome skip =================
function pauseGame() { if (mode !== 'play' || state.over) return; paused = true; resumeT = 0; mouseFwd = mouseBack = false; for (const k in keys) keys[k] = false; }
function togglePause() {
  if (paused) { if (devOpen) { devOpen = false; return; } paused = false; resumeT = 3; }       // a 3-2-1 before the game moves again
  else if (resumeT > 0) { resumeT = 0; pauseGame(); }
  else pauseGame();
}
addEventListener('blur', () => { if (mode === 'play' && !paused) pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused) pauseGame(); });

const PAUSE_BTNS = [
  { id: 'resume',  label: 'Resume',                 x: W / 2 - 140, y: 300, w: 280, h: 42 },
  { id: 'restart', label: 'Restart from checkpoint', x: W / 2 - 140, y: 354, w: 280, h: 42 },
  { id: 'quit',    label: 'Quit to build select',    x: W / 2 - 140, y: 408, w: 280, h: 42 },
];
function devButtons() {
  const out = [];
  TIERS.forEach((t, ti) => t.pool.forEach((id, i) => out.push({ id, label: BIOMES[id].name, x: 14 + i * 116, y: 150 + ti * 86 + 22, w: 108, h: 36 })));
  out.push({ id: 'lair', label: 'The Volcano', x: W / 2 - 100, y: 150 + 5 * 86 + 22, w: 200, h: 36 });
  return out;
}
function pauseClick(x, y) {
  const inB = b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (devOpen) { const b = devButtons().find(inB); if (b) skipToBiome(b.id); return; }
  const b = PAUSE_BTNS.find(inB); if (!b) return;
  const s = state;
  if (b.id === 'resume') togglePause();
  else if (b.id === 'quit') { paused = false; mode = 'home'; }
  else if (b.id === 'restart') { paused = false; s.deaths++; if (s.lair) s.bossRetries++; else s.falls = (s.falls || 0) + 1; respawn(); }       // counts as a fall, penalty included
}
function skipToBiome(id) {                                // dev only: jump straight into any biome. The run no longer counts for a best score.
  const s = state; s.dev = true; s.chal = null; devOpen = false; paused = false; resumeT = 3; s.over = false; s.wind = false; s.win = false;
  s.hp = s.maxHp; s.armor = 0; s.inv = 2; s.px = W / 2; s.vx = 0; s.trail = [];
  const snap = () => { s.bsp = s.biome.speed || 1; s.boost = 1; s.prev = null; s.fade = 1; s.sky = { top: s.biome.sky[0].slice(), bot: s.biome.sky[1].slice() }; };     // no cross-fade from the old place: it showed the old floor through the new one
  if (id === 'lair') { s.tier = TIERS.length; s.lair = null; enterLair(false); clearField(); snap(); return; }
  const ti = TIERS.findIndex(t => t.pool.includes(id)), rest = TIERS[ti].pool.filter(x => x !== id);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order = [id, ...rest.slice(0, TIERS[ti].pick - 1)];
  s.lair = null; s.py = H - 90; s.vy = 0; s.tier = ti; s.order = order; s.bi = 0;
  s.dist = 4 * SEG_LEN.slice(0, ti).reduce((a, b) => a + b, 0); s.segEnd = s.dist + SEG_LEN[ti];
  s.cp = { tier: ti, dist: s.dist, distScore: s.distScore, coinScore: s.coinScore, normScore: s.normScore, entryHp: s.maxHp, restartHp: restartFor(s.maxHp), order: order.slice() };
  s.nextOrder = ti + 1 < TIERS.length ? pickOrder(ti + 1) : null;
  clearField(); warmFloors(order); setBiome(BIOMES[id]); snap();
}
function drawCountdown() {
  const n = Math.ceil(resumeT); ctx.fillStyle = 'rgba(3,4,10,.35)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '700 120px system-ui, sans-serif'; ctx.fillText(n, W / 2, H / 2 + 40);
  ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText('Get ready', W / 2, H / 2 + 80);
}
function drawPause() {
  const s = state; ctx.fillStyle = 'rgba(3,4,10,.8)'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
  if (devOpen) {
    ctx.fillStyle = '#7dffa0'; ctx.font = '600 26px system-ui, sans-serif'; ctx.fillText('DEV: skip to a biome', W / 2, 70);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '14px system-ui, sans-serif'; ctx.fillText('Click a biome. This run will not count for your best score. Esc to go back.', W / 2, 98);
    TIERS.forEach((t, ti) => { ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText('TIER ' + (ti + 1) + '  ' + drawStars(ti + 1), 16, 150 + ti * 86 + 12); });
    for (const b of devButtons()) {
      const cur = s.biome && s.biome.id === b.id;
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fillStyle = cur ? 'rgba(125,255,160,.22)' : 'rgba(255,255,255,.08)'; ctx.fill();
      ctx.strokeStyle = cur ? '#7dffa0' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText(b.label, b.x + b.w / 2, b.y + 23);
    }
    return;
  }
  drawProgressPanel(s, 160, runLabel(s));
  ctx.fillStyle = '#fff'; ctx.font = '600 38px system-ui, sans-serif'; ctx.fillText('Paused', W / 2, 250);
  for (const b of PAUSE_BTNS) {
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.fillText(b.label, b.x + b.w / 2, b.y + 27);
  }
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText('Esc or P to resume  ·  restarting counts as a fall', W / 2, 474);
  const B = s.biome;
  if (B && B.haz && B.haz.length && !s.lair) {
    ctx.fillStyle = '#ffb27a'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText('HAZARDS IN ' + B.name.toUpperCase(), W / 2, 520);
    let y = 546; ctx.textAlign = 'left';
    for (const n of B.haz) {
      const h = HZ[n]; if (!h) continue;
      ctx.fillStyle = '#ffd2a8'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText(h.label || n, 40, y);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '12px system-ui, sans-serif'; y = wrapText(h.tip || '', 40, y + 16, W - 80, 15) + 8;
    }
  }
}
function drawDebrief() {
  const s = state, cp = s.cp, lair = cp.tier >= TIERS.length;
  if (dCp !== cp) { dCp = cp; dPage = 0; }
  ctx.fillStyle = 'rgba(3,4,10,.82)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillStyle = 'rgba(3,4,10,.97)'; ctx.fillRect(0, 0, W, 112);                 // hides the in-play HUD that shows through the dim
  { const at = cp.tier >= TIERS.length; drawProgressPanel(s, 34, at ? 'Run 100%  ·  The Volcano awaits' : 'Run ' + runPct(s) + '%  ·  ' + (cp.tier === 0 ? 'start' : 'checkpoint ' + cp.tier + ' of ' + (TIERS.length - 1)), at); }
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '600 32px system-ui, sans-serif'; ctx.fillText(cp.tier === 0 ? 'The Starting Line' : 'Checkpoint ' + cp.tier, W / 2, 90);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.fillText(cp.tier === 0 ? build.name + '  ·  ' + build.hearts + ' hearts  ·  honorary checkpoint'
                             : build.name + '  ·  Hearts: ' + (cp.entryHp / 2) + ' out of ' + (s.maxHp / 2) + (cp.entryArmor ? '  ·  Armor lost: ' + (cp.entryArmor / 2) : '') + (s.armor > 0 ? '  ·  Armor: ' + (s.armor / 2) : ''), W / 2, 118);
  if (cp.tier > 0 && cp.tier < TIERS.length) ctx.fillText('If you fall, you return with ' + (cp.restartHp / 2) + ' out of ' + (s.maxHp / 2) + ' hearts', W / 2, 138);

  if (!lair && dPage > 0) { drawBriefing(cp, dPage); return; }
  if (!lair) {
    ctx.fillStyle = '#fff'; ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Debrief: Tier ' + (cp.tier + 1) + '  ' + drawStars(cp.tier + 1), W / 2, 170);
    ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.fillText(TIER_HAZARDS[cp.tier], W / 2, 194);
    cp.order.forEach((id, i) => {
      const B = BIOMES[id], y = 208 + i * 105;                   // four cards, clear of the buttons below
      ctx.beginPath(); ctx.roundRect(40, y, W - 80, 98, 12); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
      // sky swatch so each biome has a face
      ctx.save(); ctx.beginPath(); ctx.roundRect(52, y + 9, 80, 80, 8); ctx.clip();
      ctx.drawImage(floorTex(B.id), 100, 100, 80, 80, 52, y + 9, 80, 80);
      const sw = (previewSprites[B.id] = previewSprites[B.id] || makeSprite(B.id, 44, 44, hashStr(B.id) % 100000 + 3));
      ctx.drawImage(sw, 70 - PAD, y + 27 - PAD); ctx.restore();      // a sample of that place's floor and blocks
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(52, y + 9, 80, 80, 8); ctx.stroke();
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '600 20px system-ui, sans-serif'; ctx.fillText((i + 1) + '.  ' + B.name, 150, y + 28);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '14px system-ui, sans-serif'; ctx.fillText('Teaches: ' + B.skill, 150, y + 50);
      const extra = [B.speed > 1 ? 'faster' : B.speed < 1 ? 'slower' : '', B.steer < 1 ? 'less grip' : '', B.heal > 1 ? 'more hearts' : '', B.chain > 0.8 ? 'long chains' : '', B.mix.pair ? 'tight gaps' : '', B.mix.alt ? 'slalom' : '', B.mix.cluster ? 'clusters' : ''].filter(Boolean);
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText(extra.length ? extra.join(' · ') : 'a bit of everything', 150, y + 69);
      ctx.fillStyle = '#ffb27a'; ctx.fillText('Hazards: ' + (B.haz || []).map(n => HZ[n] && HZ[n].label || n).join(' · '), 150, y + 88);
      ctx.textAlign = 'center';
    });
  } else {
    ctx.fillStyle = '#ff7a4a'; ctx.font = '600 24px system-ui, sans-serif'; ctx.fillText('The Volcano', W / 2, 180);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '16px system-ui, sans-serif';
    let y = 230;
    for (const line of [
      'You enter with full hearts. Your score locks here and decides your rank.',
      'Gems feed the stone you carry. When it is full, the world holds its breath. Strike the heart.',
      'The dragon never says what it means to do. But watch its eyes, its throat, the set of its wings, and the floor beneath you.',
      'Nothing it does is without a way through.',
      'If you fall, its wounds close and the fight begins again. Every fall in the run costs 3% of your final score, up to 30%.',
    ]) y = wrapText(line, W / 2, y, W - 100, 22) + 12;
  }
  if (potionOffered()) {
    const b = POTION_BTN, c = potionCost(), can = potionUseful();
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = can ? 'rgba(255,90,120,.16)' : 'rgba(255,255,255,.04)'; ctx.fill();
    ctx.strokeStyle = can ? '#ff5a78' : 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = can ? '#fff' : 'rgba(255,255,255,.4)'; ctx.font = '600 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(!potionUseful() ? 'Potion (hearts and armor are full)' : 'Buy potion (P):  +' + potionUnits() / 2 + ' hearts' + (s.hp + potionUnits() > s.maxHp ? ' / armor' : '') + '  ·  -' + c.disp + ' pts', W / 2, b.y + 24);
  }
  if (!lair) {                                            // change build at any checkpoint before the lair
    const b = SWAP_BTN; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = build.glow; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(cp.tier === 0 ? 'Pick a different build' : 'Change build', W / 2, b.y + 24);
  }
  ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(lair ? 'Click or press Space to continue' : 'Click or press Space for the hazard briefing', W / 2, H - 50);
}

function drawVictory() {
  const s = state;
  ctx.fillStyle = 'rgba(3,4,10,.8)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066';
  ctx.font = '600 34px system-ui, sans-serif'; ctx.fillText('Dragon defeated', W / 2, 130);
  ctx.fillStyle = '#fff'; ctx.font = '700 150px system-ui, sans-serif';
  ctx.fillText(s.rank, W / 2, 310);
  ctx.font = '600 26px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('Score ' + s.finalScore, W / 2, 370);
  ctx.font = '17px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)';
  const rows = [
    ['Build', build.name],
    ['Locked score', s.lockedScore],
    ['Falls', falls() + (falls() ? '  (-' + Math.round(penalty() * 100) + '%)' : '')],
    ['Deaths', s.deaths],
    ['Time', Math.floor(s.clock / 60) + ':' + String(Math.floor(s.clock % 60)).padStart(2, '0')],
    ['Best with this build', build.best],
  ];
  rows.forEach((r, i) => { ctx.textAlign = 'left'; ctx.fillText(r[0], 120, 430 + i * 32); ctx.textAlign = 'right'; ctx.fillText(String(r[1]), W - 120, 430 + i * 32); });
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Click or press Space for the build menu', W / 2, H - 60);
}

let last = performance.now();
function drawMenu(dt) {
  const s = state;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'hsl(235 60% 6%)'); g.addColorStop(1, 'hsl(275 55% 14%)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const st of s.stars) {
    st.y += 40 * st.z * dt; if (st.y > H) { st.y = 0; st.x = Math.random() * W; }
    ctx.fillStyle = `rgba(255,255,255,${0.2 + st.z * 0.5})`; ctx.fillRect(st.x, st.y, 1 + st.z * 1.5, 2 + st.z * 3);
  }
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = '600 30px system-ui, sans-serif'; ctx.fillText(swapMode ? 'Change your build' : 'Choose your build', W / 2, 52);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.fillText(swapMode ? 'Hearts carry over. Esc keeps your current build' : pendingChal ? (pendingChal.kind === 'daily' ? 'Daily challenge' : pendingChal.kind === 'weekly' ? 'Weekly trial  ·  act ' + (pendingChal.act + 1) : 'Weekly gauntlet') + '  ·  ' + slotLabel(pendingChal.kind, pendingChal.slot) + '  ·  Esc goes back' : 'Click one, or press its number', W / 2, 76);

  BUILDS.forEach((b, i) => {
    const r = cardRect(i), sel = i === menuSel;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = sel ? 'rgba(255,255,255,.11)' : 'rgba(255,255,255,.05)'; ctx.fill();
    ctx.strokeStyle = sel ? b.glow : 'rgba(255,255,255,.14)'; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();

    // body preview, drawn at its real in-game proportions (scaled up) so size differences are visible
    ctx.save(); ctx.shadowColor = b.glow; ctx.shadowBlur = 18; ctx.fillStyle = b.core;
    ctx.beginPath(); ctx.arc(r.x + 46, r.y + r.h / 2, b.r * 1.5, 0, TAU); ctx.fill(); ctx.restore();

    const x = r.x + 92;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff'; ctx.font = '600 19px system-ui, sans-serif'; ctx.fillText((i + 1) + '  ' + b.name, x, r.y + 28);
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText(b.tag, x, r.y + 48);
    ctx.fillStyle = b.glow; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(b.perks.length ? b.perks.join('  ·  ') : 'Baseline stats', x, r.y + 68);
    for (let h = 0; h < b.hearts; h++) drawHeart(x + 8 + h * 18, r.y + 86, 14, 1);
    if (b.best) { ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText('Best ' + b.best, r.x + r.w - 14, r.y + 28); }
  });
}

// After a freeze the picture may be damaged: start the screen clean, repaint the dragon's cached art and pause so nobody dies unseen.
function recover() {
  cv.width = W;                                          // clears every leftover drawing state on the main canvas
  bossArt = shipArt = null;
  const s = state;
  if (s) { if (!Number.isFinite(s.px)) s.px = W / 2; if (!Number.isFinite(s.vx)) s.vx = 0; }
  if (mode === 'play') pauseGame();
}
cv.addEventListener('contextlost', e => e.preventDefault());
cv.addEventListener('contextrestored', recover);
function loop(now) {
  pumpFloors(4);
  const gap = now - last, dt = Math.min(0.05, gap / 1000); last = now;
  if (gap > 700 && mode === 'play') diag = { msg: 'Stalled ' + (gap / 1000).toFixed(1) + 's (froze, then resumed; paused and repaired)', t: now }; if (gap > 700 && mode === 'play') recover();       // diagnostics: shows on screen for a few seconds
  if (mode === 'play' && devArmed && !state.over && !paused) { devArmed = false; devToast = 0; devOpen = true; pauseGame(); }      // typed cheeseburger outside a run: open the grid as soon as play starts
  try {
  if (mode === 'menu') drawMenu(dt);
  else if (mode === 'home') drawHome(dt);
  else if (mode === 'archive') drawArchive(dt);
  else if (mode === 'result') { draw(); drawResult(); }
  else if (mode === 'play') {
    if (paused) { draw(); drawPause(); }
    else if (resumeT > 0) { resumeT -= dt; draw(); drawCountdown(); }
    else { update(dt); draw(); }
  }
  else if (mode === 'debrief') { draw(); drawDebrief(); }
  else { draw(); drawVictory(); }
  } catch (e) {                                          // never freeze on a drawing or update error: say what failed, reset the drawing state, keep going
    console.error(e); diag = { msg: 'Error: ' + (e && e.message) + ' @ ' + String((e && e.stack) || '').split('\n')[1], t: now };
    try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setLineDash([]); } catch (e2) {}
  }
  if (mode !== 'play') { paused = false; resumeT = 0; devOpen = false; }
  if (devToast > 0) { devToast -= dt; ctx.save(); ctx.globalAlpha = Math.min(1, devToast); ctx.textAlign = 'center'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#7dffa0'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(devArmed ? 'DEV ready: the biome grid opens when you start playing' : 'DEV', W / 2, H - 20); ctx.restore(); }
  if (diag && now - diag.t < 9000) { ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(0, H - 44, W, 30); ctx.fillStyle = '#ff7a7a'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(diag.msg.slice(0, 110), 8, H - 25); ctx.restore(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
