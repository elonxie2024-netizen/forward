// Pre-painted art lives in ordinary memory: a graphics-process reset (a freeze and white flash) cannot wipe it.
{ const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) { return get.call(this, type, this.id === 'c' ? o : Object.assign({ willReadFrequently: true }, o)); }; }
const cv = document.getElementById('c'); let ctx = cv.getContext('2d');   // ctx is swapped briefly while sprites are painted offscreen
const W = cv.width, H = cv.height, TAU = Math.PI * 2, CELL = 40;

let state, keys = {}, mouseX = null, mouseY = 0, aimX = W / 2, aimY = 150;
let diag = null;
let paused = false, resumeT = 0, devOpen = false, typed = '', devArmed = false, devToast = 0;       // pause, the resume countdown, the dev biome menu, and the last keys typed
let mode = 'home', menuSel = 0;      // 'menu' build select | 'play' | 'debrief' checkpoint screen | 'victory'

// ================= tuning =================
const SEG_LEN = [8800, 9900, 11000, 12100, 13200];   // distance per biome, grows each tier
const GOLD_RATE = 0.01;                    // 1% of diamonds are gold (worth more points)
const HEAL_RATE = 0.01;                    // green half-heart pluses and silver pluses: 1% per diamond slot each
const SILVER_SPEED = 0.7;                  // silver plus runs forward at this fraction of your speed (when first seen)
const LONG_CHAIN_RATE = 0.05;              // default chance a chain is a rare extra-long one
const SECOND_WIND_IMMUNITY = 2.5;
const HIT_GRACE = 0.15;                     // extra seconds of protection after any hit, on top of the build's own
// boss
const BOSS_HITS = 5;                       // successful shots to win
const BT_TIME = 3, BT_SLOW = 0.1;          // bullet time: real seconds to aim, and the world's speed during it
const R_HIT = 60, R_PERFECT = 22;          // weak-spot hit zone / perfect zone (px) before any wounds: both shrink with the stone
const METER = { blue: 0.022, gold: 0.065, chain: 0.05, hit: -0.08, heavy: -0.15, miss: 0.5 };   // about twenty seconds of decent play per charge; a miss costs half
const PENALTY_PER_RETRY = 0.03, PENALTY_CAP = 0.30;   // every fall (back to a checkpoint, or a boss retry) costs % of the final score, capped
const rankMult = () => (1 + build.score) / 2;          // ranks count half of a build's multiplier: risk is rewarded without deciding the rank by itself
// rank thresholds on the rank score (half the build multiplier, see rankMult). Provisional: tune once real runs exist.
const RANKS = [['S', 147000], ['A', 117000], ['B', 91000], ['C', 66000], ['D', 0]];

// ================= biomes =================
// sky = [top, bottom] as [h,s,l]; blk = normal block colour; skin = how blocks are decorated.
// mix = weights for normal rows; gap = row spacing multiplier; speed/steer multiply; chain/long = diamond chain odds; heal = pluses multiplier.
const BIOMES = {
  forest:    { name: 'Forest',    skill: 'Reading gaps',            sky: [[140,35,12],[130,38,18]],  blk: [28,40,33],  skin: 'wood',  amb: { kind: 'leaf',   color: '#7fbf6a' }, mix: { piece: .5, slab: .2, pillar: .3 }, small: .3 },
  orchard:   { name: 'Orchard',   skill: 'Diamond chains',          sky: [[100,40,22],[92,42,28]],    blk: [32,50,40],  skin: 'crate', amb: { kind: 'leaf',   color: '#ffc2d9' }, mix: { piece: .5, slab: .2, pillar: .3 }, gap: 1.5, chain: .95, long: .2 },
  meadow:    { name: 'Meadow',    skill: 'Speed control',           sky: [[95,45,28],[100,48,34]], blk: [48,55,40],  skin: 'hay',   amb: { kind: 'dot',    color: '#fff6b0' }, mix: { piece: .5, slab: .2, pillar: .3 }, gap: 1.6, speed: 1.15 },
  beach:     { name: 'Beach',     skill: 'Steering along walls',    sky: [[42,50,54],[40,55,60]],  blk: [25,12,42],  skin: 'rock',  amb: { kind: 'dot',    color: '#cfeeff' }, mix: { slab: .6, piece: .25, pillar: .15 } },
  mountains: { name: 'Mountains', skill: 'Tight corridors',         sky: [[215,10,26],[220,10,32]],  blk: [215,14,38], skin: 'rock',  amb: { kind: 'snow',   color: '#ffffff' }, mix: { pair: .3, slab: .25, piece: .3, pillar: .15 } },
  desert:    { name: 'Desert',    skill: 'Reacting to clusters',    sky: [[38,55,48],[34,58,54]],   blk: [18,50,38],  skin: 'rock',  amb: { kind: 'dot',    color: '#f0c987' }, mix: { cluster: .35, piece: .35, pillar: .3 } },
  swamp:     { name: 'Swamp',     skill: 'Staying alive, slowly',   sky: [[150,28,10],[110,25,16]],  blk: [85,25,26],  skin: 'wood',  amb: { kind: 'bubble', color: '#9be37a' }, mix: { piece: .5, pillar: .3, slab: .2 }, gap: .8, speed: .85, heal: 2 },
  city:      { name: 'City',      skill: 'Weaving left and right',  sky: [[220,8,22],[220,8,26]],  blk: [225,12,32], skin: 'brick', amb: { kind: 'dot',    color: '#ffd27a' }, mix: { alt: .6, piece: .25, pillar: .15 } },
  ocean:     { name: 'Ocean',     skill: 'Reading fast',            sky: [[210,75,26],[205,70,34]],  blk: [190,40,42], skin: 'ice',   amb: { kind: 'bubble', color: '#bfeaff' }, mix: { piece: .5, slab: .2, pillar: .3 }, speed: 1.2 },
  arctic:    { name: 'Arctic',    skill: 'Steering with glide',     sky: [[200,40,52],[200,45,60]], blk: [195,50,52], skin: 'ice',   amb: { kind: 'snow',   color: '#ffffff' }, mix: { slab: .35, piece: .35, pillar: .3 }, steer: .7 },
  storm:     { name: 'Storm',     skill: 'Dense fields',            sky: [[215,40,12],[220,35,18]],  blk: [240,14,26], skin: 'rock',  amb: { kind: 'rain',   color: '#8fb4ff' }, mix: { piece: .5, pair: .15, pillar: .35 }, gap: 1.1, speed: 1.1 },
  cave:      { name: 'Cave',      skill: 'Tight, dark going',       sky: [[270,20,8],[275,18,13]],   blk: [275,20,28], skin: 'rock',  amb: { kind: 'dot',    color: '#c9a0ff' }, mix: { pair: .25, piece: .4, pillar: .35 }, gap: .85 },
  moon:      { name: 'The Moon',  skill: 'Floaty steering',         sky: [[220,4,34],[220,4,40]],   blk: [220,5,56],  skin: 'rock',  amb: { kind: 'dot',    color: '#ffffff' }, mix: { slab: .35, piece: .35, pillar: .3 }, steer: .8 },
  space:     { name: 'Deep Space',skill: 'Everything at once',      sky: [[262,50,3],[280,45,8]],   blk: [15,12,32],  skin: 'rock',  amb: { kind: 'dot',    color: '#e0d8ff' }, mix: { piece: .35, pair: .2, alt: .15, cluster: .15, pillar: .15 }, gap: .75, speed: 1.1 },
  jungle:    { name: 'Jungle',    skill: 'Weaving through growth',   sky: [[150,55,12],[140,55,18]],  amb: { kind: 'leaf',   color: '#6fe08a' }, mix: { piece: .35, cluster: .25, alt: .2, pillar: .2 }, gap: .85, speed: 1.08, small: .3 },
  ruins:     { name: 'Ancient Ruins', skill: 'Gates and corridors',  sky: [[38,25,30],[36,28,36]],    amb: { kind: 'dot',    color: '#ffe9a8' }, mix: { pair: .35, slab: .2, pillar: .3, piece: .15 }, gap: .9 },
  factory:   { name: 'Factory',   skill: 'Moving machinery',         sky: [[215,12,20],[215,14,26]],  amb: { kind: 'dot',    color: '#ffb35c' }, mix: { piece: .3, alt: .25, pair: .2, cluster: .15, pillar: .1 }, gap: .85, sweep: .25 },
  abyss:     { name: 'The Abyss', skill: 'Danger in the dark',       sky: [[220,70,5],[225,70,9]],    amb: { kind: 'bubble', color: '#6fe9ff' }, mix: { piece: .4, pair: .2, cluster: .2, pillar: .2 }, gap: .8, speed: .92, steer: .9, dark: .5 },
  grid:      { name: 'The Grid',  skill: 'Pure precision',           sky: [[250,60,8],[260,60,12]],   amb: { kind: 'dot',    color: '#ff5fd2' }, mix: { pair: .25, alt: .25, piece: .25, cluster: .15, pillar: .1 }, gap: .72, speed: 1.15, sweep: .2 },
  ashlands:  { name: 'The Ashlands', skill: 'Scorched ground',       sky: [[10,15,10],[12,20,14]],    amb: { kind: 'ember',  color: '#ff8a3a' }, mix: { cluster: .3, pillar: .3, pair: .2, piece: .2 }, gap: .75, speed: 1.1 },
  lair:      { name: 'The Volcano', skill: 'Fill the meter, aim true', sky: [[8,45,8],[10,55,13]],  amb: { kind: 'ember',  color: '#ff7a2a' } },
};
for (const k in BIOMES) BIOMES[k].id = k;
const TIERS = [
  { pool: ['forest', 'orchard', 'meadow', 'beach'], pick: 4 },
  { pool: ['mountains', 'desert', 'swamp', 'city'], pick: 4 },
  { pool: ['jungle', 'ocean', 'arctic', 'ruins'],   pick: 4 },
  { pool: ['storm', 'cave', 'factory', 'abyss'],    pick: 4 },
  { pool: ['moon', 'space', 'grid', 'ashlands'],    pick: 4 },
];
const TIER_HAZARDS = ['Normal blocks', 'Heavy red blocks appear', 'Black deadly blocks, sliding blocks', 'Dense fields, faster, in the dark', 'Everything, relentless'];
// Difficulty is continuous: 0 at the start, 5 at the end of tier 5. It climbs inside every biome, not just between tiers.
function diffNow() {
  const s = state;
  if (s.chal && s.chal.dif) return s.chal.dif[0] + (s.chal.dif[1] - s.chal.dif[0]) * clamp((s.dist - s.chal.dist0) / s.chal.len, 0, 1);     // a challenge sets its own climb
  const len = SEG_LEN[Math.min(s.tier, TIERS.length - 1)], within = clamp(1 - (s.segEnd - s.dist) / len, 0, 1);
  return .92 * Math.min(TIERS.length, s.tier + (s.bi + within) / s.order.length);   // eased ramp: the last tier should be as playable as the first
}
const pHeavyAt = d => d < 0.4 ? 0 : Math.min(0.3, 0.041 * d + 0.007 * d * d);
const pDeadlyAt = d => d < 1.3 ? 0 : Math.min(0.08, 0.014 * (d - 1.3));
const pSpecialAt = d => Math.min(.24, .07 + .035 * d);
// Armor: golden half-hearts earned by healing when already full. They soak hits first and are lost at the next checkpoint.
const MAX_ARMOR = 4;
function takeHit(units) { const s = state; s.hits = (s.hits | 0) + 1; const a = Math.min(s.armor || 0, units); s.armor = (s.armor || 0) - a; s.hp -= units - a; }
function healBy(units, x, y, label, color) {
  const s = state, room = s.maxHp - s.hp, heal = Math.min(units, room), over = units - heal, arm = Math.min(over, MAX_ARMOR - (s.armor || 0));
  s.hp += heal; s.armor = (s.armor || 0) + arm;
  const onlyArmor = arm > 0 && heal === 0;
  s.floats.push({ x, y: y - 14, t: 0, text: onlyArmor ? "+" + (arm === 1 ? "½" : arm / 2) + " armor" : label, color: onlyArmor ? "#ffd84a" : color });
}
const pSweepAt =d => d < 2.2 ? 0 : Math.min(0.2, 0.05 + 0.04 * (d - 2.2));
const rowBaseAt = d => Math.max(208, 356 - 32 * d);       // 356 down to 208
const pairGapAt = d => Math.max(112, 180 - 14 * d);       // 180 down to 112

function pickOrder(ti) {
  const a = TIERS[ti].pool.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, TIERS[ti].pick);
}

// ================= builds =================
//  r body radius (hitbox)   hearts max hearts   steer sideways agility   speed forward speed
//  score all points         magnet extra pickup reach (px)               inv seconds of immunity after a hit
const BUILDS = [
  { id: 'balanced', name: 'Balanced', tag: 'No tricks. A good place to learn.',
    r: 12, hearts: 5, steer: 1, speed: 1, score: 1, magnet: 0, inv: 1.1, core: '#bff', glow: '#6df', perks: [] },
  { id: 'tank', name: 'Tank', tag: 'Big target, big heart.',
    r: 17, hearts: 6, steer: 0.8, speed: 0.95, score: 1, magnet: 0, inv: 1.1, core: '#ffdcae', glow: '#ff9a3c',
    perks: ['+1 heart', 'Bigger hitbox', 'Sluggish steering'] },
  { id: 'needle', name: 'Needle', tag: 'Slip through anything. Just don\'t get hit.',
    r: 8, hearts: 4, steer: 1.25, speed: 1, score: 1, magnet: 0, inv: 1.1, core: '#e6d6ff', glow: '#a77bff',
    perks: ['Tiny hitbox', 'Sharp steering', '-1 heart'] },
  { id: 'cannon', name: 'Glass Cannon', tag: 'Fast, fragile, rich.',
    r: 7, hearts: 3, steer: 1.6, speed: 1.2, score: 1.6, magnet: 0, inv: 1.1, core: '#ffd0f0', glow: '#ff5ccf',
    perks: ['x1.6 score', '+20% speed', 'Razor steering', '-2 hearts'] },
  { id: 'collector', name: 'Collector', tag: 'Pickups drift into reach.',
    r: 12, hearts: 4, steer: 0.95, speed: 1, score: 1, magnet: 26, inv: 1.1, core: '#e4ffc2', glow: '#a6ff4d',
    perks: ['Wide pickup range', '-1 heart'] },
  { id: 'ghost', name: 'Ghost', tag: 'Take a hit, then slip away.',
    r: 12, hearts: 4, steer: 1, speed: 0.92, score: 0.85, magnet: 0, inv: 2.2, core: '#f2f2ff', glow: '#9aa3c7',
    perks: ['Long recovery after hits', 'Slower', 'x0.85 score', '-1 heart'] },
];
for (const b of BUILDS) b.best = +localStorage.getItem('fwd-best-' + b.id) || 0;
let build = BUILDS[0];

// ================= run state =================
function reset() {
  const order = pickOrder(0), B = BIOMES[order[0]];
  state = {
    px: W / 2, py: H - 90, r: build.r,
    speed: 190, boost: 1, bsp: 1, ts: 1, vx: 0, dist: 0, distScore: 0, coinScore: 0, score: 0, lockedScore: 0,
    obstacles: [], coins: [], trail: [], bursts: [], floats: [], haz: [], fx: { push: 0, speed: 1, reverse: false, grip: 1, slick: 0, blind: 0, dark: 0, tint: null }, hzNext: 900,
    hp: build.hearts * 2, maxHp: build.hearts * 2, armor: 0, inv: 0, hurt: 0,    // hp in half-hearts
    stars: Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.2 + Math.random() * 0.8 })),
    nextSpawn: 0, over: false, deathKind: null, t: 0, clock: 0, flash: 0,
    // progression
    tier: 0, order, bi: 0, biome: B, segEnd: SEG_LEN[0], clusterLeft: 0, altSide: 0,
    cp: { tier: 0, dist: 0, distScore: 0, coinScore: 0, entryHp: build.hearts * 2, restartHp: build.hearts * 2, order: order.slice() },
    wind: false, deaths: 0, bossRetries: 0, lair: null, win: false, winT: 0,
    sky: { top: B.sky[0].slice(), bot: B.sky[1].slice() }, prev: null, fade: 1, normScore: 0, lockedNorm: 0,
    banner: { text: B.name, sub: B.skill, t: 0 },
  };
}
reset();

function showBanner(text, sub) { state.banner = { text, sub, t: 0 }; }
function clearField() { const s = state; s.obstacles = []; s.coins = []; s.haz = []; s.hzNext = 700; s.nextSpawn = 60; s.clusterLeft = 0; if (s.lair) { s.lair.atk = null; s.lair.bt = null; } }
// Every run opens at an honorary checkpoint: pick a build, read the debrief for tier 1, then go.

// --- menu geometry ---
const cardRect = i => ({ x: 20, y: 96 + i * 112, w: W - 40, h: 104 });
function cardAt(x, y) {
  for (let i = 0; i < BUILDS.length; i++) { const r = cardRect(i); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; }
  return -1;
}
// At later checkpoints the debrief offers the build menu again (hearts carry over).
let swapMode = false;
function startBuild(i) { build = BUILDS[i]; menuSel = i; swapMode = false; if (pendingChal) { const p = pendingChal; pendingChal = null; startChallenge(p.kind, p.slot, p.act); return; } reset(); mode = 'debrief'; warmFloors(state.order); }
function openSwap() { swapMode = true; menuSel = BUILDS.indexOf(build); mode = 'menu'; }
function pickBuild(i) {
  if (!swapMode || state.cp.tier === 0) { startBuild(i); return; }   // at the starting line, a new pick is just a fresh start
  const s = state, b = BUILDS[i];
  swapMode = false; menuSel = i; build = b;
  s.r = b.r; s.maxHp = b.hearts * 2; s.hp = Math.min(s.hp, s.maxHp);
  if (s.cp.fell) { s.hp = Math.max(s.hp, minHp()); s.cp.restartHp = s.hp; }      // swapping after a fall must not halve your hearts a second time
  else { s.cp.entryHp = s.hp; s.cp.restartHp = restartFor(s.hp); }
  mode = 'debrief';
}
const SWAP_BTN = { x: W / 2 - 120, y: H - 112, w: 240, h: 38 };
const DEATH_SWAP = { x: W / 2 - 110, y: H / 2 + 98, w: 220, h: 36 };
const minHp = () => 2 * Math.ceil(state.maxHp / 4);                // half your max hearts, rounded up to a whole heart (in half-heart units)
const restartFor = hp => Math.min(state.maxHp, Math.max(minHp(), Math.ceil(hp / 2)));
const POTION_BTN = { x: W / 2 - 170, y: H - 160, w: 340, h: 38 };
// The checkpoint screen is a short briefing: page 0 is the overview, then one page per biome with every hazard explained.
let dPage = 0, dCp = null;
function advanceDebrief() {
  const s = state, cp = s.cp;
  if (s.retryLair) { s.retryLair = false; dPage = 0; mode = 'play'; enterLair(true); return; }
  if (cp.tier >= TIERS.length || dPage >= briefPages(cp).length) { dPage = 0; continueFromDebrief(); } else dPage++;
}
// Health potions, as many as you like at a checkpoint (not the starting line, not the lair, where you enter at full hearts). It costs a slice of your score.
const potionCost = () => { const s = state; return { disp: Math.floor((s.distScore + s.coinScore) * .07), norm: Math.floor(s.normScore * .07) }; };
const potionUnits = () => 2 + 2 * state.cp.tier;      // half hearts: 2 hearts before tier 2, then a full heart more per tier (5 before tier 5)
const potionUseful = () => state.hp < state.maxHp || (state.armor || 0) < MAX_ARMOR;
const potionOffered = () => mode === 'debrief' && dPage === 0 && state.cp.tier >= 1 && state.cp.tier < TIERS.length;
function buyPotion() {
  const s = state, cp = s.cp;
  if (!potionOffered() || !potionUseful()) return;
  const c = potionCost(); cp.potion = (cp.potion || 0) + 1;
  const n = potionUnits(), heal = Math.min(n, s.maxHp - s.hp), arm = Math.min(n - heal, MAX_ARMOR - (s.armor || 0));   // what does not fit as hearts becomes armor
  s.coinScore -= c.disp; s.normScore -= c.norm; s.hp += heal; s.armor = (s.armor || 0) + arm;
  cp.coinScore = s.coinScore; cp.normScore = s.normScore; cp.entryHp = s.hp;
  cp.restartHp = restartFor(s.hp);
}

// ================= input =================
function canvasPos(e) {
  const b = cv.getBoundingClientRect();
  return [(e.clientX - b.left) * (W / b.width), (e.clientY - b.top) * (H / b.height)];
}
cv.addEventListener('mousemove', e => {
  if (mode === 'play' && (paused || resumeT > 0)) return;       // the mouse cannot reposition the ship while paused
  [mouseX, mouseY] = canvasPos(e); aimX = mouseX; aimY = mouseY;
  if (mode === 'menu') { const i = cardAt(mouseX, mouseY); if (i >= 0) menuSel = i; }
});
const inBT = () => mode === 'play' && state.lair && state.lair.bt;
function closeCard() { if (state.lair.cardT > 0.35) { state.lair.card = false; showBanner('The Volcano', ''); } }   // a moment's grace, so the click that got you here does not skip it
addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys[k] = true;
  if (k.length === 1) { typed = (typed + k).slice(-12); if (typed === 'cheeseburger') { typed = ''; if (mode === 'play' && !state.over) { devOpen = true; pauseGame(); return; } devArmed = true; devToast = 4; } }
  if (mode === 'play' && !state.over && (k === 'Escape' || k === 'p')) { togglePause(); e.preventDefault(); return; }
  if (mode === 'play' && (paused || resumeT > 0)) { e.preventDefault(); return; }
  if (modesKey(k)) { e.preventDefault(); return; }
  if (mode === 'menu') {
    if (/^[1-9]$/.test(k) && BUILDS[k - 1]) pickBuild(k - 1);
    else if (k === 'ArrowUp' || k === 'w') menuSel = (menuSel + BUILDS.length - 1) % BUILDS.length;
    else if (k === 'ArrowDown' || k === 's') menuSel = (menuSel + 1) % BUILDS.length;
    else if (k === ' ' || k === 'Enter') pickBuild(menuSel);
    else if (k === 'Escape' && swapMode) { swapMode = false; mode = 'debrief'; }          // keep the current build
    else if (k === 'Escape') { pendingChal = null; mode = 'home'; }
  } else if (mode === 'debrief') {
    if (k === ' ' || k === 'Enter') advanceDebrief();
    else if (k === 'ArrowLeft' || k === 'Backspace') dPage = Math.max(0, dPage - 1);
    else if (k === 'ArrowRight') advanceDebrief();
    else if (k === 'p') buyPotion();
    else if (k === 'Escape' && state.cp.tier === 0) mode = 'menu';
  } else if (mode === 'victory') {
    if (k === ' ' || k === 'Enter' || k === 'Escape') mode = 'home';
  } else {
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd' || (state.lair && (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's'))) mouseX = null;
    if (state.chal && state.chal.card) { if (k === ' ' || k === 'Enter') closeChalCard(); }
    else if (state.lair && state.lair.card) { if (k === ' ' || k === 'Enter') closeCard(); }
    else if (inBT() && (k === ' ' || k === 'Enter')) fireShot();
    else if (state.over) {
      if (k === ' ' || k === 'Enter') respawn();                 // continue
      else if (k === 'Escape') mode = 'home';       // back to the main menu
    }
  }
  if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
});
addEventListener('keyup', e => keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false);
// left click = faster (like ↑), right click = slower (like ↓). In bullet time, left click fires.
let mouseFwd = false, mouseBack = false;
cv.addEventListener('mousedown', e => {
  if (mode === 'play' && (paused || resumeT > 0)) { if (paused) pauseClick(...canvasPos(e)); return; }
  if (mode === 'home' || mode === 'archive' || mode === 'result') { modesClick(...canvasPos(e)); return; }
  if (mode === 'menu') { const [x, y] = canvasPos(e); const i = cardAt(x, y); if (i >= 0) pickBuild(i); return; }
  if (mode === 'debrief') {
    const [x, y] = canvasPos(e), b = SWAP_BTN, pb = POTION_BTN;
    if (potionOffered() && x >= pb.x && x <= pb.x + pb.w && y >= pb.y && y <= pb.y + pb.h) { buyPotion(); return; }
    if (dPage === 0 && state.cp.tier < TIERS.length && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) openSwap(); else advanceDebrief();
    return;
  }
  if (mode === 'victory') { mode = 'home'; return; }
  if (state.over) { const [x, y] = canvasPos(e), d = DEATH_SWAP; if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h && !state.lair && !state.chal) { respawn(); openSwap(); } else respawn(); return; }   // swap builds at the checkpoint, never a fresh run
  if (state.chal && state.chal.card) { closeChalCard(); return; }
  if (state.lair && state.lair.card) { closeCard(); return; }
  if (inBT()) { if (e.button === 0) fireShot(); return; }
  if (e.button === 0) mouseFwd = true;
  if (e.button === 2) mouseBack = true;
});
addEventListener('mouseup', e => {
  if (e.button === 0) mouseFwd = false;
  if (e.button === 2) mouseBack = false;
});
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { mouseFwd = mouseBack = false; });

