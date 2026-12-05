// Prototype: working the soil on a phone held upright. Two ways to compare:
//   1 "escolher e pintar": tap a tile, pick the action in its bubble, then paint tiles; a paper strip shows what is in
//     hand and "Pronto" ends it.
//   2 "arrastar da bolha": tap a tile, press a bubble and slide over the tiles in one gesture; lift to end.
//   3 "os dois": slide from a bubble works as 2; a plain tap on a bubble holds the tool and paints as 1.
// Art from asset-atelier (icons, paper, wood, pieces, fonts). Ground tiles, crops and the farmer are placeholders.
{
// ---------- constants ----------
const CANVAS_W = 540, CANVAS_H = 960;
const WORLD_PX = 3, HUD_PX = 2;                       // canvas px per world art px / per HUD art px
const VIEW_W = CANVAS_W / WORLD_PX, VIEW_H = CANVAS_H / WORLD_PX;   // 180 x 320 world art px
const HUD_W = CANVAS_W / HUD_PX, HUD_H = CANVAS_H / HUD_PX;         // 270 x 480 HUD art px
const TW = 32, TH = 16, MAP_N = 30;                     // iso tile and map size in tiles
const EDGE_DEPTH = 6;                                   // the earth side under the map's front edges
const WALK_SPEED = 70, WORK_TIME = 0.28;                // art px/s, s per tile
const STAGE_TIME = 5, WET_TIME = 25;                    // demo seconds per growth stage while wet; wet duration
const ENERGY_MAX = 100, REGEN_EVERY = 2;                // +1 energy every 2 s
const CAN_MAX = 10;
const COST = {arar: 2, plantar: 1, regar: 1, colher: 0};
const SEEDS = {milho: {label: 'Milho', icon: 'semente', fruit: '#e0b840', count: 12},
               tomate: {label: 'Tomate', icon: 'fruta', fruit: '#c0473a', count: 8}};
const TOOL = {arar: {icon: 'enxada', label: 'Arar', hand: 'Enxada', tiered: true}, regar: {icon: 'regador', label: 'Regar', hand: 'Regador', tiered: true},
              andar: {icon: 'andar', label: 'Andar'}, plantar: {icon: 'broto', label: 'Plantar'}, colher: {icon: 'cesta', label: 'Colher', hand: 'Cesta'}, encher: {icon: 'balde-agua', label: 'Encher regador'}};
const C = {grass: ['#8a9a48', '#86964a', '#8e9e4c'], flower: ['#f8d2aa', '#b88cc0'], soilDry: '#9a6640', furDry: '#7f5032',
           soilWet: '#5f3826', furWet: '#4a2a1c', edgeL: '#6e3f28', edgeR: '#55301f', line: '#30140f', paper: '#f8d2aa',
           leaf: '#587040', leafLit: '#7a9450', dust: '#c8a070', water: '#5a9ac8', seed: '#e8d8a0', void: '#000'};
const PAN_SLOP = 8;                                     // HUD px a finger moves before the ground drag pans the camera
const BUBBLE = 24, ARC_R = 36, LABEL_H = 12, DOUBLE_TAP = 0.32, TAP_SLOP = 6;

// ---------- canvas and art ----------
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const worldCv = Object.assign(document.createElement('canvas'), {width: VIEW_W, height: VIEW_H}), w = worldCv.getContext('2d');
const shadowCv = Object.assign(document.createElement('canvas'), {width: VIEW_W, height: VIEW_H}), sh = shadowCv.getContext('2d');
const hudCv = Object.assign(document.createElement('canvas'), {width: HUD_W, height: HUD_H}), h = hudCv.getContext('2d');
for (const g of [ctx, w, sh, h]) g.imageSmoothingEnabled = false;
const IMG = {};
const IMAGES = ['icones', 'fonte-hud', 'fonte-rotulo', 'barra', 'botao-lado', 'botao-baixo', 'faixa', 'pronto', 'bolha', 'bolha-grande', 'etiqueta',
  ...['arvore', 'poco', 'pinheiro', 'arbusto', 'cerca', 'barril', 'caixote', 'casa-pedra'].flatMap((p) => [p, p + '_sombra'])];
const load = (n) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(IMG[n] = i); i.src = 'img/' + n + '.png'; });

function fitCanvas() {
  const st = cv.parentElement.getBoundingClientRect(), k = Math.min(st.width / CANVAS_W, st.height / CANVAS_H);
  cv.style.width = Math.floor(CANVAS_W * k) + 'px'; cv.style.height = Math.floor(CANVAS_H * k) + 'px';
}
addEventListener('resize', fitCanvas);

// ---------- drawing helpers (HUD art px) ----------
function icon(g, id, cx, cy) { const p = ATLAS.icons[id]; if (p) g.drawImage(IMG.icones, p[0], p[1], 16, 16, Math.round(cx - 8), Math.round(cy - 8), 16, 16); }
function textWidth(font, s) { const f = ATLAS.fonts[font]; let x = 0; for (const ch of s) x += (f.chars[ch] || f.chars[' '] || [0, 0, 0, 0, 0, 0, 4])[6]; return x; }
function text(g, font, s, x, cy, align = 'left') {
  const f = ATLAS.fonts[font], img = IMG[font === 'hud' ? 'fonte-hud' : 'fonte-rotulo'];
  let pen = Math.round(align === 'center' ? x - textWidth(font, s) / 2 : align === 'right' ? x - textWidth(font, s) : x);
  const base = Math.round(cy + 3.5);
  for (const ch of s) { const c = f.chars[ch]; if (!c) { pen += 4; continue; } g.drawImage(img, c[0], c[1], c[2], c[3], pen + c[4], base + c[5], c[2], c[3]); pen += c[6]; }
}
function paperLabel(g, s, cx, cy) {   // a paper tag drawn as a 9-slice of the atelier's label
  const tw = textWidth('rotulo', s) + 8, x = Math.round(cx - tw / 2), y = Math.round(cy - LABEL_H / 2), e = IMG.etiqueta, m = 4;
  g.drawImage(e, 0, 0, m, 12, x, y, m, 12); g.drawImage(e, m, 0, e.width - 2 * m, 12, x + m, y, tw - 2 * m, 12); g.drawImage(e, e.width - m, 0, m, 12, x + tw - m, y, m, 12);
  text(g, 'rotulo', s, cx, cy, 'center');
}

// ---------- world model ----------
const tiles = [];
const hash = (a, b) => { let x = (a * 374761393 + b * 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
for (let r = 0; r < MAP_N; r++) for (let c = 0; c < MAP_N; c++) tiles.push({c, r, kind: 'grama', seed: null, stage: 0, grow: 0, wetUntil: 0, hop: 0, blocked: false});
const tile = (c, r) => (c >= 0 && r >= 0 && c < MAP_N && r < MAP_N ? tiles[r * MAP_N + c] : null);
const tileCenter = (c, r) => ({x: (c - r) * TW / 2, y: (c + r) * TH / 2 + TH / 2});
function tileAt(x, y) { const u = x / (TW / 2), v = y / (TH / 2); return tile(Math.floor((u + v) / 2), Math.floor((v - u) / 2)); }
const PROPS = [
  {p: 'casa-pedra', c: 3, r: 3, block: [1, 1, 4, 4]}, {p: 'barril', c: 5, r: 1, block: [5, 1, 5, 1]}, {p: 'caixote', c: 6, r: 1, block: [6, 1, 6, 1]},
  {p: 'poco', c: 12, r: 5, block: [11, 4, 12, 5], action: 'encher'}, {p: 'arvore', c: 16, r: 13, block: [16, 13, 16, 13]},
  {p: 'pinheiro', c: 2, r: 12, block: [2, 12, 2, 12]}, {p: 'pinheiro', c: 16, r: 3, block: [16, 3, 16, 3]}, {p: 'arbusto', c: 9, r: 14, block: [9, 14, 9, 14]},
  {p: 'cerca', c: 7, r: 4, block: [7, 4, 7, 4]}, {p: 'cerca', c: 8, r: 4, block: [8, 4, 8, 4]}];
for (const pr of PROPS) { const [c0, r0, c1, r1] = pr.block; for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const t = tile(c, r); t.blocked = true; t.prop = pr; } }
// a small field already started, so planting and watering can be tried at once
for (let r = 7; r <= 9; r++) for (let c = 7; c <= 10; c++) Object.assign(tile(c, r), {kind: 'arada'});

const start = tileCenter(8, 6);
const player = {x: start.x, y: start.y, tx: start.x, ty: start.y, dir: 1, work: 0, bob: 0};
const cam = {x: start.x, y: start.y - 30, follow: true};
const CAM_BOUNDS = {x0: -MAP_N * TW / 2, x1: MAP_N * TW / 2, y0: 0, y1: MAP_N * TH};   // the camera centre stays over the map
function panBy(dx, dy) {   // HUD px moved by the fingers -> the world moves with them
  cam.follow = false;
  cam.x = Math.min(CAM_BOUNDS.x1, Math.max(CAM_BOUNDS.x0, cam.x - dx * HUD_PX / WORLD_PX));
  cam.y = Math.min(CAM_BOUNDS.y1, Math.max(CAM_BOUNDS.y0, cam.y - dy * HUD_PX / WORLD_PX));
}
const state = {mode: 3, tier: 1, energy: 64, can: 6, reis: 1340, bag: 0, bagBump: 0, seeds: {milho: SEEDS.milho.count, tomate: SEEDS.tomate.count},
  queue: [], current: null, bubbles: null, paint: null, drag: null, toast: '', toastT: 0, fx: [], flyers: [], time: 0, regen: 0,
  lastTap: {t: -9, tile: null}, finger: null};

// ---------- actions ----------
function actionsFor(t) {
  if (!t) return [];
  if (t.prop) return t.prop.action ? [t.prop.action] : [];
  if (t.kind === 'grama') return ['andar', 'arar'];   // walking first on empty ground (owner's call)
  const list = [];
  if (t.seed && t.stage >= 3) return ['colher'];
  if (!t.seed) list.push('plantar');
  if (state.time >= t.wetUntil) list.push('regar');
  return list;
}
const pending = (key) => state.queue.reduce((s, q) => s + key(q), 0) + (state.current ? key(state.current) : 0);
function canDo(tool, seed, t) {
  if (!t || t.blocked || state.queue.some((q) => q.t === t) || state.current?.t === t) return false;
  if (state.energy - pending((q) => COST[q.tool] || 0) < (COST[tool] || 0)) return 'energia';
  if (tool === 'arar') return t.kind === 'grama';
  if (tool === 'plantar') return t.kind === 'arada' && !t.seed && (state.seeds[seed] - pending((q) => (q.seed === seed ? 1 : 0)) > 0 || 'sementes');
  if (tool === 'regar') return t.kind === 'arada' && state.time >= t.wetUntil && (t.seed ? t.stage < 3 : true) && (state.can - pending((q) => (q.tool === 'regar' ? 1 : 0)) > 0 || 'agua');
  if (tool === 'colher') return t.seed && t.stage >= 3;
  return false;
}
const WHY = {energia: 'Sem energia para mais', sementes: 'Acabaram as sementes', agua: 'Regador vazio: encha no poço'};
function enqueue(tool, seed, t) {
  const brush = TOOL[tool]?.tiered && state.tier === 3 ? [-1, 0, 1] : [0];
  let added = 0;
  for (const dr of brush) for (const dc of brush) {
    const tt = tile(t.c + dc, t.r + dr), ok = canDo(tool, seed, tt);
    if (ok === true) { state.queue.push({tool, seed, t: tt}); tt.hop = 0.12; added++; }
    else if (typeof ok === 'string' && dc === 0 && dr === 0) toast(WHY[ok]);
  }
  if (added) { buzz(6); sound('mark'); }
}
function doNow(tool) {   // a one-off action that is not on a tile (fill the can at the well)
  if (tool === 'encher') { walkTo(tileCenter(12, 6)); state.queue.push({tool: 'encher', t: tile(12, 6)}); }
}

// ---------- effects ----------
function toast(s) { state.toast = s; state.toastT = 1.8; }
function buzz(ms) { try { navigator.vibrate?.(ms); } catch (e) { /* not on this device */ } }
let audio = null;
function sound(kind) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const a = audio, t0 = a.currentTime, g = a.createGain(); g.connect(a.destination);
    const tone = (f, d, type = 'square', v = 0.05) => { const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 0.7, t0 + d); o.connect(g); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d); o.start(t0); o.stop(t0 + d); };
    const noise = (d, f, v = 0.12) => { const b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length); const s = a.createBufferSource(), fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; s.buffer = b; s.connect(fl); fl.connect(g); g.gain.setValueAtTime(v, t0); s.start(t0); };
    ({mark: () => tone(880, 0.05, 'triangle', 0.03), arar: () => noise(0.12, 900), plantar: () => tone(520, 0.08, 'triangle', 0.06),
      regar: () => noise(0.25, 2400, 0.06), colher: () => { tone(660, 0.08, 'triangle', 0.05); setTimeout(() => sound('mark'), 70); },
      encher: () => noise(0.4, 1800, 0.07), pop: () => tone(700, 0.04, 'sine', 0.04)})[kind]?.();
  } catch (e) { /* audio not available */ }
}
function burst(x, y, color, n, up = 30) { for (let i = 0; i < n; i++) state.fx.push({x, y, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * up - 10, life: 0.5 + Math.random() * 0.3, color}); }

// ---------- player and work ----------
function walkTo(p) { player.tx = p.x; player.ty = p.y; cam.follow = true; }
function stepWork(dt) {
  if (!state.current && state.queue.length) {   // nearest queued tile next, so painting order does not matter
    let best = 0, bd = 1e9;
    state.queue.forEach((q, i) => { const p = tileCenter(q.t.c, q.t.r), d = Math.hypot(p.x - player.x, p.y + 6 - player.y); if (d < bd) { bd = d; best = i; } });
    state.current = state.queue.splice(best, 1)[0]; state.current.work = 0;
    const p = tileCenter(state.current.t.c, state.current.t.r); player.tx = p.x + (state.current.tool === 'encher' ? 0 : -6); player.ty = p.y + 6;   // keeps a panned camera where it is
  }
  const q = state.current; if (!q) return;
  const d = Math.hypot(player.tx - player.x, player.ty - player.y);
  if (d > 1) return;
  q.work += dt; player.work = q.work;
  if (q.work < WORK_TIME) return;
  apply(q); state.current = null; player.work = 0;
}
function apply(q) {
  const t = q.t, p = tileCenter(t.c, t.r);
  state.energy -= COST[q.tool] || 0;
  t.hop = 0.18; buzz(10); sound(q.tool);
  if (q.tool === 'arar') { t.kind = 'arada'; burst(p.x, p.y, C.dust, 8); }
  if (q.tool === 'plantar') { t.seed = q.seed; t.stage = 0; t.grow = 0; state.seeds[q.seed]--; state.fx.push({x: player.x, y: player.y - 8, tx: p.x, ty: p.y, t: 0, seedArc: true}); }
  if (q.tool === 'regar') { t.wetUntil = state.time + WET_TIME; state.can--; burst(p.x, p.y - 2, C.water, 10, 20); }
  if (q.tool === 'colher') { state.flyers.push({id: SEEDS[t.seed].icon, from: worldToHud(p.x, p.y - 6), t: 0}); t.seed = null; t.stage = 0; t.grow = 0; burst(p.x, p.y, C.leafLit, 6); }
  if (q.tool === 'encher') { state.can = CAN_MAX; burst(player.x, player.y - 10, C.water, 14); toast('Regador cheio'); }
}

// ---------- coordinates ----------
const viewX0 = () => Math.round(cam.x - VIEW_W / 2), viewY0 = () => Math.round(cam.y - VIEW_H / 2);
function worldToHud(x, y) { return {x: (x - viewX0()) * WORLD_PX / HUD_PX, y: (y - viewY0()) * WORLD_PX / HUD_PX}; }
function hudToWorld(x, y) { return {x: x * HUD_PX / WORLD_PX + viewX0(), y: y * HUD_PX / WORLD_PX + viewY0()}; }

// ---------- HUD layout (HUD art px) ----------
const MENU = [['bolsa', 'Bolsa'], ['carta', 'Cartas'], ['mapa', 'Mapa'], ['amigos', 'Amigos']];
function menuRects() {
  if (state.mode === 3 && state.paint) return [];   // the strip takes the bottom while painting
  if (state.mode !== 1) return MENU.map((m, i) => ({id: m[0], label: m[1], x: 6 + i * 66, y: HUD_H - 6 - 32, w: 60, h: 32, img: 'botao-baixo'}));
  return MENU.map((m, i) => ({id: m[0], label: m[1], x: HUD_W - 46, y: 38 + i * 40, w: 40, h: 36, img: 'botao-lado'}));
}
const stripRect = () => ({x: 6, y: HUD_H - 6 - 38, w: 258, h: 38});
const doneRect = () => ({x: 6 + 258 - 8 - 50, y: HUD_H - 6 - 38 + 8, w: 50, h: 22});
const inRect = (p, r) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;

function openBubbles(t) {
  const acts = actionsFor(t);
  if (!acts.length) { state.bubbles = null; const p = tileCenter(t.c, t.r); if (!t.blocked) walkTo({x: p.x, y: p.y + 4}); return; }
  const p = tileCenter(t.c, t.r), a = worldToHud(p.x, p.y - (t.prop ? 30 : 4));
  state.bubbles = {t, items: arc(acts.map((id) => ({tool: id, icon: TOOL[id].icon, label: TOOL[id].label})), a.x, a.y - 22), born: state.time};
  sound('pop');
}
function arc(items, cx, cy) {
  // neighbours sit far enough apart for both bubbles and their paper labels
  const need = Math.max(BUBBLE + 6, ...items.map((it) => textWidth('rotulo', it.label) + 8 + 4));
  const n = items.length, span = Math.min(Math.PI, 2 * Math.asin(Math.min(1, need / (2 * ARC_R)))) * (n - 1);
  return items.map((it, i) => { const ang = -Math.PI / 2 - span / 2 + (n > 1 ? span * i / (n - 1) : 0);
    return {...it, x: Math.round(Math.min(HUD_W - 20, Math.max(20, cx + (n > 1 ? Math.cos(ang) * ARC_R : 0)))), y: Math.round(Math.max(60, cy + (n > 1 ? Math.sin(ang) * ARC_R + 10 : 0)))}; });
}
function openSeeds(t, from) {
  const items = Object.entries(SEEDS).map(([id, s]) => ({tool: 'plantar', seed: id, icon: s.icon, label: s.label + ' ' + state.seeds[id]}));
  state.bubbles = {t, items: arc(items, from.x, from.y), born: state.time, seeds: true}; sound('pop');
}
const bubbleAt = (p) => state.bubbles?.items.find((b) => Math.hypot(p.x - b.x, p.y - b.y) <= BUBBLE / 2 + 3);

// ---------- input ----------
function hudPoint(e) { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) / r.width * HUD_W, y: (e.clientY - r.top) / r.height * HUD_H}; }
function worldTileAt(p) { const q = hudToWorld(p.x, p.y); return tileAt(q.x, q.y); }

const pointers = new Map();
const centroid = () => { let x = 0, y = 0; for (const p of pointers.values()) { x += p.x; y += p.y; } return {x: x / pointers.size, y: y / pointers.size}; };
function cancelGesture() { state.drag = null; state.pressBubble = null; state.pick = null; state.pressTile = null; state.finger = null; }
cv.addEventListener('pointerdown', (e) => {
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
  const p = hudPoint(e); pointers.set(e.pointerId, p);
  if (pointers.size >= 2) { cancelGesture(); state.pan = {at: centroid(), two: true}; return; }   // two fingers: camera
  state.finger = {...p, down: {...p}, moved: false};
  if (state.paint) {
    if (inRect(p, doneRect())) { state.paint = null; sound('pop'); return; }
    if (inRect(p, stripRect())) return;
    state.drag = {tool: state.paint.tool, seed: state.paint.seed, painting: true, last: null};
    paintAt(p); return;
  }
  const b = bubbleAt(p);
  if (b) {
    if (b.tool === 'plantar' && !b.seed) { openSeeds(state.bubbles.t, b); return; }
    if (b.tool === 'encher') { doNow('encher'); state.bubbles = null; return; }
    if (b.tool === 'andar') { const c = tileCenter(state.bubbles.t.c, state.bubbles.t.r); walkTo({x: c.x, y: c.y + 4}); state.bubbles = null; sound('mark'); return; }
    if (state.mode === 2) startDrag(b);
    else if (state.mode === 3) state.pressBubble = b;   // drag or tap decided by the move
    else state.pick = b;
    return;
  }
  for (const m of menuRects()) if (inRect(p, m)) { toast(m.label + ': só visual no protótipo'); return; }
  state.pressTile = worldTileAt(p);
});
cv.addEventListener('pointermove', (e) => {
  const p = hudPoint(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
  if (state.pan) { const c = state.pan.two ? centroid() : p; panBy(c.x - state.pan.at.x, c.y - state.pan.at.y); state.pan.at = c; return; }
  if (!state.finger) return;
  Object.assign(state.finger, p);
  // one finger dragged on the ground (not from a bubble, not while painting) moves the camera too
  if (state.pressTile && !state.paint && Math.hypot(p.x - state.finger.down.x, p.y - state.finger.down.y) > PAN_SLOP) {
    state.pressTile = null; state.pan = {at: p, two: false}; state.finger = null; return;
  }
  if (Math.hypot(p.x - state.finger.down.x, p.y - state.finger.down.y) > TAP_SLOP) state.finger.moved = true;
  if (state.pressBubble && state.finger.moved) { startDrag(state.pressBubble); state.pressBubble = null; }
  if (state.drag?.painting) paintAt(p);
});
const endPointer = (e) => {
  pointers.delete(e.pointerId);
  if (state.pan) { if (!pointers.size) state.pan = null; else if (state.pan.two) state.pan.at = centroid(); return true; }
  return false;
};
cv.addEventListener('pointercancel', (e) => { endPointer(e); cancelGesture(); });
cv.addEventListener('pointerup', (e) => {
  if (endPointer(e)) return;
  const p = hudPoint(e), f = state.finger; state.finger = null;
  if (state.drag) { state.drag = null; return; }
  if (state.pressBubble) { state.pick = state.pressBubble; state.pressBubble = null; }   // mode 3: a plain tap
  if (state.pick) {   // modes 1 and 3: a bubble picked: hold that tool and paint
    const b = state.pick, t = state.bubbles.t; state.pick = null; state.bubbles = null;
    state.paint = {tool: b.tool, seed: b.seed}; enqueue(b.tool, b.seed, t); return;
  }
  if (!f || f.moved) return;
  const t = state.pressTile; state.pressTile = null;
  if (!t) return;
  // double tap on a ripe plot harvests at once (mode 2)
  if (state.mode !== 1 && t.seed && t.stage >= 3 && state.lastTap.tile === t && state.time - state.lastTap.t < DOUBLE_TAP) { state.bubbles = null; enqueue('colher', null, t); return; }
  state.lastTap = {t: state.time, tile: t};
  if (state.bubbles && state.bubbles.t === t) { state.bubbles = null; return; }
  openBubbles(t);
});
function startDrag(b) {
  const t = state.bubbles.t;
  state.drag = {tool: b.tool, seed: b.seed, painting: true, last: t}; enqueue(b.tool, b.seed, t); state.bubbles = null;
}
function paintAt(p) {
  const d = state.drag, t = worldTileAt({x: p.x, y: p.y});
  if (!t || t === d.last) return; d.last = t; enqueue(d.tool, d.seed, t);
}

// ---------- update ----------
function update(dt) {
  state.time += dt; state.toastT -= dt; state.bagBump = Math.max(0, state.bagBump - dt);
  state.regen += dt; if (state.regen >= REGEN_EVERY) { state.regen = 0; state.energy = Math.min(ENERGY_MAX, state.energy + 1); }
  const dx = player.tx - player.x, dy = player.ty - player.y, d = Math.hypot(dx, dy);
  if (d > 1) { const s = Math.min(d, WALK_SPEED * dt); player.x += dx / d * s; player.y += dy / d * s; player.bob += dt * 12; if (Math.abs(dx) > 0.5) player.dir = Math.sign(dx); }
  stepWork(dt);
  if (cam.follow) { cam.x += (player.x - cam.x) * Math.min(1, dt * 4); cam.y += (player.y - 30 - cam.y) * Math.min(1, dt * 4); }
  for (const t of tiles) {
    t.hop = Math.max(0, t.hop - dt);
    if (t.seed && t.stage < 3 && state.time < t.wetUntil) { t.grow += dt; if (t.grow >= STAGE_TIME) { t.grow = 0; t.stage++; if (t.stage === 3) t.hop = 0.2; } }
  }
  for (const f of state.fx) { if (f.seedArc) f.t += dt * 3; else { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 90 * dt; } }
  state.fx = state.fx.filter((f) => (f.seedArc ? f.t < 1 : f.life > 0));
  for (const fl of state.flyers) fl.t += dt * 1.6;
  const landed = state.flyers.filter((fl) => fl.t >= 1).length;
  if (landed) { state.bag += 2 * landed; state.bagBump = 0.25; sound('mark'); }
  state.flyers = state.flyers.filter((fl) => fl.t < 1);
}

// ---------- world drawing (world art px) ----------
function diamond(g, cx, cy, color, inset = 0) {
  g.fillStyle = color;
  for (let i = inset; i < TH - inset; i++) { const half = (i < TH / 2 ? i + 1 : TH - i) * 2 - inset * 2; if (half > 0) g.fillRect(cx - half, cy - TH / 2 + i, half * 2, 1); }
}
function drawTile(t, ox, oy) {
  const p = tileCenter(t.c, t.r), x = p.x - ox, y = p.y - oy - Math.round(Math.sin(Math.min(1, t.hop / 0.18) * Math.PI) * 2);
  if (x < -TW || x > VIEW_W + TW || y < -TH || y > VIEW_H + TH + EDGE_DEPTH) return;
  const k = hash(t.c, t.r);
  diamond(w, x, y, C.grass[Math.floor(k * 3)]);
  if (t.r === MAP_N - 1) { w.fillStyle = C.edgeL; for (let i = 0; i < TW / 2; i++) w.fillRect(x - TW / 2 + i, y + Math.floor(i / 2) + 1, 1, EDGE_DEPTH); }
  if (t.c === MAP_N - 1) { w.fillStyle = C.edgeR; for (let i = 0; i < TW / 2; i++) w.fillRect(x + i, y + TH / 2 - Math.floor(i / 2), 1, EDGE_DEPTH); }
  if (t.kind === 'grama') { if (k < 0.12) { w.fillStyle = C.flower[k < 0.06 ? 0 : 1]; w.fillRect(x + Math.round((k * 97 % 1 - 0.5) * 16), y + Math.round((k * 31 % 1 - 0.5) * 6), 1, 1); } return; }
  const wet = state.time < t.wetUntil;
  diamond(w, x, y, C.line, 1); diamond(w, x, y, wet ? C.soilWet : C.soilDry, 2);
  w.fillStyle = wet ? C.furWet : C.furDry;
  for (const f of [-3, 1]) for (let i = -6; i <= 6; i++) w.fillRect(x + i * 1, y + f + Math.round(i / 2), 1, 1);
}
const queuedOn = (t) => state.current?.t === t || state.queue.some((q) => q.t === t);
function drawMarker(t, ox, oy) {
  const p = tileCenter(t.c, t.r), x = p.x - ox, y = p.y - oy, blink = Math.floor(state.time * 4) % 2;
  w.fillStyle = C.paper;
  for (let i = 0; i < TH; i++) { if ((i + blink) % 2) continue; const half = (i < TH / 2 ? i + 1 : TH - i) * 2; w.fillRect(x - half, y - TH / 2 + i, 1, 1); w.fillRect(x + half - 1, y - TH / 2 + i, 1, 1); }
}
function drawCrop(t, x, y) {
  const s = SEEDS[t.seed];
  if (t.stage === 0) { w.fillStyle = C.seed; for (const [dx, dy] of [[-4, 0], [0, 1], [4, 0]]) w.fillRect(x + dx, y + dy, 1, 1); return; }
  const hgt = [0, 3, 6, 9][t.stage];
  for (const dx of [-5, 0, 5]) {
    w.fillStyle = C.leaf; w.fillRect(x + dx, y - hgt, 1, hgt + 1);
    w.fillStyle = C.leafLit; w.fillRect(x + dx - 1, y - hgt + 1, 1, 1); if (t.stage > 1) w.fillRect(x + dx + 1, y - hgt + 3, 1, 1);
    if (t.stage === 3) { w.fillStyle = s.fruit; w.fillRect(x + dx - 1, y - hgt + 2, 2, 2); w.fillStyle = C.line; w.fillRect(x + dx - 1, y - hgt + 4, 2, 1); }
  }
}
// placeholder farmer (no character art yet): rows of colour keys, outlined in the style's line colour once
const FARMER = ['...hhhhh...', '..hhHhhhh..', '.hhhhhhhhh.', '...fffff...', '...fefef...', '...fffff...', '....fff....',
  '..sssssss..', '.sssSsssss.', '.fsSssssssf', '.fsssssssf.', '..sssssss..', '..ppppppp..', '..ppp.ppp..', '..ppp.ppp..',
  '..pp...pp..', '..pp...pp..', '.bbb...bbb.'];
const FC = {h: '#c89a4a', H: '#e0b870', f: '#f0c090', e: '#30140f', s: '#3a6a8a', S: '#5a8aaa', p: '#7f4430', b: '#4a2a1c'};
const farmerSprite = (() => {
  const W = FARMER[0].length + 2, Hh = FARMER.length + 2, c = Object.assign(document.createElement('canvas'), {width: W, height: Hh}), g = c.getContext('2d');
  const on = (i, j) => FARMER[j]?.[i] && FARMER[j][i] !== '.';
  for (let j = -1; j <= FARMER.length; j++) for (let i = -1; i <= FARMER[0].length; i++) {
    if (on(i, j)) { g.fillStyle = FC[FARMER[j][i]]; g.fillRect(i + 1, j + 1, 1, 1); }
    else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) { g.fillStyle = C.line; g.fillRect(i + 1, j + 1, 1, 1); }
  }
  const m = Object.assign(document.createElement('canvas'), {width: W, height: Hh}), mg = m.getContext('2d');
  mg.translate(W, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0);
  return {right: c, left: m, w: W, h: Hh};
})();
function drawFarmer(x, y) {
  const squash = player.work ? Math.sin(player.work / WORK_TIME * Math.PI) : 0, bob = Math.abs(Math.sin(player.bob)) > 0.7 ? 1 : 0;
  w.fillStyle = 'rgba(48,20,15,.28)'; w.fillRect(x - 5, y - 1, 10, 2);
  w.drawImage(player.dir < 0 ? farmerSprite.left : farmerSprite.right, x - Math.floor(farmerSprite.w / 2), y - farmerSprite.h + 1 - bob + Math.round(squash * 2));
}
function drawWorld() {
  const ox = viewX0(), oy = viewY0();
  w.fillStyle = C.void; w.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const t of tiles) drawTile(t, ox, oy);
  for (const t of tiles) if (queuedOn(t)) drawMarker(t, ox, oy);
  // shadows in one layer, then everything standing, sorted by its foot
  sh.clearRect(0, 0, VIEW_W, VIEW_H);
  const things = [];
  for (const pr of PROPS) {
    const a = ATLAS.pieces[pr.p], p = tileCenter(pr.c, pr.r), x = p.x - ox - a.pivot[0], y = p.y - oy - a.pivot[1];
    sh.drawImage(IMG[pr.p + '_sombra'], x, y); things.push({y: p.y, draw: () => w.drawImage(IMG[pr.p], x, y)});
  }
  sh.globalCompositeOperation = 'source-in'; sh.fillStyle = C.line; sh.fillRect(0, 0, VIEW_W, VIEW_H); sh.globalCompositeOperation = 'source-over';
  w.globalAlpha = 0.28; w.drawImage(shadowCv, 0, 0); w.globalAlpha = 1;
  for (const t of tiles) if (t.seed) { const p = tileCenter(t.c, t.r); things.push({y: p.y, draw: () => drawCrop(t, p.x - ox, p.y - oy - (t.hop ? 1 : 0))}); }
  things.push({y: player.y, draw: () => drawFarmer(Math.round(player.x - ox), Math.round(player.y - oy))});
  things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
  for (const f of state.fx) {
    if (f.seedArc) { const x = f.x + (f.tx - f.x) * f.t, y = f.y + (f.ty - f.y) * f.t - Math.sin(f.t * Math.PI) * 10; w.fillStyle = C.seed; w.fillRect(Math.round(x - ox), Math.round(y - oy), 1, 1); }
    else { w.fillStyle = f.color; w.fillRect(Math.round(f.x - ox), Math.round(f.y - oy), 1, 1); }
  }
}

// ---------- HUD drawing (HUD art px) ----------
function drawHud() {
  h.clearRect(0, 0, HUD_W, HUD_H);
  h.drawImage(IMG.barra, 6, 6);
  const cy = 18;
  icon(h, 'energia', 18, cy); h.fillStyle = C.line; h.fillRect(28, cy - 3, 44, 7); h.fillStyle = '#587040'; h.fillRect(29, cy - 2, Math.round(42 * state.energy / ENERGY_MAX), 5);
  text(h, 'hud', String(Math.floor(state.energy)), 76, cy);
  icon(h, 'regador', 116, cy); text(h, 'hud', state.can + '/' + CAN_MAX, 126, cy);
  icon(h, 'moeda', 186, cy); text(h, 'hud', state.reis.toLocaleString('pt-BR'), 196, cy);
  for (const m of menuRects()) {
    const bump = m.id === 'bolsa' && state.bagBump ? -2 : 0;
    h.drawImage(IMG[m.img], m.x, m.y + bump);
    if (state.mode !== 1) { icon(h, m.id, m.x + 14, m.y + m.h / 2 + bump); text(h, 'hud', m.label.slice(0, 6), m.x + 24, m.y + m.h / 2 + bump); }
    else { icon(h, m.id, m.x + m.w / 2, m.y + 13 + bump); text(h, 'hud', m.label, m.x + m.w / 2, m.y + m.h - 8 + bump, 'center'); }
    if (m.id === 'bolsa' && state.bag) { h.fillStyle = '#c0473a'; h.fillRect(m.x + m.w - 12, m.y - 3 + bump, 13, 10); text(h, 'hud', String(state.bag), m.x + m.w - 6, m.y + 2 + bump, 'center'); }
  }
  if (state.paint) {
    const s = stripRect(), d = doneRect(), tool = state.paint.tool, seed = state.paint.seed;
    h.drawImage(IMG.faixa, s.x, s.y);
    const label = seed ? SEEDS[seed].label + ' (' + state.seeds[seed] + ')' : (TOOL[tool].hand || TOOL[tool].label) + (tool === 'regar' ? ' (' + state.can + ')' : '');
    icon(h, seed ? SEEDS[seed].icon : TOOL[tool].icon, s.x + 18, s.y + s.h / 2); text(h, 'hud', 'Na mão:', s.x + 30, s.y + 12); text(h, 'hud', label, s.x + 30, s.y + 26);
    h.drawImage(IMG.pronto, d.x, d.y); text(h, 'hud', 'Pronto', d.x + d.w / 2, d.y + d.h / 2, 'center');
  }
  if (state.bubbles) {
    const k = Math.min(1, (state.time - state.bubbles.born) / 0.12);
    for (const b of state.bubbles.items) {
      const r = Math.max(4, Math.round(BUBBLE * (0.6 + 0.4 * k)));
      h.drawImage(IMG.bolha, b.x - r / 2, b.y - r / 2, r, r);
      if (k === 1) { icon(h, b.icon, b.x, b.y); paperLabel(h, b.label, b.x, b.y - BUBBLE / 2 - LABEL_H / 2 - 2); }
    }
  }
  // the thing in the finger while dragging (mode 2) or painting (mode 1), lifted above the finger so it shows
  if (state.drag && state.finger) {
    const f = state.finger, id = state.drag.seed ? SEEDS[state.drag.seed].icon : TOOL[state.drag.tool].icon;
    h.drawImage(IMG.bolha, f.x - 12, f.y - 50); icon(h, id, f.x, f.y - 38);
    const cost = pending((q) => COST[q.tool] || 0);
    if (cost) paperLabel(h, '-' + cost + ' energia', f.x, f.y - 66);
  }
  for (const fl of state.flyers) {
    const bag = menuRects()[0], tx = bag.x + bag.w / 2, ty = bag.y + bag.h / 2, t = fl.t;
    icon(h, fl.id, fl.from.x + (tx - fl.from.x) * t, fl.from.y + (ty - fl.from.y) * t - Math.sin(t * Math.PI) * 40);
  }
  if (state.toastT > 0) paperLabel(h, state.toast, HUD_W / 2, 44);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000); frame.last = now;
  update(dt); drawWorld(); drawHud();
  ctx.drawImage(worldCv, 0, 0, CANVAS_W, CANVAS_H); ctx.drawImage(hudCv, 0, 0, CANVAS_W, CANVAS_H);
  requestAnimationFrame(frame);
}

// ---------- page switches ----------
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => {
  state.mode = +b.dataset.mode; state.paint = null; state.bubbles = null;
  for (const o of document.querySelectorAll('[data-mode]')) o.setAttribute('aria-pressed', o === b);
});
for (const b of document.querySelectorAll('[data-tier]')) b.addEventListener('click', () => {
  state.tier = +b.dataset.tier;
  for (const o of document.querySelectorAll('[data-tier]')) o.setAttribute('aria-pressed', o === b);
});
window.__state = state;   // for the automated check
window.__tile = tile;
window.__cam = () => ({x: Math.round(cam.x), y: Math.round(cam.y), follow: cam.follow});
window.__hudOf = (c, r) => { const p = tileCenter(c, r); return worldToHud(p.x, p.y); };
Promise.all(IMAGES.map(load)).then(() => { fitCanvas(); toast('Toque no chão'); requestAnimationFrame(frame); });
}
