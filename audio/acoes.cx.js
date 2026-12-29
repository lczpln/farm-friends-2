// Movement, farm work, clearing, mining, workshops, food. Variants _1.._3 for anything that repeats.

const V3 = [0, 1, 2]
const NORMS = { enxada: -9, colher: -10, machado: -7, picareta: -8, plantar: -12, foice: -11, martelo: -8, bigorna: -9 }

// ---- footsteps --------------------------------------------------------------------------
// Each ground: a soft low thud + its own texture. Keep them quiet: they play constantly.
V3.forEach((i) => {
  const n = i + 1, s = 100 + i * 7
  sfx("passo_terra_" + n, { norm: -15 },
    baque(95 + i * 9, { body: 0.02, decay: 0.05, crack: 0.03, cutoff: 700 + i * 120, color: "brown", noise: 1.2, vol: 0.7, seed: s }))
  sfx("passo_grama_" + n, { norm: -15 },
    baque(110 + i * 8, { body: 0.015, decay: 0.04, crack: 0.01, cutoff: 600, vol: 0.4, seed: s + 1 }),
    noise({ dur: 0.06, env: [0.006, 0.05, 0.2, 0.04], filter: { type: "bp", cutoff: 3800 + i * 500, q: 0.8 }, vol: 0.35, seed: s + 2 }))
  sfx("passo_madeira_" + n, { norm: -15, fx: [reverb({ size: 0.25, mix: 0.12 })] },
    toc(240 + i * 22, { vol: 0.9, seed: s + 3 }),
    tone({ wave: "triangle", freq: 120 + i * 10, to: 90, dur: 0.02, env: [0.001, 0.06, 0, 0.04], vol: 0.45 }))
  sfx("passo_pedra_" + n, { norm: -15 },
    baque(140 + i * 12, { body: 0.01, decay: 0.03, crack: 0.012, cutoff: 3200 + i * 300, q: 1.6, noise: 0.9, vol: 0.6, seed: s + 4 }),
    at(0.012, noise({ dur: 0.008, env: [0.0005, 0.01, 0, 0.01], filter: { type: "hp", cutoff: 5000 }, vol: 0.2, seed: s + 5 })))
  sfx("passo_agua_" + n, { norm: -15 },
    noise({ color: "pink", dur: 0.08, env: [0.004, 0.08, 0.2, 0.06], filter: { type: "bp", from: 900, to: 2600, q: 0.8 }, vol: 0.55, seed: s + 6 }),
    at(0.03, bolha(380 + i * 70, { up: 1.7, vol: 0.4 })), at(0.07, bolha(620 + i * 50, { up: 1.5, vol: 0.25 })))
})

// ---- horses (#888) ----------------------------------------------------------------------
// ONE hoof per file: the game plays one as each foot lands (up to 16 a second at a gallop), so the body dies fast
// and there is no reverb. A hollow round body, its box resonance (what a phone speaker can play) and the ground.
const casco = (freq, o) => [
  tone({ wave: "sine", freq: freq * 1.12, to: freq * 0.9, slide: 0.04, dur: o.body, env: [o.attack, o.body, 0, 0.01], vol: 0.8 }),
  tone({ wave: "sine", freq: freq * 2.55, to: freq * 2.3, slide: 0.03, dur: o.body * 0.55, env: [o.attack, o.body * 0.55, 0, 0.01], vol: o.hollow }),
  noise({ color: "pink", dur: 0.004, env: [o.attack, 0.009, 0, 0.006], filter: { type: "bp", cutoff: o.click, q: 1.2 }, vol: o.clickVol, seed: o.seed }),
]
const CASCO_TERRA = [{ freq: 172, click: 1250 }, { freq: 184, click: 1600 }, { freq: 162, click: 1050 }]
const CASCO_GRAMA = [{ freq: 128, click: 520 }, { freq: 137, click: 640 }, { freq: 120, click: 460 }]
V3.forEach((i) => {
  const n = i + 1, s = 880 + i * 7, terra = CASCO_TERRA[i], grama = CASCO_GRAMA[i]
  sfx("casco_terra_" + n, { norm: -14 },
    casco(terra.freq, { attack: 0.001, body: 0.07, hollow: 0.42, click: terra.click, clickVol: 0.3, seed: s }),
    at(0.022 + i * 0.003, noise({ color: "pink", dur: 0.018, env: [0.006, 0.022, 0, 0.018], filter: { type: "bp", cutoff: 2100 + i * 250, q: 0.8 }, vol: 0.13, seed: s + 1 })))
  sfx("casco_grama_" + n, { norm: -16 },
    casco(grama.freq, { attack: 0.003, body: 0.08, hollow: 0.24, click: grama.click, clickVol: 0.3, seed: s + 2 }),
    at(0.006, noise({ dur: 0.04, env: [0.012, 0.035, 0.1, 0.025], filter: { type: "bp", cutoff: 2500 + i * 300, q: 0.8 }, vol: 0.1, seed: s + 3 })))
})

// Guilherme's brass whistle: ONE note, the game plays it twice. A clean tone rising, the pea's light trill, breath under it.
const APITO = { from: 1900, to: 2300, dur: 0.2, pea: 34 }
const apitoTom = (ratio, vol) => tone({ wave: "sine", freq: APITO.from * ratio, to: APITO.to * ratio, slide: 0.13, dur: APITO.dur, env: [0.006, 0.05, 0.8, 0.05],
  vibrato: { rate: APITO.pea, depth: 0.3 }, tremolo: { rate: APITO.pea, depth: 0.3 }, vol })
sfx("apito", { norm: -12 },
  apitoTom(1, 0.8), apitoTom(2, 0.07),
  noise({ color: "pink", dur: APITO.dur, env: [0.003, 0.05, 0.6, 0.06], filter: { type: "bp", cutoff: 2400, q: 1.2 }, vol: 0.16, seed: 902 }))

// Doors: hinge creak (bowed-ish saw through a band) + latch.
const rangido = (from, to, dur, o = {}) => tone({ wave: "saw", freq: from, to, slide: dur, dur, env: [0.03, 0.05, 0.7, 0.05], vibrato: { rate: 27, depth: 0.9 }, filter: { type: "bp", cutoff: o.cutoff ?? 900, q: 2.5 }, vol: o.vol ?? 0.35 })
sfx("porta_abrir", { norm: -10, fx: [reverb({ size: 0.35, mix: 0.15 })] }, toc(520, { vol: 0.7 }), at(0.05, rangido(140, 210, 0.35)))
sfx("porta_fechar", { norm: -10, fx: [reverb({ size: 0.35, mix: 0.15 })] }, rangido(200, 150, 0.2, { vol: 0.25 }),
  at(0.2, baque(110, { body: 0.03, decay: 0.12, crack: 0.02, cutoff: 1200, vol: 0.9 })), at(0.23, toc(600, { vol: 0.5 })))
sfx("porteira", { norm: -10, fx: [reverb({ size: 0.4, mix: 0.18 })] }, rangido(110, 170, 0.5, { cutoff: 700, vol: 0.3 }),
  at(0.55, baque(130, { body: 0.02, decay: 0.1, crack: 0.02, cutoff: 1500, vol: 0.7 })), at(0.58, toc(420, { vol: 0.5 })))
// The Baú, a wooden chest by the house door (#410): a heavier lid than a door, a hollow wooden box under it.
const caixaOca = (freq, o = {}) => tone({ wave: "triangle", freq, to: freq * 0.9, slide: 0.1, dur: 0.03, env: [0.001, 0.16, 0, 0.1], vol: o.vol ?? 0.4 })
sfx("bau_abrir", { norm: -10, fx: [reverb({ size: 0.3, mix: 0.14 })] }, toc(900, { vol: 0.45 }),
  at(0.04, rangido(95, 165, 0.42, { cutoff: 650, vol: 0.32 })), at(0.04, caixaOca(150, { vol: 0.25 })))
sfx("bau_fechar", { norm: -10, fx: [reverb({ size: 0.3, mix: 0.14 })] }, rangido(170, 120, 0.16, { cutoff: 650, vol: 0.22 }),
  at(0.16, baque(85, { body: 0.04, decay: 0.15, crack: 0.025, cutoff: 900, vol: 1 })), at(0.16, caixaOca(140, { vol: 0.5 })),
  at(0.19, toc(820, { vol: 0.4 })))
// A garden fence board landing a cell out (#139): a light wooden knock on a soft earth thud, a little grit.
sfx("cerca_toc", { norm: -11, fx: [reverb({ size: 0.3, mix: 0.12 })] }, toc(380, { vol: 0.55 }),
  baque(115, { body: 0.02, decay: 0.07, crack: 0.03, cutoff: 1200, vol: 0.6 }),
  at(0.02, noise({ color: "pink", dur: 0.06, env: [0.002, 0.03, 0.05, 0.03], filter: { type: "lp", cutoff: 2200 }, vol: 0.15 })))
// Lying down: cloth/straw rustle + a contented low sigh.
sfx("deitar", { norm: -14, fx: [reverb({ size: 0.4, mix: 0.15 })] },
  noise({ color: "pink", dur: 0.35, env: [0.05, 0.2, 0.3, 0.15], filter: { type: "bp", from: 1400, to: 700, q: 0.7 }, vol: 0.4 }),
  at(0.3, tone({ wave: "sine", freq: "E4", to: "C4", slide: 0.5, dur: 0.5, env: [0.1, 0.2, 0.4, 0.3], vol: 0.18 })))

// At a friend's house (#215). A dry knuckle tap above the hollow door, answered a little more softly.
// Each variant contains BOTH knocks. Play it once on the first toc of the bater cycle.
;[0, 1].forEach((i) => {
  const knock = (freq, vol, seed) => [
    toc(freq, { vol: 0.65 * vol, seed }),
    baque(155 + i * 12, { body: 0.043, decay: 0.08, drop: 0.86, crack: 0.015, cutoff: 920, noise: 0.55, vol: 0.72 * vol, seed: seed + 1 }),
    caixaOca(248 + i * 15, { vol: 0.48 * vol }),
  ]
  const seed = 1100 + i * 4
  sfx("bater_porta_" + (i + 1), { norm: -10, dur: 0.48, fx: [reverb({ size: 0.28, damp: 0.6, mix: 0.13 })] },
    knock(418 + i * 39, 1, seed), at(0.22, knock(398 + i * 43, 0.84 + i * 0.08, seed + 2)))
})
// A sleepy breath opens into a rounded vowel, then softens to air again on waking.
sfx("bocejo", { norm: -14, dur: 0.7, fx: [filter({ type: "lp", cutoff: 1660, q: 0.6 })] },
  noise({ color: "pink", dur: 0.49, env: [0.11, 0.1, 0.72, 0.21], filter: { type: "bp", from: 1270, to: 690, q: 1.1 }, vol: 0.75, seed: 1110 }),
  at(0.08, voz(168, 246, 0.218, { formant: 585, formant2: 1170, q: 1.25, env: [0.154, 0.055, 0.92, 0.08], vol: 0.32, breath: 0.68, seed: 1111 })),
  at(0.266, voz(237, 137, 0.281, { formant: 493, formant2: 1070, q: 1.2, env: [0.084, 0.178, 0.32, 0.142], vol: 0.36, breath: 0.85, seed: 1112 })))

// Edit mode (#256). The scrape opens up as the piece rises. Leave the snap dry and short
// so even a slow pitch variation clears the next cell 60 ms later.
;[0, 1].forEach((i) => {
  const n = i + 1, s = 630 + i * 10
  sfx("peca_levanta_" + n, { norm: -12, dur: 0.2, fx: [reverb({ size: 0.3, mix: 0.1 })] },
    noise({ color: "pink", dur: 0.095, env: [0.012, 0.066, 0.5, 0.045], filter: { type: "bp", from: 420 + i * 70, to: 1650, q: 0.9 }, vol: 0.75, seed: s }),
    at(0.026, toc(205 + i * 19, { vol: 0.4, seed: s + 1 })),
    at(0.05, tone({ wave: "triangle", freq: 115 + i * 9, to: 235 + i * 12, slide: 0.105, dur: 0.085, env: [0.016, 0.07, 0.48, 0.06], vol: 0.33 })))
  // The low body lands first. A muted plank and a few grains settle behind it.
  sfx("peca_assenta_" + n, { norm: -14, dur: 0.35, fx: [reverb({ size: 0.3, mix: 0.12 })] },
    baque(115 + i * 8, { body: 0.085, decay: 0.13, drop: 0.56, crack: 0.045, cutoff: 760 + i * 85, noise: 1.1, vol: 0.9, seed: s + 2 }),
    at(0.009, toc(218 + i * 20, { vol: 0.45, seed: s + 3 })),
    at(0.045, noise({ color: "pink", dur: 0.13, env: [0.005, 0.09, 0.18, 0.09], filter: { type: "bp", from: 1800, to: 620, q: 0.8 }, vol: 0.38, seed: s + 4 })),
    at(0.085, espalhar(5, 0.19, s + 5, (r, k) => toc(390 + r() * 390, { vol: 0.08 - k * 0.01, seed: s + 6 + k }))))
})
V3.forEach((i) => sfx("peca_arrasta_" + (i + 1), { norm: -26 },
  tone({ wave: "sine", freq: 247 + i * 13, to: 146 + i * 7, slide: 0.029, dur: 0.012, env: [0.002, 0.018, 0, 0.023], vol: 0.5 }),
  noise({ color: "pink", dur: 0.011, env: [0.001, 0.015, 0, 0.018], filter: { type: "bp", cutoff: 835 + i * 95, q: 1.3 }, vol: 0.5, seed: 660 + i })))

// ---- farm work --------------------------------------------------------------------------
// Hoe: metal blade into soil (a bright tick) + a crumbly earth chunk.
V3.forEach((i) => sfx("enxada_" + (i + 1), { norm: -9 },
  tone({ wave: "fm", freq: 1700 + i * 140, fm: { ratio: 1.43, index: 2, decay: 0.01 }, dur: 0.004, env: [0.0005, 0.02, 0, 0.02], vol: 0.18 }),
  baque(85 + i * 6, { body: 0.03, decay: 0.08, crack: 0.05, cutoff: 900 + i * 150, color: "brown", noise: 1.6, vol: 0.8, seed: 200 + i }),
  at(0.05, noise({ color: "pink", dur: 0.1, env: [0.005, 0.08, 0.1, 0.05], filter: { type: "lp", cutoff: 1800 }, vol: 0.25, seed: 210 + i }))))
// Seed drop: tiny tick + soft earth pat.
;[0, 1].forEach((i) => sfx("plantar_" + (i + 1), { norm: -12 },
  toc(1500 + i * 200, { vol: 0.25 }),
  at(0.06, baque(140 + i * 15, { body: 0.01, decay: 0.04, crack: 0.03, cutoff: 900, color: "brown", noise: 1, vol: 0.5, seed: 220 + i })),
  at(0.12, baque(125 + i * 10, { body: 0.01, decay: 0.03, crack: 0.02, cutoff: 800, color: "brown", noise: 0.8, vol: 0.35, seed: 225 + i }))))
// Watering can: a pour (band-limited noise with a slight wobble) and droplets landing.
sfx("regar", { norm: -12 },
  noise({ color: "pink", dur: 0.9, env: [0.08, 0.2, 0.75, 0.25], filter: { type: "bp", from: 1800, to: 2600, q: 0.7 }, vol: 0.5, seed: 230 }),
  noise({ dur: 0.9, env: [0.1, 0.2, 0.6, 0.25], filter: { type: "hp", cutoff: 6000 }, vol: 0.08, seed: 231 }),
  espalhar(14, 0.9, 232, (r) => bolha(500 + r() * 900, { up: 1.5 + r() * 0.6, vol: 0.12 + r() * 0.12, pan: r() * 0.4 - 0.2 })))
// Harvest: the plant pops out of the soil, upward and happy.
V3.forEach((i) => sfx("colher_" + (i + 1), { norm: -10, fx: [reverb({ size: 0.3, mix: 0.12 })] },
  noise({ color: "brown", dur: 0.05, env: [0.004, 0.05, 0, 0.04], filter: { type: "lp", cutoff: 1200 }, vol: 0.6, seed: 240 + i }),
  at(0.03, tone({ wave: "sine", freq: 300 + i * 40, to: 900 + i * 80, slide: 0.07, dur: 0.06, env: [0.002, 0.05, 0.3, 0.04], vol: 0.55 })),
  at(0.08, sino(["E6", "G6", "A6"][i], { decay: 0.12, vol: 0.18 }))))
sfx("colher_fruta", { norm: -10, fx: [reverb({ size: 0.35, mix: 0.15 })] },
  noise({ color: "pink", dur: 0.12, env: [0.01, 0.08, 0.2, 0.05], filter: { type: "bp", cutoff: 3500, q: 0.8 }, vol: 0.3 }),
  at(0.1, tone({ wave: "sine", freq: 500, to: 1100, slide: 0.04, dur: 0.03, env: [0.001, 0.04, 0, 0.03], vol: 0.5 })),
  at(0.13, sino("B6", { decay: 0.15, vol: 0.2 })))
sfx("adubar", { norm: -12 },
  noise({ color: "brown", dur: 0.35, env: [0.03, 0.15, 0.5, 0.15], filter: { type: "lp", from: 2200, to: 700 }, vol: 0.6, seed: 250 }),
  espalhar(6, 0.3, 251, (r) => baque(150 + r() * 60, { body: 0.008, decay: 0.03, crack: 0.01, cutoff: 1500, vol: 0.2 + r() * 0.15 })))
sfx("palha", { norm: -13 },
  noise({ dur: 0.4, env: [0.04, 0.2, 0.4, 0.15], filter: { type: "bp", from: 5000, to: 3000, q: 0.8 }, vol: 0.4, seed: 260 }),
  espalhar(10, 0.35, 261, (r) => noise({ dur: 0.008, env: [0.0005, 0.01, 0, 0.01], filter: { type: "hp", cutoff: 4000 + r() * 3000 }, vol: 0.15 + r() * 0.2 })))
// Picking a caterpillar: a soft squish + a little "pluck" off the leaf.
sfx("praga_catar", { norm: -12 },
  noise({ color: "pink", dur: 0.06, env: [0.005, 0.05, 0.2, 0.04], filter: { type: "bp", from: 600, to: 1500, q: 2 }, vol: 0.5 }),
  at(0.06, tone({ wave: "sine", freq: 700, to: 1300, slide: 0.05, dur: 0.04, env: [0.001, 0.04, 0, 0.03], vol: 0.35 })))
sfx("borrifar", { norm: -13 },
  [0, 0.22].map((t, i) => at(t, noise({ dur: 0.16, env: [0.005, 0.05, 0.5, 0.06], filter: { type: "hp", cutoff: 3500 }, vol: 0.5, seed: 270 + i }))),
  [0, 0.22].map((t) => at(t, toc(900, { vol: 0.25 }))))
sfx("muda_plantar", { norm: -11, fx: [reverb({ size: 0.35, mix: 0.15 })] },
  play("enxada_2", { vol: 0.6 }), at(0.2, play("plantar_1")),
  at(0.38, [["C6", 0], ["E6", 0.07], ["G6", 0.14]].map(([n, t]) => at(t, sino(n, { ratio: 4, index: 1, decay: 0.2, vol: 0.2 })))))
sfx("ovo_pegar", { norm: -12, fx: [reverb({ size: 0.3, mix: 0.12 })] },
  noise({ dur: 0.08, env: [0.01, 0.06, 0.2, 0.04], filter: { type: "bp", cutoff: 4000, q: 0.8 }, vol: 0.25 }),
  at(0.06, toc(1800, { vol: 0.4 })), at(0.09, sino("D7", { decay: 0.12, vol: 0.18 })))

// ---- clearing and mining ---------------------------------------------------------------
// Axe: a hard knock into wood (bright crack, woody body), with a tiny ring of the blade.
V3.forEach((i) => sfx("machado_" + (i + 1), { norm: -7, fx: [reverb({ size: 0.4, mix: 0.15 })] },
  baque(170 + i * 15, { body: 0.03, decay: 0.12, crack: 0.025, cutoff: 2200 + i * 200, q: 1.3, noise: 1, vol: 0.9, seed: 300 + i }),
  toc(380 + i * 30, { vol: 0.7 }),
  tone({ wave: "fm", freq: 2100 + i * 90, fm: { ratio: 1.41, index: 1.5, decay: 0.02 }, dur: 0.005, env: [0.0005, 0.12, 0, 0.08], vol: 0.06 })))
// Tree falls: creaking, a rush of leaves, the trunk hits the ground.
sfx("arvore_cai", { norm: -5, fx: [reverb({ size: 0.6, mix: 0.2 }), limiter({ ceiling: 0.9 })] },
  rangido(70, 50, 0.9, { cutoff: 500, vol: 0.35 }),
  at(0.5, noise({ color: "pink", dur: 0.7, env: [0.1, 0.3, 0.6, 0.3], filter: { type: "bp", from: 2000, to: 5000, q: 0.6 }, vol: 0.45, seed: 310 })),
  at(1.15, baque(60, { body: 0.1, decay: 0.35, slide: 0.2, crack: 0.08, cutoff: 600, color: "brown", noise: 1.4, vol: 1, seed: 311 })),
  at(1.2, espalhar(8, 0.5, 312, (r) => noise({ dur: 0.01, env: [0.001, 0.03, 0, 0.02], filter: { type: "bp", cutoff: 2500 + r() * 2000, q: 1 }, vol: 0.12 + r() * 0.15 }))))
sfx("toco_arrancar", { norm: -8 },
  rangido(90, 70, 0.4, { cutoff: 400, vol: 0.3 }),
  noise({ color: "brown", dur: 0.45, env: [0.05, 0.2, 0.6, 0.1], filter: { type: "lp", from: 600, to: 1600 }, vol: 0.5, seed: 320 }),
  at(0.45, baque(120, { body: 0.03, decay: 0.12, crack: 0.05, cutoff: 1200, color: "brown", vol: 0.8, seed: 321 })),
  at(0.5, espalhar(6, 0.3, 322, (r) => baque(160 + r() * 80, { body: 0.008, decay: 0.03, crack: 0.01, cutoff: 1400, vol: 0.2 }))))
// Scythe: a fast swish then grass cut.
;[0, 1].forEach((i) => sfx("foice_" + (i + 1), { norm: -11 },
  noise({ dur: 0.16, env: [0.03, 0.08, 0.3, 0.05], filter: { type: "bp", from: 1200 + i * 300, to: 5500, q: 1.4 }, vol: 0.5, seed: 330 + i }),
  at(0.12, noise({ dur: 0.08, env: [0.002, 0.06, 0.1, 0.04], filter: { type: "hp", cutoff: 3500 }, vol: 0.4, seed: 335 + i }))))
// Brush hook "zás": the sword-like slash through the air before the cut lands (foice_N). A tight band of air
// sweeping up then falling back as the blade passes, a thin metal glint on top.
;[0, 1].forEach((i) => sfx("foice_zas_" + (i + 1), { norm: -12 },
  noise({ dur: 0.11, env: [0.035, 0.04, 0.6, 0.06], filter: { type: "bp", from: 700 + i * 150, to: 3600 + i * 400, q: 3 }, vol: 0.7, seed: 336 + i }),
  at(0.09, noise({ dur: 0.08, env: [0.002, 0.05, 0.3, 0.06], filter: { type: "bp", from: 3600 + i * 400, to: 1400, q: 2.2 }, vol: 0.5, seed: 338 + i })),
  at(0.06, tone({ wave: "fm", freq: 3100 + i * 180, fm: { ratio: 1.41, index: 0.8, decay: 0.05 }, dur: 0.02, env: [0.01, 0.06, 0, 0.05], vol: 0.05 }))))
// Logs land: the felled trunk breaks into logs that drop and roll, hollow woody knocks with a bounce or two each.
const tora = (freq, seed, vol = 1) => [
  baque(freq, { body: 0.04, decay: 0.16, crack: 0.03, cutoff: 900, color: "brown", noise: 1.1, vol, seed }),
  toc(freq * 2.6, { vol: vol * 0.55, seed: seed + 1 }),
  at(0.07, toc(freq * 2.8, { vol: vol * 0.22 })),
]
sfx("toras_caem", { norm: -8, fx: [reverb({ size: 0.4, mix: 0.14 }), limiter({ ceiling: 0.9 })] },
  tora(95, 370), at(0.09, tora(112, 372, 0.75)), at(0.17, tora(88, 374, 0.85)),
  at(0.26, toc(300, { vol: 0.25 })))
sfx("galhos", { norm: -11 }, espalhar(5, 0.15, 340, (r) => [toc(600 + r() * 600, { vol: 0.4 }), noise({ dur: 0.006, env: [0.0005, 0.015, 0, 0.01], filter: { type: "bp", cutoff: 3000, q: 1 }, vol: 0.4 })]))
// Pickaxe on rock: metal clink (inharmonic FM ring) + stone crack.
V3.forEach((i) => sfx("picareta_" + (i + 1), { norm: -8, fx: [reverb({ size: 0.4, mix: 0.15 })] },
  tone({ wave: "fm", freq: 1250 + i * 110, fm: { ratio: 2.76, index: 3, decay: 0.03 }, dur: 0.01, env: [0.0005, 0.18, 0, 0.12], vol: 0.3 }),
  baque(200 + i * 20, { body: 0.01, decay: 0.05, crack: 0.02, cutoff: 3000, q: 1.5, noise: 1.2, vol: 0.7, seed: 350 + i })))
sfx("pedra_quebra", { norm: -6, fx: [reverb({ size: 0.45, mix: 0.18 }), limiter({ ceiling: 0.9 })] },
  baque(90, { body: 0.05, decay: 0.2, crack: 0.06, cutoff: 1800, color: "brown", noise: 1.5, vol: 1, seed: 360 }),
  at(0.04, espalhar(12, 0.4, 361, (r) => baque(220 + r() * 300, { body: 0.006, decay: 0.03, crack: 0.01, cutoff: 2500 + r() * 2000, noise: 1, vol: 0.15 + r() * 0.25 }))))

// ---- repairs and workshops ---------------------------------------------------------------
;[0, 1].forEach((i) => sfx("martelo_" + (i + 1), { norm: -8, fx: [reverb({ size: 0.4, mix: 0.15 })] },
  tone({ wave: "fm", freq: 1800 + i * 150, fm: { ratio: 1.41, index: 2.2, decay: 0.01 }, dur: 0.004, env: [0.0005, 0.05, 0, 0.04], vol: 0.25 }),
  toc(330 + i * 40, { vol: 1 }), baque(150 + i * 15, { body: 0.01, decay: 0.05, crack: 0.01, cutoff: 1800, vol: 0.5, seed: 400 + i })))
// Hand saw: strokes of band-passed noise going back and forth.
sfx("serrote", { norm: -12 },
  [0, 0.22, 0.44, 0.66].map((t, i) => at(t, noise({ dur: 0.18, env: [0.03, 0.05, 0.7, 0.04], filter: { type: "bp", from: i % 2 ? 2600 : 1900, to: i % 2 ? 1900 : 2600, q: 2.5 }, vol: 0.5, seed: 410 + i }))))
;[0, 1].forEach((i) => sfx("bigorna_" + (i + 1), { norm: -9, fx: [reverb({ size: 0.5, mix: 0.2 })] },
  tone({ wave: "fm", freq: 980 + i * 60, fm: { ratio: 2.76, index: 3.5, decay: 0.05 }, dur: 0.01, env: [0.0005, 0.6, 0, 0.4], vol: 0.35 }),
  tone({ wave: "sine", freq: 2600 + i * 120, dur: 0.01, env: [0.0005, 0.4, 0, 0.3], vol: 0.08 }),
  baque(180, { body: 0.01, decay: 0.04, crack: 0.01, cutoff: 3500, noise: 0.8, vol: 0.5, seed: 420 + i })))
sfx("fole", { norm: -13 }, noise({ color: "pink", dur: 0.5, env: [0.12, 0.2, 0.6, 0.18], filter: { type: "lp", from: 500, to: 1400 }, vol: 0.6, seed: 430 }),
  at(0.05, noise({ color: "brown", dur: 0.45, env: [0.1, 0.2, 0.5, 0.15], filter: { type: "lp", cutoff: 300 }, vol: 0.5, seed: 431 })))
// Fire: low roar + random crackles (loop for oven, kiln, forge, campfire).
sfx("fogo_loop", { dur: 6, loop: true, norm: -12 },
  noise({ color: "brown", dur: 6.5, env: [0.2, 0, 1, 0.2], filter: { type: "lp", cutoff: 700 }, vol: 0.55, tremolo: { rate: 0.7, depth: 0.25 } }),
  espalhar(70, 6, 440, (r, i) => noise({ dur: 0.003 + r() * 0.01, env: [0, 0.01, 0, 0.015], filter: { type: "hp", cutoff: 2000 + r() * 5000 }, vol: 0.2 + r() * 0.5, seed: 450 + i, pan: r() * 0.6 - 0.3 })))
// Monjolo: the wooden arm drops into the pilão: a deep woody thump.
sfx("monjolo", { norm: -7, fx: [reverb({ size: 0.5, mix: 0.18 })] },
  rangido(95, 120, 0.25, { cutoff: 500, vol: 0.12 }),
  at(0.3, baque(75, { body: 0.05, decay: 0.25, crack: 0.03, cutoff: 900, color: "brown", noise: 0.9, vol: 1, seed: 460 })),
  at(0.3, toc(220, { vol: 0.8 })))
sfx("oficina_pronta", { norm: -10, fx: [reverb({ size: 0.45, mix: 0.2 })] },
  toc(900, { vol: 0.6 }), at(0.08, [["G5", 0], ["C6", 0.08], ["E6", 0.16]].map(([n, t]) => at(t, sino(n, { ratio: 3.5, index: 1.4, decay: 0.3, vol: 0.35 })))))

// ---- food ------------------------------------------------------------------------------
sfx("comer", { norm: -13 }, [0, 0.16, 0.3].map((t, i) => at(t, noise({ color: "pink", dur: 0.05, env: [0.005, 0.04, 0.2, 0.03], filter: { type: "bp", cutoff: 1400 + i * 300, q: 1.5 }, vol: 0.5, seed: 470 + i }))),
  at(0.45, tone({ wave: "sine", freq: "C5", to: "E5", slide: 0.15, dur: 0.15, env: [0.02, 0.1, 0.4, 0.1], vol: 0.2 })))
// One bite of a dish (Lucas 2026-12-29): the teeth close at once, nothing sharp or wet. Low, round attacks and next to nothing
// above 2 kHz, so it never crackles, and both stay under `colher`.
const BOCADO = (cutoff) => [filter({ type: "hp", cutoff: 130, q: 0.6 }), filter({ type: "lp", cutoff, q: 0.6 })]
/** A soft puff of crust or crumb: rounded on both sides, so it gives instead of clicking. */
const miolo = (cutoff, dur, vol, seed) => noise({ color: "pink", dur: dur * 0.3, env: [dur * 0.3, dur * 0.7, 0, dur * 0.3], filter: { type: "bp", cutoff, q: 1.2 }, vol, seed })
/** Seeds whose crust comes out even, with no grain sticking out as a click. */
const CASCA = [23700, 20701, 21702]
// Held in the hand ("nhac"): the teeth meet with a muted knock, the crust gives in three uneven puffs, the mouth closes.
V3.forEach((i) => sfx("morder_" + (i + 1), { norm: -11, fx: BOCADO(1900 + i * 120) },
  tone({ wave: "sine", freq: 285 + i * 22, to: 165 + i * 10, slide: 0.05, dur: 0.02, env: [0.005, 0.045, 0, 0.03], vol: 0.3 }),
  miolo(1050 + i * 90, 0.05, 3.2, CASCA[i]),
  at([0.046, 0.054, 0.042][i], miolo(820 + i * 70, 0.055, 2.8, CASCA[i] + 10)),
  at([0.1, 0.096, 0.106][i], miolo(640 + i * 60, 0.075, 1.9, CASCA[i] + 20)),
  at(0.03, tone({ wave: "triangle", freq: 250 + i * 18, to: 185 + i * 12, slide: 0.13, dur: 0.09, env: [0.02, 0.09, 0.3, 0.07], filter: { type: "lp", from: 1300, to: 420, q: 0.8 }, vol: 0.13 }))))
// Candidates for another bite (Lucas 2026-12-29, he picks one; morder_1..3 is option A): B a crisp crust, C soft bread, D a cartoon chomp.
/** B: when each crumb breaks after the snap, thinning out: [seconds, level]. */
const MIGALHAS = [
  [[0.031, 0.8], [0.046, 0.5], [0.071, 0.62], [0.09, 0.36], [0.122, 0.3], [0.163, 0.16]],
  [[0.027, 0.6], [0.049, 0.78], [0.063, 0.42], [0.094, 0.45], [0.113, 0.22], [0.139, 0.25], [0.176, 0.12]],
  [[0.036, 0.75], [0.055, 0.45], [0.078, 0.55], [0.109, 0.28], [0.15, 0.2]],
]
V3.forEach((i) => sfx("morder_b_" + (i + 1), { norm: [-12.6, -12.4, -12.4][i], fx: [filter({ type: "hp", cutoff: 220, q: 0.6 }), filter({ type: "lp", cutoff: 4300, q: 0.6 })] },
  noise({ dur: 0.007, env: [0.002, 0.018, 0, 0.012], filter: { type: "lp", from: 4600, to: 1500, q: 0.6 }, vol: 1, seed: [800, 801, 804][i] }),
  noise({ color: "pink", dur: 0.012, env: [0.002, 0.035, 0, 0.02], filter: { type: "lp", cutoff: 1300, q: 0.6 }, vol: 1.8, seed: [810, 811, 816][i] }),
  at(0.012, noise({ color: "pink", dur: 0.03, env: [0.012, 0.12, 0, 0.05], filter: { type: "lp", from: 2400, to: 900, q: 0.6 }, vol: 0.45, seed: 815 + i })),
  MIGALHAS[i].map(([t, vol], k) => at(t, noise({ dur: 0.003, env: [0.001, 0.007 + (k % 3) * 0.002, 0, 0.005], filter: { type: "bp", cutoff: [2300, 1700, 2900, 1400][(k + i) % 4], q: 0.7 }, vol: vol * 0.8, seed: 820 + i * 10 + k })))))
// C: soft bread or cake, the mouth closing on a cushion of breath; no click, its body where a phone's speaker plays.
V3.forEach((i) => sfx("morder_c_" + (i + 1), { norm: -14.5, fx: [filter({ type: "hp", cutoff: 170, q: 0.6 }), filter({ type: "lp", cutoff: 1500, q: 0.6 })] },
  tone({ wave: "sine", freq: 640 + i * 35, to: 400 + i * 25, slide: 0.15, dur: 0.09, env: [0.005, 0.08, 0.25, 0.08], vol: 0.32 }),
  tone({ wave: "sine", freq: 300 + i * 15, to: 190 + i * 10, slide: 0.16, dur: 0.1, env: [0.005, 0.09, 0.3, 0.08], vol: 0.26 }),
  noise({ color: "pink", dur: 0.08, env: [0.005, 0.07, 0.3, 0.09], filter: { type: "bp", from: 1000, to: 520, q: 0.6 }, vol: 1.5, seed: [874, 872, 879][i] })))
// D: a round "tchomp" falling, then a tiny pop rising as the mouth closes.
V3.forEach((i) => sfx("morder_d_" + (i + 1), { norm: [-12.4, -11.6, -12][i], fx: [filter({ type: "hp", cutoff: 170, q: 0.6 }), filter({ type: "lp", cutoff: 3600, q: 0.6 })] },
  noise({ color: "pink", dur: 0.012, env: [0.002, 0.026, 0, 0.014], filter: { type: "lp", cutoff: 2600, q: 0.6 }, vol: 1.3, seed: 870 + i }),
  tone({ wave: "sine", freq: 980 + i * 60, to: 290 + i * 25, slide: 0.06, dur: 0.03, env: [0.002, 0.05, 0.15, 0.03], vol: 0.6 }),
  tone({ wave: "triangle", freq: 245 + i * 15, to: 165 + i * 10, slide: 0.07, dur: 0.02, env: [0.003, 0.06, 0, 0.03], vol: 0.3 }),
  at([0.108, 0.118, 0.1][i], tone({ wave: "sine", freq: 430 + i * 30, to: 760 + i * 50, slide: 0.03, dur: 0.018, env: [0.003, 0.025, 0, 0.02], vol: 0.28 }))))
// Out of a bowl, a plate or a jar ("nhom"): the lips close on it and a short warm hum falls; hardly any breath, no slurp.
// Its body is in the partials at 500 to 1100 Hz: a phone's speaker plays nothing of the low hum.
V3.forEach((i) => sfx("saborear_" + (i + 1), { norm: -13.4, fx: BOCADO(1500 + i * 80) },
  tone({ wave: "sine", freq: 230 + i * 14, to: 175 + i * 10, slide: 0.05, dur: 0.02, env: [0.008, 0.05, 0, 0.03], vol: 0.25 }),
  miolo(620 + i * 60, 0.05, 0.5, 730 + i),
  tone({ wave: "triangle", freq: 255 + i * 20, to: [178, 200, 205][i], slide: 0.2, dur: 0.13, env: [0.022, 0.1, 0.45, 0.09], filter: { type: "lp", from: 1250, to: 380, q: 1.1 }, vol: 0.36 }),
  tone({ wave: "sine", freq: 510 + i * 40, to: [356, 400, 410][i], slide: 0.2, dur: 0.1, env: [0.025, 0.11, 0.3, 0.08], vol: 0.4 }),
  tone({ wave: "sine", freq: 765 + i * 60, to: [534, 600, 615][i], slide: 0.2, dur: 0.08, env: [0.022, 0.1, 0.2, 0.07], vol: 0.3 }),
  tone({ wave: "sine", freq: 1020 + i * 80, to: [712, 800, 820][i], slide: 0.2, dur: 0.05, env: [0.02, 0.07, 0.1, 0.05], vol: 0.12 })))
sfx("cafe", { norm: -13, fx: [reverb({ size: 0.35, mix: 0.15 })] },
  noise({ color: "pink", dur: 0.5, env: [0.05, 0.2, 0.6, 0.1], filter: { type: "bp", from: 1200, to: 2200, q: 1 }, vol: 0.35 }),
  espalhar(6, 0.45, 480, (r) => bolha(400 + r() * 400, { vol: 0.15 })),
  at(0.6, toc(700, { vol: 0.5 })), at(0.75, tone({ wave: "sine", freq: "G4", to: "C5", slide: 0.2, dur: 0.2, env: [0.03, 0.1, 0.5, 0.2], vol: 0.18 })))

// ---- the mine (#184) ------------------------------------------------------------------------
// The cart's ride is 5 tiles of rail in 400 ms with a joint every 0.35 tiles (client CART_RIDE_FEEL): the clacks are
// timed on that motion. Rolling out eases in (clacks speed up, fading as it leaves); rolling in eases out (clacks
// slow down, growing nearer), and carrinho_baque lands when it stops.
const CART_MS = 0.4, CART_TILES = 5, CART_JOINT = 0.35
const JOINTS = Math.floor(CART_TILES / CART_JOINT)
const clack = (f, vol, seed) => [
  tone({ wave: "fm", freq: f, fm: { ratio: 2.7, index: 1.6, decay: 0.015 }, dur: 0.006, env: [0.0005, 0.03, 0, 0.03], vol: vol * 0.5 }),
  noise({ dur: 0.012, env: [0.0005, 0.02, 0, 0.02], filter: { type: "bp", cutoff: 1600, q: 1.3 }, vol, seed }),
  tone({ wave: "sine", freq: 140, to: 100, dur: 0.01, env: [0.001, 0.04, 0, 0.02], vol: vol * 0.6 }),
]
sfx("carrinho_sai", { norm: -10, fx: [reverb({ size: 0.55, mix: 0.25 })] },
  noise({ color: "brown", dur: CART_MS, env: [0.01, 0.1, 0.8, 0.15], filter: { type: "lp", from: 400, to: 1400 }, vol: 0.4, seed: 1000 }),
  Array.from({ length: JOINTS }, (_, k) => at(CART_MS * Math.sqrt(((k + 1) * CART_JOINT) / CART_TILES), clack(900 + (k % 2) * 160, 0.9 * (1 - k / JOINTS) + 0.15, 1001 + k))))
sfx("carrinho_chega", { norm: -10, fx: [reverb({ size: 0.55, mix: 0.25 })] },
  noise({ color: "brown", dur: CART_MS, env: [0.12, 0.1, 0.8, 0.05], filter: { type: "lp", from: 1400, to: 400 }, vol: 0.4, seed: 1020 }),
  Array.from({ length: JOINTS }, (_, k) => at(CART_MS * (1 - Math.sqrt(((JOINTS - k) * CART_JOINT) / CART_TILES)), clack(900 + (k % 2) * 160, 0.15 + 0.85 * (k / JOINTS), 1021 + k))))
// The cart stops: iron tub on its stops, a heavy wooden-iron thud and a short chain rattle.
sfx("carrinho_baque", { norm: -8, fx: [reverb({ size: 0.55, mix: 0.22 })] },
  baque(75, { body: 0.05, decay: 0.2, crack: 0.03, cutoff: 900, color: "brown", noise: 1, vol: 1, seed: 1040 }),
  tone({ wave: "fm", freq: 420, fm: { ratio: 2.76, index: 2.2, decay: 0.08 }, dur: 0.02, env: [0.001, 0.25, 0, 0.2], vol: 0.18 }),
  at(0.05, espalhar(5, 0.15, 1041, (r) => tone({ wave: "fm", freq: 1500 + r() * 900, fm: { ratio: 3.1, index: 1.5, decay: 0.02 }, dur: 0.005, env: [0.0005, 0.03, 0, 0.03], vol: 0.1 + r() * 0.1 }))))
// The boarded mouth rattled by a step (#184): nailed planks creak and knock twice in their frame (MINE_MOUTH_FEEL,
// two jolts of 50 ms there and back), then a low groan.
sfx("tabuas_rangem", { norm: -11, fx: [reverb({ size: 0.6, damp: 0.5, mix: 0.3 })] },
  toc(330, { vol: 0.6 }), at(0.1, toc(300, { vol: 0.5 })),
  at(0.02, rangido(120, 95, 0.32, { cutoff: 600, vol: 0.32 })),
  at(0.2, rangido(85, 70, 0.3, { cutoff: 420, vol: 0.2 })))

// A crystal of the deep floors rung by a tap: clear and glassy, ringing on in the cave. The tall cluster is struck once
// and a smaller point answers; the low one is a quick "tlin-tlin". The game tunes each crystal to a note of its own
// (client CRYSTAL_NOTES, up to 7 semitones either way), so any tapped in a row make a tune: keep the roots, C and G.
const CRISTAL_HZ = { C6: 1046.5, E6: 1318.5, G6: 1568, B6: 1975.5, D7: 2349.3 }
const cristal = (f, seed, o = {}) => {
  const vol = o.vol ?? 1, ring = o.ring ?? 0.9, pan = o.pan ?? 0
  return [
    tone({ wave: "sine", freq: f, dur: 0.01, env: [0.001, ring, 0, ring * 0.5], vol: vol * 0.62, pan }),
    tone({ wave: "sine", freq: f * 1.003, dur: 0.01, env: [0.004, ring * 0.8, 0, ring * 0.4], vol: vol * 0.2, pan }),
    tone({ wave: "sine", freq: f * 2.32, dur: 0.01, env: [0.0008, ring * 0.32, 0, ring * 0.2], vol: vol * 0.2, pan }),
    tone({ wave: "sine", freq: f * 4.25, dur: 0.01, env: [0.0005, ring * 0.1, 0, 0.05], vol: vol * 0.08, pan }),
    noise({ dur: 0.003, env: [0.0005, 0.008, 0, 0.006], filter: { type: "bp", cutoff: 5200, q: 1.5 }, vol: vol * 0.1, pan, seed }),
  ]
}
const GRUTA = () => reverb({ size: 0.72, damp: 0.4, mix: 0.26 })
;[[CRISTAL_HZ.E6, 0.1], [CRISTAL_HZ.G6, 0.13]].forEach(([answer, t], i) => sfx("cristal_alto_" + (i + 1), { norm: -11, fx: [GRUTA()] },
  cristal(CRISTAL_HZ.C6, 1050 + i, { ring: 1 }), at(t, cristal(answer, 1052 + i, { ring: 0.6, vol: 0.34, pan: 0.18 }))))
;[[CRISTAL_HZ.D7, 0.07], [CRISTAL_HZ.B6, 0.09]].forEach(([answer, t], i) => sfx("cristal_baixo_" + (i + 1), { norm: -13, fx: [GRUTA()] },
  cristal(CRISTAL_HZ.G6, 1054 + i, { ring: 0.55 }), at(t, cristal(answer, 1056 + i, { ring: 0.4, vol: 0.45, pan: -0.18 }))))

// ---- the trail (#337) ------------------------------------------------------------------------
// The biome sign (client BIOME_SIGN, 2.9 s): it drops on two cords for 0.4 s, jolts to a stop (cords snap taut, the
// plank knocks), swings out and back (soft cord creaks at the turns), and much later placa_sobe as it rises away.
sfx("placa_desce", { norm: -12, fx: [reverb({ size: 0.35, mix: 0.15 })] },
  noise({ dur: 0.36, env: [0.08, 0.2, 0.4, 0.08], filter: { type: "bp", from: 900, to: 2200, q: 1.2 }, vol: 0.18, seed: 1060 }),
  at(0.4, toc(520, { vol: 0.6 })), at(0.4, toc(470, { vol: 0.35, pan: 0.2 })),
  at(0.39, tone({ wave: "sine", freq: 210, to: 160, dur: 0.02, env: [0.001, 0.05, 0, 0.03], vol: 0.35 })),
  at(0.55, rangido(260, 300, 0.12, { cutoff: 1400, vol: 0.1 })),
  at(0.85, rangido(300, 250, 0.12, { cutoff: 1400, vol: 0.07 })))
sfx("placa_sobe", { norm: -15 },
  noise({ dur: 0.38, env: [0.04, 0.2, 0.5, 0.1], filter: { type: "bp", from: 1800, to: 900, q: 1.2 }, vol: 0.18, seed: 1070 }),
  rangido(240, 290, 0.15, { cutoff: 1400, vol: 0.08 }))

// Coop (#227). Each bica event gets a whole flurry. Space events at least 300 ms apart.
const graos = (count, span, seed) => espalhar(count, span, seed, (r, i) =>
  noise({ dur: 0.008, env: [0.001, 0.007, 0.1, 0.012], filter: { type: "bp", cutoff: 1700 + r() * 3600, q: 2 }, vol: 0.13 + r() * 0.19, seed: seed + i }))
const bicada = (freq, vol, seed) => [toc(freq, { vol, seed }), at(0.01, graos(4, 0.047, seed + 1))]
sfx("bicar_1", { norm: -14 }, bicada(715, 0.9, 710), at(0.092, bicada(835, 0.6, 720)), at(0.18, bicada(680, 0.76, 730)))
sfx("bicar_2", { norm: -14 }, bicada(620, 0.68, 740), at(0.163, bicada(785, 0.92, 750)))

// One crank turn per 300 ms. The axle strains before the grain breaks.
const voltaMoedor = (freq, seed) => [
  toc(freq * 2, { vol: 0.4, seed }),
  rangido(freq, freq * 1.46, 0.16, { cutoff: 760, vol: 0.56 }),
  at(0.08, noise({ color: "brown", dur: 0.16, env: [0.05, 0.09, 0.35, 0.05], filter: { type: "bp", from: 1650, to: 480, q: 1 }, vol: 1.2, seed: seed + 1 })),
  at(0.115, graos(22, 0.16, seed + 2)),
]
sfx("moedor", { norm: -12 }, voltaMoedor(132, 760), at(0.3, voltaMoedor(117, 790)))

// Barn (#240). A short stream hitting a hollow pail, one per jato, softer than footsteps.
;[0, 1].forEach((i) => sfx("ordenhar_" + (i + 1), { norm: -17 },
  noise({ color: "pink", dur: 0.138 + i * 0.014, env: [0.014, 0.06, 0.68, 0.048], filter: { type: "bp", from: 3100, to: 1100 + i * 180, q: 0.9 }, vol: 0.85, seed: 820 + i }),
  at(0.022, caixaOca(263 + i * 17, { vol: 0.12 })),
  at(0.02, espalhar(7, 0.13, 830 + i, (r) => bolha(430 + r() * 650, { up: 1.2 + r() * 0.5, slide: 0.02, dur: 0.018, vol: 0.055 + r() * 0.045 })))))

// The screw binds, shifts under load and settles into a low wooden stop.
sfx("prensa", { norm: -12 },
  rangido(106, 158, 0.16, { cutoff: 670, vol: 0.32 }),
  at(0.175, toc(325, { vol: 0.26, seed: 838 }), rangido(139, 166, 0.08, { cutoff: 800, vol: 0.26 })),
  at(0.29, rangido(138, 94, 0.21, { cutoff: 555, vol: 0.33 })),
  noise({ color: "brown", dur: 0.49, env: [0.06, 0.19, 0.65, 0.05], filter: { type: "bp", from: 740, to: 310, q: 1.6 }, vol: 0.75, seed: 840 }),
  at(0.46, caixaOca(161, { vol: 0.22 })), at(0.51, toc(310, { vol: 0.4, seed: 841 })))

// Dawn irrigation: a hollow bamboo rush, then two drops as the flow subsides.
sfx("bica_agua", { norm: -17 },
  noise({ color: "pink", dur: 1.19, env: [0.09, 0.5, 0.75, 0.24], filter: { type: "bp", from: 770, to: 1400, q: 0.85 }, vol: 0.6, seed: 2791 }),
  noise({ color: "pink", dur: 1, env: [0.12, 0.3, 0.7, 0.22], filter: { type: "bp", cutoff: 385, q: 5 }, vol: 0.8, seed: 2792 }),
  espalhar(34, 1.13, 2793, (r) => bolha(310 + r() * 560, { up: 1.25 + r() * 0.35, vol: 0.05 + r() * 0.12 })),
  at(1.21, bolha(485, { vol: 0.12 })), at(1.39, bolha(630, { vol: 0.075 })))

// Bats leaving the slate. A little leather snap on each downstroke and a softer rustle coming back.
// One sound per roost, with faster overlapping wings for the larger colonies.
const batWing = (t, vol, pan, seed) => at(t,
  noise({ color: "pink", dur: 0.078, env: [0.024, 0.05, 0.2, 0.055], filter: { type: "bp", from: 1550, to: 360, q: 0.85 }, vol, pan, seed }),
  at(0.024, noise({ dur: 0.021, env: [0.006, 0.015, 0.2, 0.023], filter: { type: "bp", from: 2600, to: 740, q: 1.1 }, vol: vol * 0.37, pan, seed: seed + 1 })),
  at(0.124, noise({ color: "pink", dur: 0.054, env: [0.018, 0.03, 0.3, 0.032], filter: { type: "bp", from: 410, to: 1350, q: 1.2 }, vol: vol * 0.55, pan, seed: seed + 2 })))
const batCall = (t, hz, pan) => at(t,
  tone({ wave: "sine", freq: hz, to: hz * 0.53, slide: 0.047, dur: 0.042, env: [0.008, 0.03, 0.25, 0.022], vol: 0.048, pan }),
  tone({ wave: "sine", freq: hz * 1.54, to: hz * 0.86, slide: 0.04, dur: 0.035, env: [0.008, 0.025, 0.25, 0.017], vol: 0.015, pan }))
;["morcego", "revoada"].forEach((id, i) => sfx(id, { norm: i ? -14 : -16, fx: [GRUTA()] },
  batCall(0.03, 3800, -0.1), batCall(0.124, 4350, -0.13),
  [0.22, 0.5, 0.76, 1.06, 1.33, 1.57, 1.82].map((t, j) => batWing(t, [0.6, 0.9, 1, 0.86, 0.6, 0.38, 0.19][j], 0.32 - j * 0.1, 1190 + j * 3)),
  i ? [batCall(0.6, 3300, 0.26), batCall(0.67, 3550, 0.27),
    [0.33, 0.6, 0.94, 1.15, 1.44, 1.72, 1.94, 2.27].map((t, j) => batWing(t, [0.55, 0.77, 0.93, 1, 0.82, 0.64, 0.37, 0.18][j], j * 0.1 - 0.37, 1220 + j * 3))] : []))
