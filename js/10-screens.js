// ================= screens for the challenge modes: home, archive, pre-run card, goal HUD, result, death =================
let homeSel = 0, archPage = 0, archTab = 0;
const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const KIND_COL = { daily: '#ffd23f', weekly: '#a77bff', gauntlet: '#ff8a3a' };
const HOME_TILES = [
  { id: 'run',      x: 20,  y: 140, w: 440, h: 92,  col: '#6df' },
  { id: 'daily',    x: 20,  y: 246, w: 216, h: 196, col: KIND_COL.daily },
  { id: 'weekly',   x: 244, y: 246, w: 216, h: 196, col: KIND_COL.weekly },
  { id: 'gauntlet', x: 20,  y: 456, w: 440, h: 104, col: KIND_COL.gauntlet },
  { id: 'archive',  x: 20,  y: 574, w: 216, h: 80,  col: '#9ff' },
  { id: 'skins',    x: 244, y: 574, w: 216, h: 80,  col: '#ff5ccf', off: 'Coming soon' },
];
function drawBackdrop(dt) {
  const s = state, g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'hsl(235 60% 6%)'); g.addColorStop(1, 'hsl(275 55% 14%)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const st of s.stars) { st.y += 40 * st.z * dt; if (st.y > H) { st.y = 0; st.x = Math.random() * W; } ctx.fillStyle = `rgba(255,255,255,${0.2 + st.z * 0.5})`; ctx.fillRect(st.x, st.y, 1 + st.z * 1.5, 2 + st.z * 3); }
}
function drawMedal(x, y, m, r = 7) {                      // a round medal; 0 draws an empty ring
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (m > 0) { ctx.fillStyle = MEDAL_COL[m]; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); }
  else { ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.5; ctx.stroke(); }
}
function wrapLeft(text, x, y, maxW, lh) {                 // left-aligned wrapped text; returns the next free y
  const words = String(text).split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (line && ctx.measureText(t).width > maxW) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; }
  ctx.fillText(line, x, y); return y + lh;
}
function tileText(t, lines) {                             // left-aligned lines that wrap inside the tile
  ctx.textAlign = 'left'; let y = t.y + 34; const maxW = t.w - 34;
  for (const l of lines) { ctx.fillStyle = l.c || 'rgba(255,255,255,.7)'; ctx.font = l.f || '14px system-ui, sans-serif'; y = wrapLeft(l.t, t.x + 18, y, maxW, (l.dy || 24) - 6) + 6; }
}
function slotMedal(kind, slot) {                          // best medal for a slot (a weekly shows its three acts)
  if (kind !== 'weekly') return (save.done[keyOf(kind, slot)] || {}).medal | 0;
  return [0, 1, 2].map(a => (save.done[keyOf('weekly', slot, a)] || {}).medal | 0);
}
const FREEZE_BTN = { x: W - 114, y: 34, w: 96, h: 22 };
function drawHome(dt) {
  drawBackdrop(dt);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '700 44px system-ui, sans-serif'; ctx.fillText('FORWARD', W / 2, 74);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText('a runner that never stops', W / 2, 100);
  ctx.textAlign = 'right'; ctx.fillStyle = '#9ff'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText('Shards  ' + save.shards, W - 20, 28);
  { const sn = streakNow(), fz = save.streak.freezes; ctx.textAlign = 'left'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = sn ? '#ffb24a' : 'rgba(255,255,255,.5)'; ctx.fillText(sn ? 'Streak  ' + sn + (sn === 1 ? ' day' : ' days') : 'No streak yet', 20, 24); ctx.fillStyle = '#8fd4ff'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText('Freezes ' + fz + '/' + MAX_FREEZES + (streakGap() > 0 && sn ? '  ·  ' + streakGap() + ' used next clear' : ''), 20, 41); }
  { const b = FREEZE_BTN, ok = canBuyFreeze(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fillStyle = ok ? 'rgba(143,212,255,.18)' : 'rgba(255,255,255,.05)'; ctx.fill(); ctx.strokeStyle = ok ? '#8fd4ff' : 'rgba(255,255,255,.2)'; ctx.lineWidth = 1; ctx.stroke(); ctx.textAlign = 'center'; ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = ok ? '#8fd4ff' : 'rgba(255,255,255,.35)'; ctx.fillText(save.streak.freezes >= MAX_FREEZES ? 'Freezes full' : 'Buy freeze · ' + FREEZE_PRICE, b.x + b.w / 2, b.y + 15); }
  const hov = HOME_TILES.findIndex(t => mouseX !== null && inRect(t, mouseX, mouseY) && !t.off); if (hov >= 0) homeSel = hov;
  HOME_TILES.forEach((t, i) => {
    const sel = i === homeSel && !t.off;
    ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 14); ctx.fillStyle = t.off ? 'rgba(255,255,255,.03)' : sel ? 'rgba(255,255,255,.11)' : 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = t.off ? 'rgba(255,255,255,.1)' : sel ? t.col : 'rgba(255,255,255,.2)'; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
    ctx.globalAlpha = t.off ? .35 : 1;
    const big = '700 22px system-ui, sans-serif', small = '12px system-ui, sans-serif';
    if (t.id === 'run') tileText(t, [{ t: 'Normal Run', f: '700 26px system-ui, sans-serif', c: '#fff', dy: 28 }, { t: 'Random every time. Five tiers, then the dragon.' }, { t: 'Press 1', f: small, c: t.col }]);
    else if (t.id === 'daily' || t.id === 'weekly') {
      const kind = t.id, slot = slotNow(kind);
      if (!hasData(kind)) { loadData(kind); tileText(t, [{ t: kind === 'daily' ? 'Daily Challenge' : 'Weekly Trial', f: big, c: '#fff', dy: 28 }, { t: 'Loading...' }]); }
      else {
        const sp = pickSlot(kind, slot), m = slotMedal(kind, slot);
        tileText(t, [{ t: kind === 'daily' ? 'Daily Challenge' : 'Weekly Trial', f: big, c: '#fff', dy: 26 }, { t: slotLabel(kind, slot), c: t.col, dy: 22 },
          { t: sp.title, f: '600 15px system-ui, sans-serif', c: '#fff', dy: 26 }, { t: kind === 'daily' ? biomeNames(sp.level) : '3 acts  ·  ' + (sp.acts[0].level.mods || []).map(k => MODS[k].name).join(', '), f: small, dy: 22 }]);
        if (kind === 'weekly') m.forEach((v, a) => drawMedal(t.x + 26 + a * 24, t.y + t.h - 56, v)); else drawMedal(t.x + 26, t.y + t.h - 56, m);
        ctx.fillStyle = t.col; ctx.font = small; ctx.fillText('Press ' + (kind === 'daily' ? 2 : 3), t.x + 18, t.y + t.h - 12);
      }
    } else if (t.id === 'gauntlet') {
      const kind = 'gauntlet', slot = slotNow(kind);
      if (!hasData(kind)) { loadData(kind); tileText(t, [{ t: 'Weekly Gauntlet', f: big, c: '#fff', dy: 28 }, { t: 'Loading...' }]); }
      else {
        const sp = pickSlot(kind, slot), m = slotMedal(kind, slot);
        tileText(t, [{ t: 'Weekly Gauntlet  ·  ' + sp.title, f: big, c: '#fff', dy: 28 }, { t: sp.blurb.split('. ')[0].replace(/\.$/, '') + '.', f: '13px system-ui, sans-serif', dy: 22 }]);
        drawMedal(t.x + 26, t.y + t.h - 22, m); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(slotLabel(kind, slot), t.x + 46, t.y + t.h - 17); ctx.textAlign = 'right'; ctx.fillStyle = t.col; ctx.font = small; ctx.fillText('Press 4', t.x + t.w - 16, t.y + t.h - 17);
      }
    } else if (t.id === 'archive') tileText(t, [{ t: 'Archive', f: big, c: '#fff', dy: 28 }, { t: 'Every past challenge. Press 5', f: '13px system-ui, sans-serif' }]);
    else tileText(t, [{ t: 'Skins', f: big, c: '#fff', dy: 28 }, { t: 'Look only, never gameplay', f: '13px system-ui, sans-serif' }]);
    ctx.globalAlpha = 1;
    if (t.off) { ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText(t.off, t.x + t.w - 14, t.y + 24); }
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Dailies change at midnight UTC, weeklies on Sunday. Progress is saved in this browser.', W / 2, 682);
}

// ---------- archive ----------
const ARCH_ROWS = 7, ARCH_Y = 172, ARCH_H = 64, ARCH_BACK = { x: W / 2 - 60, y: H - 64, w: 120, h: 38 };
const archRow = i => ({ x: 20, y: ARCH_Y + i * (ARCH_H + 6), w: W - 40, h: ARCH_H });
const archTabRect = i => ({ x: 20 + i * 148, y: 108, w: 144, h: 34 });
const archKind = () => KINDS[archTab];
const archSlots = () => { const kind = archKind(), n = slotNow(kind), a = []; for (let d = n; d >= 0; d--) a.push(d); return a; };
function drawArchive(dt) {
  drawBackdrop(dt); const kind = archKind(); if (!hasData(kind)) loadData(kind);
  const slots = archSlots(), pages = Math.max(1, Math.ceil(slots.length / ARCH_ROWS)); archPage = clamp(archPage, 0, pages - 1);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 30px system-ui, sans-serif'; ctx.fillText('Archive', W / 2, 52);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText('Every one is the same level for everyone, every time.', W / 2, 78);
  KINDS.forEach((k, i) => { const r = archTabRect(i), on = i === archTab; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 9); ctx.fillStyle = on ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.05)'; ctx.fill(); ctx.strokeStyle = on ? KIND_COL[k] : 'rgba(255,255,255,.2)'; ctx.lineWidth = on ? 2 : 1; ctx.stroke();
    ctx.fillStyle = on ? '#fff' : 'rgba(255,255,255,.6)'; ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(k === 'daily' ? 'Daily' : k === 'weekly' ? 'Weekly' : 'Gauntlet', r.x + r.w / 2, r.y + 22); });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText('Page ' + (archPage + 1) + ' of ' + pages + '   (arrow keys or mouse wheel)', W / 2, 162);
  if (!hasData(kind)) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '15px system-ui, sans-serif'; ctx.fillText('Loading...', W / 2, 300); }
  else slots.slice(archPage * ARCH_ROWS, archPage * ARCH_ROWS + ARCH_ROWS).forEach((slot, i) => {
    const r = archRow(i), sp = pickSlot(kind, slot), hov = mouseX !== null && inRect(r, mouseX, mouseY), live = slot === slotNow(kind), m = slotMedal(kind, slot);
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fillStyle = hov ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.05)'; ctx.fill();
    ctx.strokeStyle = live ? KIND_COL[kind] : 'rgba(255,255,255,.15)'; ctx.lineWidth = live ? 2 : 1; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.fillText((live ? 'Now  ' : '') + slotLabel(kind, slot), r.x + 16, r.y + 24);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText(sp.title, r.x + 16, r.y + 44);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText(kind === 'weekly' ? '3 acts' : biomeNames(sp.level), r.x + 16, r.y + 60);
    if (kind === 'weekly') m.forEach((v, a) => drawMedal(r.x + r.w - 76 + a * 24, r.y + 33, v, 8)); else drawMedal(r.x + r.w - 32, r.y + 33, m, 10);
  });
  const b = ARCH_BACK; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 15px system-ui, sans-serif'; ctx.fillText('Back', W / 2, b.y + 24);
}

// ---------- the card before a challenge, the goal while you play, and the screens after ----------
function goalTexts(sp) {                                  // the thresholds as text, for the card and the result
  const t = thrOf(sp), g = goalOf(sp), u = sp.goal.type === 'time' ? 's' : '', cmp = g.low ? '≤' : '≥';
  return t.map(v => cmp + ' ' + (sp.goal.type === 'time' ? v.toFixed(1) : v) + u);
}
function drawChalCard(s) {
  const c = s.chal, sp = c.spec, B = s.biome, t = thrOf(sp);
  ctx.fillStyle = 'rgba(3,4,10,.78)'; ctx.fillRect(0, 0, W, H);
  const x = 30, y = 120, w = W - 60, h = 540; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fillStyle = 'rgba(12,14,28,.94)'; ctx.fill(); ctx.strokeStyle = KIND_COL[c.kind]; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = KIND_COL[c.kind]; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText((c.kind === 'daily' ? 'DAILY CHALLENGE' : c.kind === 'weekly' ? 'WEEKLY TRIAL  ·  ACT ' + (c.act + 1) + ' OF 3' : 'WEEKLY GAUNTLET') + '  ·  ' + slotLabel(c.kind, c.slot).toUpperCase(), W / 2, y + 30);
  ctx.fillStyle = '#fff'; ctx.font = '700 24px system-ui, sans-serif'; wrapCenter(sp.title, W / 2, y + 66, w - 40, 28);
  // the place: a sample of its floor and blocks
  const px = W / 2 - 46, py = y + 112; ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, 92, 92, 10); ctx.clip();
  ctx.drawImage(floorTex(B.id), 100, 100, 92, 92, px, py, 92, 92); const sw = (previewSprites[B.id] = previewSprites[B.id] || makeSprite(B.id, 44, 44, hashStr(B.id) % 100000 + 3)); ctx.drawImage(sw, px + 46 - 22 - PAD, py + 46 - 22 - PAD); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(px, py, 92, 92, 10); ctx.stroke();
  ctx.fillStyle = '#fff';
  if (c.level.order.length > 1) { const nm = biomeNames(c.level).split(" · "); ctx.font = "600 13px system-ui, sans-serif"; ctx.fillText(nm.slice(0, 2).join("  ·  "), W / 2, py + 114); ctx.fillText(nm.slice(2).join("  ·  "), W / 2, py + 132); }
  else { ctx.font = '600 17px system-ui, sans-serif'; ctx.fillText(B.name, W / 2, py + 118); }
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '12px system-ui, sans-serif'; { const ws = sp.blurb.split(' '); let l1 = '', l2 = ''; for (const w of ws) { if (ctx.measureText(l1 + ' ' + w).width < 380 && !l2) l1 += (l1 ? ' ' : '') + w; else l2 += (l2 ? ' ' : '') + w; } ctx.fillText(l1, W / 2, py + 152); if (l2) ctx.fillText(l2, W / 2, py + 168); }
  // the goal and its medals
  let yy = py + 196; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText('YOUR GOAL', W / 2, yy);
  ctx.fillStyle = '#fff'; ctx.font = '600 19px system-ui, sans-serif'; ctx.fillText(goalOf(sp).word + (goalOf(sp).low ? ': as few as you can' : ': as many as you can'), W / 2, yy + 26);
  const tx = goalTexts(sp); [1, 2, 3].forEach((m, i) => { const cx = x + 76 + i * 114; drawMedal(cx, yy + 62, m, 11); ctx.fillStyle = '#fff'; ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tx[i], cx, yy + 92); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '11px system-ui, sans-serif'; ctx.fillText(MEDAL_NAMES[m], cx, yy + 108); });
  yy += 140;
  if (c.mods.length) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText('RULES', W / 2, yy); yy += 22; for (const k of c.mods) { ctx.fillStyle = '#ffb27a'; ctx.font = '600 15px system-ui, sans-serif'; ctx.fillText(MODS[k].name, W / 2, yy); ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText(MODS[k].text, W / 2, yy + 19); yy += 44; } }
  if (c.level.cps) { ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.font = '13px system-ui, sans-serif'; ctx.fillText('A fall sends you back to the start of the zone, and costs 3% of your score.', W / 2, y + h - 62); }
  ctx.fillStyle = '#fff'; ctx.font = '600 17px system-ui, sans-serif'; ctx.fillText('Click or press Space to begin', W / 2, y + h - 28);
}
function wrapCenter(text, cx, y, maxW, lh) { ctx.textAlign = 'center'; const words = String(text).split(' '); let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (line && ctx.measureText(t).width > maxW) { ctx.fillText(line, cx, y); y += lh; line = w; } else line = t; } ctx.fillText(line, cx, y); return y + lh; }
function drawChalGoal(s) {                                // one small line under the progress bar while playing
  const c = s.chal, sp = c.spec; if (!sp || !sp.goal || s.over || c.card) return;
  const g = goalOf(sp), v = g.value(s), t = thrOf(sp), live = g.low && sp.goal.type === 'time' ? s.clock : v;
  const txt = g.word + ' ' + (sp.goal.type === 'time' ? v.toFixed(1) + 's' : v);
  ctx.save(); ctx.textAlign = 'center'; ctx.font = '600 14px system-ui, sans-serif'; const tw = ctx.measureText(txt).width;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2 - 52, 82, tw + 104, 24, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, 99);
  for (let i = 0; i < 3; i++) { const ok = g.low ? live <= t[i] : live >= t[i]; drawMedal(W / 2 + tw / 2 + 14 + i * 16, 94, ok ? i + 1 : 0, 5); }
  ctx.restore();
}
function drawChalProgress(s) {                            // top bar inside a challenge: one segment per biome
  const c = s.chal, n = c.level.order.length, y = 67, h = 10, x0 = 8, gap = 3, w = (W - 16 - gap * (n - 1)) / n, accent = (s.biome.amb && s.biome.amb.color) || '#fff';
  ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, y - 3, W, h + 6);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (w + gap), f = clamp((s.dist - c.dist0 - i * c.segLen) / c.segLen, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = i === s.bi ? accent : 'rgba(255,255,255,.75)'; ctx.fillRect(x, y, w * f, h);
  }
}
const RES_BTNS = () => { const c = state.chal, next = c.kind === 'weekly' && c.act < 2 && c.result && c.result.cleared; return next ? [{ id: 'menu', t: 'Menu', w: 130 }, { id: 'again', t: 'Retry act', w: 130 }, { id: 'next', t: 'Next act', w: 130 }] : [{ id: 'menu', t: 'Menu', w: 190 }, { id: 'again', t: 'Play again', w: 190 }]; };
function resBtnRects() { const b = RES_BTNS(), tot = b.reduce((a, x) => a + x.w, 0) + (b.length - 1) * 14; let x = (W - tot) / 2; return b.map(q => { const r = { id: q.id, t: q.t, x, y: H - 120, w: q.w, h: 46 }; x += q.w + 14; return r; }); }
function drawResult() {
  const s = state, c = s.chal, r = c.result || {}, sp = c.spec, g = goalOf(sp);
  ctx.fillStyle = 'rgba(3,4,10,.84)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = r.cleared ? '#ffe066' : '#ff9a7a'; ctx.font = '600 32px system-ui, sans-serif'; ctx.fillText(r.cleared ? (c.kind === 'weekly' && r.weeklyDone ? 'Weekly trial complete' : 'Challenge cleared') : 'Not quite', W / 2, 96);
  ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.font = '15px system-ui, sans-serif'; ctx.fillText(sp.title + (c.kind === 'weekly' ? '  ·  act ' + (c.act + 1) + ' of 3' : ''), W / 2, 124);
  drawMedal(W / 2, 190, r.medal, 40);
  ctx.fillStyle = '#fff'; ctx.font = '700 46px system-ui, sans-serif'; ctx.fillText(fmtVal(sp, r.value), W / 2, 288); ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = r.medal ? MEDAL_COL[r.medal] : 'rgba(255,255,255,.55)'; ctx.fillText(MEDAL_NAMES[r.medal] + (r.medal > r.pm && r.pm ? '  (up from ' + MEDAL_NAMES[r.pm] + ')' : ''), W / 2, 312);
  const tx = goalTexts(sp); [1, 2, 3].forEach((m, i) => { const cx = W / 2 - 100 + i * 100; drawMedal(cx, 346, m, 8); ctx.fillStyle = r.medal >= m ? '#fff' : 'rgba(255,255,255,.45)'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tx[i], cx, 374); });
  const rows = [['Build', build.name], ['Time', Math.floor(c.time / 60) + ':' + String(Math.floor(c.time % 60)).padStart(2, '0')], ['Attempt', c.attempt]];
  if (c.level.cps) rows.push(['Falls', (s.falls | 0) + ((s.falls | 0) ? '  (-' + Math.round(penalty() * 100) + '% score)' : '')]);
  rows.push(['Shards earned', '+' + r.reward]); rows.push(['Streak', r.streak ? r.streak + (r.streak === 1 ? ' day' : ' days') + (r.streakUp ? '  (extended)' : '') : 'none']); rows.push(['Freezes', r.freezes + ' of ' + MAX_FREEZES + (r.froze ? '  (used ' + r.froze + ')' : '')]);
  ctx.font = '16px system-ui, sans-serif'; rows.forEach((q, i) => { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.textAlign = 'left'; ctx.fillText(q[0], 100, 424 + i * 30); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(String(q[1]), W - 100, 424 + i * 30); });
  for (const b of resBtnRects()) { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.stroke(); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.fillText(b.t, b.x + b.w / 2, b.y + 29); }
}
function drawChalOver(s) {                                // the death screen inside a challenge
  const c = s.chal, zone = !!(c.level && c.level.cps), pct = Math.floor(clamp((s.dist - c.dist0) / c.len, 0, 1) * 100);
  ctx.fillStyle = 'rgba(3,4,10,.72)'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '600 36px system-ui, sans-serif'; ctx.fillText('Sent back', W / 2, H / 2 - 50);
  ctx.font = '19px system-ui, sans-serif'; ctx.fillText('You reached ' + pct + '% of the level  ·  attempt ' + c.attempt, W / 2, H / 2 - 10);
  const k = s.cause, bn = k && BIOMES[k.biome] ? BIOMES[k.biome].name : '';
  const what = !k ? '' : k.hz ? (HZ[k.hz] && HZ[k.hz].label || k.hz) + ' in ' + bn : k.blk ? (k.blk === 'deadly' ? 'A black block' : k.blk === 'heavy' ? 'A heavy red block' : 'A block') + ' in ' + bn : (k.text || '') + ' in ' + bn;
  if (what) { ctx.fillStyle = '#ffb27a'; ctx.fillText('What got you: ' + what, W / 2, H / 2 + 22); ctx.fillStyle = '#fff'; }
  ctx.fillText(zone ? 'Back to the start of this zone, with half your hearts.' : 'Same level, same layout, full hearts.', W / 2, H / 2 + 56);
  if (zone) { ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.font = '15px system-ui, sans-serif'; ctx.fillText('Falls so far: ' + ((s.falls | 0) + 1) + '  ·  each costs 3% of your score (at most 30%)', W / 2, H / 2 + 84); }
  ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui, sans-serif'; ctx.fillText('Click or press Space to retry  ·  Esc for the menu', W / 2, H - 50);
}

// ---------- input for those screens (the normal modes keep their own handlers) ----------
function homeAction(id) {
  if (id === 'run') { pendingChal = null; swapMode = false; menuSel = BUILDS.indexOf(build); mode = 'menu'; }
  else if (id === 'daily' || id === 'weekly' || id === 'gauntlet') { if (hasData(id)) chooseChallenge(id, slotNow(id), 0); else loadData(id); }
  else if (id === 'archive') { mode = 'archive'; archPage = 0; archTab = 0; }
}
function chooseChallenge(kind, slot, act) {
  if (kind === 'weekly' && act === undefined) act = 0;
  pendingChal = { kind, slot, act: act | 0 }; swapMode = false; menuSel = BUILDS.indexOf(build); mode = 'menu';
}
function firstOpenAct(slot) { for (let a = 0; a < 3; a++) if (!((save.done[keyOf('weekly', slot, a)] || {}).medal > 0)) return a; return 0; }
function modesKey(k) {                                    // returns true if it handled the key
  if (mode === 'home') {
    const on = HOME_TILES.map((t, i) => t.off ? -1 : i).filter(i => i >= 0), ids = { 1: 'run', 2: 'daily', 3: 'weekly', 4: 'gauntlet', 5: 'archive' };
    if (ids[k]) homeAction(ids[k]);
    else if (k === 'f' || k === 'F') buyFreeze();
    else if (k === 'ArrowDown' || k === 's' || k === 'ArrowRight' || k === 'd') homeSel = on[(on.indexOf(homeSel) + 1) % on.length];
    else if (k === 'ArrowUp' || k === 'w' || k === 'ArrowLeft' || k === 'a') homeSel = on[(on.indexOf(homeSel) + on.length - 1) % on.length];
    else if (k === ' ' || k === 'Enter') homeAction(HOME_TILES[homeSel].id);
    return true;
  }
  if (mode === 'archive') {
    if (k === 'Escape' || k === 'Backspace') mode = 'home'; else if (k === 'ArrowRight' || k === 'ArrowDown') archPage++; else if (k === 'ArrowLeft' || k === 'ArrowUp') archPage = Math.max(0, archPage - 1);
    else if (k === '1' || k === '2' || k === '3') { archTab = +k - 1; archPage = 0; } else if (k === 'Tab') { archTab = (archTab + 1) % 3; archPage = 0; }
    return true;
  }
  if (mode === 'result') {
    const c = state.chal, can = c.kind === 'weekly' && c.act < 2 && c.result && c.result.cleared;
    if (k === ' ' || k === 'Enter') { if (can) startChallenge(c.kind, c.slot, c.act + 1); else mode = 'home'; } else if (k === 'Escape') mode = 'home'; else if (k === 'r') startChallenge(c.kind, c.slot, c.act);
    return true;
  }
  return false;
}
function modesClick(x, y) {
  if (mode === 'home') { if (inRect(FREEZE_BTN, x, y)) { buyFreeze(); return; } const t = HOME_TILES.find(t => !t.off && inRect(t, x, y)); if (t) homeAction(t.id); }
  else if (mode === 'archive') {
    if (inRect(ARCH_BACK, x, y)) { mode = 'home'; return; }
    KINDS.forEach((k, i) => { if (inRect(archTabRect(i), x, y)) { archTab = i; archPage = 0; } });
    const kind = archKind(); if (!hasData(kind)) return;
    archSlots().slice(archPage * ARCH_ROWS, archPage * ARCH_ROWS + ARCH_ROWS).forEach((slot, i) => { if (inRect(archRow(i), x, y)) chooseChallenge(kind, slot, kind === 'weekly' ? firstOpenAct(slot) : 0); });
  } else if (mode === 'result') {
    const c = state.chal, b = resBtnRects().find(b => inRect(b, x, y)); if (!b) return;
    if (b.id === 'menu') mode = 'home'; else if (b.id === 'again') startChallenge(c.kind, c.slot, c.act); else if (b.id === 'next') startChallenge(c.kind, c.slot, c.act + 1);
  }
}
cv.addEventListener('wheel', e => { if (mode === 'archive') { archPage = Math.max(0, archPage + (e.deltaY > 0 ? 1 : -1)); e.preventDefault(); } }, { passive: false });
