// Ambience beds per biome, night and village (24 s loops), and the far calls the client scatters over them at
// random (canto_*: birds by day, owl and frogs at night, a far dog and hens in the village; constants/audio.ts
// PLACE_SOUNDS). Beds carry no birds: a bird baked into a 24 s loop sings again every 24 s and soon tires the ear
// (Lucas 2026-12-10: farm birds too many, softer and more sporadic).

const AMB = 24
const AR = () => reverb({ size: 0.7, damp: 0.6, mix: 0.25 })

// Bird calls (own, generic): sabiá-like phrase, bem-te-vi-like three notes, small twitter.
const canto = (r, pan) => {
  const f = 2200 + r() * 1300, kind = Math.floor(r() * 3)
  if (kind === 0) return [0, 0.16, 0.3].map((t, i) => at(t, piu(f * (1 + i * 0.12), f * (1.05 + i * 0.1), 0.1, { vib: 18, depth: 0.4, vol: 0.18, pan })))
  if (kind === 1) return [at(0, piu(f, f * 1.3, 0.08, { vol: 0.2, pan })), at(0.14, piu(f * 1.4, f * 1.2, 0.12, { vol: 0.2, pan })), at(0.32, piu(f * 1.25, f * 0.95, 0.22, { vib: 9, vol: 0.2, pan }))]
  return Array.from({ length: 5 + Math.floor(r() * 4) }, (_, i) => at(i * 0.06, piu(f * 1.5, f * 1.9, 0.035, { vol: 0.12, pan })))
}
// Water: river flow = several band-passed noises + bubbles.
const correnteza = (vol, seed) => [
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 900, q: 0.6 }, tremolo: { rate: 0.21, depth: 0.25 }, vol: vol }),
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 2600, q: 1 }, tremolo: { rate: 0.33, depth: 0.35 }, vol: vol * 0.4, pan: 0.3 }),
  espalhar(220, AMB, seed, (r) => bolha(350 + r() * 900, { up: 1.3 + r() * 0.6, vol: 0.04 + r() * 0.06, pan: r() * 1.4 - 0.7 })),
]
// Frogs: low croaks (pulsed band-passed saw).
const sapo = (r, pan) => tone({ wave: "saw", freq: 110 + r() * 60, dur: 0.18, env: [0.01, 0.05, 0.8, 0.05], tremolo: { rate: 28 + r() * 10, depth: 0.9 }, filter: { type: "bp", cutoff: 600, q: 2 }, vol: 0.2, pan })
// Crickets: short chirp bursts at ~4.5 kHz; cicada: a long buzzing swell.
const grilo = (f, pan, n = 3) => Array.from({ length: n }, (_, i) => at(i * 0.05, tone({ wave: "sine", freq: f, dur: 0.025, env: [0.003, 0.01, 0.8, 0.01], tremolo: { rate: 200, depth: 0.6 }, vol: 0.05, pan })))
const cigarra = (r, pan) => noise({ freq: 8000 + r() * 1500, dur: 3 + r() * 3, env: [1.2, 1, 0.8, 1.5], filter: { type: "bp", cutoff: 5500 + r() * 800, q: 4 }, tremolo: { rate: 60, depth: 0.5 }, vol: 0.12, pan })
const folhas = (vol, seed) => noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 2500, q: 0.6 }, tremolo: { rate: 0.0833, depth: 0.7 }, vol, seed })

sfx("amb_rio", { dur: AMB, loop: true, norm: -14, fx: [AR()] },
  correnteza(0.35, 800),
  espalhar(10, AMB, 802, (r) => sapo(r, r() * 1.2 - 0.6)))
sfx("amb_mata", { dur: AMB, loop: true, norm: -14, fx: [AR()] },
  folhas(0.12, 810),
  espalhar(3, AMB, 812, (r) => cigarra(r, r() * 1.2 - 0.6)),
  // a woodpecker-ish knock now and then
  espalhar(3, AMB - 1, 813, (r) => Array.from({ length: 6 }, (_, i) => at(i * 0.07, toc(700 + r() * 200, { vol: 0.25 })))))
sfx("amb_serra", { dur: AMB, loop: true, norm: -12, fx: [AR()] },
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 600, q: 0.7 }, tremolo: { rate: 0.0833, depth: 0.6 }, vol: 0.5 }),
  // a hawk's high cry, far
  at(9, piu(2900, 2300, 0.7, { vib: 6, depth: 0.3, vol: 0.12, pan: -0.5 })), at(9.9, piu(2800, 2100, 0.5, { vol: 0.08, pan: -0.5 })))
sfx("amb_campo", { dur: AMB, loop: true, norm: -13, fx: [AR()] },
  folhas(0.1, 830),
  espalhar(5, AMB, 831, (r) => cigarra(r, r() * 1.4 - 0.7)),
  // a seriema-like far call (own): a rising series
  at(15, Array.from({ length: 7 }, (_, i) => at(i * 0.18, piu(900 + i * 60, 1100 + i * 70, 0.12, { vol: 0.08, pan: 0.6 })))))
// Farm night (Lucas 2026-12-10, "fazenda viva"): a low breeze and soft crickets; frogs and the owl come as calls.
sfx("amb_noite", { dur: AMB, loop: true, norm: -16, fx: [AR()] },
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 400, q: 0.5 }, tremolo: { rate: 0.0833, depth: 0.4 }, vol: 0.12 }),
  espalhar(48, AMB, 840, (r) => grilo(4300 + r() * 600, r() * 1.6 - 0.8, 2 + Math.floor(r() * 3))),
  espalhar(6, AMB, 841, (r) => sapo(r, r() * 1.4 - 0.7)))
// Village by day: a murmur of people (many soft vowel-ish voices) over a low street hum; hens and birds come as calls.
sfx("amb_vila", { dur: AMB, loop: true, norm: -14, fx: [AR()] },
  espalhar(140, AMB, 850, (r, i) => voz(140 + r() * 120, 120 + r() * 140, 0.12 + r() * 0.25, { formant: 500 + r() * 700, formant2: 1500 + r() * 800, q: 2, env: [0.03, 0.05, 0.7, 0.05], vol: 0.025, breath: 0.4, pan: r() * 1.4 - 0.7, seed: 860 + i })),
  noise({ color: "brown", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "lp", cutoff: 500 }, vol: 0.15 }))
// Village by night (Lucas 2026-12-10, "vila vazia"): nobody about, a breeze down the slope, crickets far off; a far
// dog barks now and then as a call.
sfx("amb_vila_noite", { dur: AMB, loop: true, norm: -20, fx: [reverb({ size: 0.85, damp: 0.6, mix: 0.3 })] },
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 500, q: 0.6 }, tremolo: { rate: 0.0833, depth: 0.6 }, vol: 0.14 }),
  espalhar(20, AMB, 870, (r) => grilo(4000 + r() * 500, r() * 1.2 - 0.6, 2 + Math.floor(r() * 2))))

// Bilu peeks round the trunk. Two wet tongue clicks, a breath and a quicker, smaller reply.
// The skin of the mouth makes a sharp little snap over the falling hollow of the throat.
function estaloBilu(freq, vol, seed) {
  return [
    noise({ color: "pink", seed, dur: 0.009, env: [0.001, 0.006, 0.13, 0.009], vol: vol * 0.8,
      filter: { type: "bp", cutoff: freq * 2.2, q: 1.2 } }),
    tone({ wave: "fm", fm: { ratio: 1.63, index: 1.8, decay: 0.008 }, freq, to: freq * 0.37, slide: 0.028,
      dur: 0.029, env: [0.0015, 0.021, 0.09, 0.017], vol, jitter: 0.018, seed }),
    at(0.009, tone({ wave: "sine", freq: freq * 0.37, to: freq * 0.21, slide: 0.041, dur: 0.043,
      env: [0.003, 0.035, 0.1, 0.023], vol: vol * 0.52 })),
  ]
}
sfx("bilu_estalos", { norm: -10, fx: [reverb({ size: 0.31, damp: 0.66, mix: 0.16 })] },
  estaloBilu(1360, 0.89, 960),
  at(0.093, estaloBilu(1080, 0.74, 961)),
  at(0.16, noise({ color: "pink", seed: 962, dur: 0.21, env: [0.07, 0.11, 0.12, 0.06], vol: 0.105,
    filter: { type: "bp", from: 910, to: 1560, q: 2.4 } })),
  at(0.398, estaloBilu(1190, 0.87, 963)),
  at(0.472, estaloBilu(1530, 0.68, 964)),
  at(0.525, estaloBilu(1420, 0.51, 965)))

// ---- far calls (one-shots the client scatters at random over the beds) --------------------------------------------
// Quiet (-24 dBFS peak, the short knocks of frogs, dogs and hens -22) and wet so they sit back in the bed: the ear should notice one now and then, never a flock.
const LONGE = () => reverb({ size: 0.8, damp: 0.6, mix: 0.4 })
const CALL = (norm = -24) => ({ norm, fx: [LONGE()] })
Array.from({ length: 6 }, (_, i) => sfx(`canto_passaro_${i + 1}`, CALL(), canto(rng(880 + i), [-0.5, 0.4, -0.2, 0.6, 0.1, -0.6][i])))
// A low, breathy onset opens into a round, wavering vowel. The falling tail comes back off the hills.
function uivo(peak, hold, pan, seed) {
  const throat = (freq, to, dur, env, vol, air, vibrato, key) => [
    tone({ wave: "sine", freq, to, dur, env, vol, pan, vibrato, jitter: 0.008, shimmer: 0.11, seed: key }),
    tone({ wave: "saw", freq, to, dur, env, vol: vol * 0.89, pan, vibrato, jitter: 0.008, shimmer: 0.11, seed: key, filter: { type: "bp", cutoff: 860, q: 1.6 } }),
    noise({ color: "pink", dur, env, vol: air, pan, seed: key, filter: { type: "bp", cutoff: 690, q: 1.2 } }),
  ]
  return [
    throat(peak * 0.48, peak, 0.41, [0.1, 0.3, 1, 0.22], 0.8, 0.85, { rate: 8, depth: 0.36 }, seed),
    at(0.32, throat(peak * 1.012, peak * 0.87, hold, [0.21, hold * 0.7, 0.59, 0.29], 1, 0.42, { rate: 4.9, depth: 0.28, delay: 0.46 }, seed + 1)),
    at(0.32 + hold - 0.05, throat(peak * 0.88, peak * 0.52, 0.74, [0.23, 0.39, 0.39, 0.56], 0.52, 0.6, { rate: 4.7, depth: 0.31 }, seed + 2)),
  ]
}
sfx("canto_uivo_1", CALL(-20), uivo(476, 1.76, -0.3, 1401))
sfx("canto_uivo_2", CALL(-20), uivo(399, 1.34, 0.26, 1411))

sfx("canto_coruja_1", CALL(),
  tone({ wave: "sine", freq: 400, to: 370, dur: 0.25, env: [0.05, 0.1, 0.6, 0.15], vol: 0.6, pan: 0.5 }),
  at(0.5, tone({ wave: "sine", freq: 380, to: 330, dur: 0.45, env: [0.05, 0.1, 0.6, 0.25], vibrato: { rate: 5, depth: 0.2 }, vol: 0.5, pan: 0.5 })))
sfx("canto_coruja_2", CALL(),
  tone({ wave: "sine", freq: 360, to: 330, dur: 0.6, env: [0.08, 0.1, 0.6, 0.3], vibrato: { rate: 4, depth: 0.25 }, vol: 0.6, pan: -0.4 }))
Array.from({ length: 2 }, (_, i) => sfx(`canto_sapo_${i + 1}`, CALL(-22),
  Array.from({ length: 3 + i }, (_, k) => at(k * 0.32, sapo(rng(892 + i * 7 + k), i ? -0.4 : 0.4)))))
// A far dog: the yard dog's bark, low-passed and wet.
const latidoLonge = (f, seed) => [
  voz(f, f * 0.75, 0.09, { formant: 800, formant2: 1800, q: 1.4, env: [0.004, 0.06, 0.5, 0.05], vol: 0.8, breath: 0.3, seed }),
]
sfx("canto_cao_1", CALL(-22), latidoLonge(320, 894), at(0.3, latidoLonge(300, 895)))
sfx("canto_cao_2", CALL(-22), latidoLonge(360, 896), at(0.26, latidoLonge(340, 897)), at(0.52, latidoLonge(330, 898)))
// Village hens, across the square.
sfx("canto_galinha_1", CALL(-22), [0, 0.1].map((t, i) => at(t, voz(600, 540, 0.05, { formant: 1500, env: [0.005, 0.03, 0.6, 0.02], vol: 0.6, pan: 0.4, seed: 899 + i }))))
sfx("canto_galinha_2", CALL(-22), [0, 0.12, 0.22].map((t, i) => at(t, voz(560 + i * 20, 520, 0.06, { formant: 1500, env: [0.005, 0.03, 0.6, 0.02], vol: 0.6, pan: -0.3, seed: 901 + i }))))

// Greenhouse: warm air under the farm music, with condensation falling from the roof.
sfx("estufa", { dur: AMB, loop: true, norm: -20, fx: [AR()] },
  noise({ color: "pink", dur: AMB + 0.5, env: [0.4, 0, 1, 0.4], filter: { type: "bp", cutoff: 280, q: 2.4 }, tremolo: { rate: 0.125, depth: 0.2 }, vol: 0.45, seed: 2796 }),
  espalhar(12, AMB, 2797, (r) => bolha(610 + r() * 460, { up: 1.45, vol: 0.06 + r() * 0.055, pan: r() - 0.5 })))

// The restored belfry at dawn: a bronze strike, a low hum and a slowly beating fifth.
sfx("sino", { dur: 4.4, norm: -6, fx: [reverb({ size: 0.82, damp: 0.42, mix: 0.33 })] },
  sino(392, { ratio: 2.76, index: 1.35, fmDecay: 0.14, dur: 0.05, decay: 1.4, release: 1.6, vol: 0.5 }),
  ...[[196, 0.42], [392, 0.55], [466, 0.19], [587, 0.12], [588, 0.12], [784, 0.11]].map(([freq, vol]) =>
    tone({ wave: "sine", freq, dur: 0.08, env: [0.009, 2.1, 0, 2.9], vol })))

// Morro de todos (#320). The frogs are mixed independently as the player follows the western stream.
sfx("amb_morro_aves", { dur: AMB, loop: true, norm: -16, fx: [AR()] },
  folhas(0.16, 1320),
  espalhar(8, AMB - 2, 1321, (r) => canto(r, r() * 1.4 - 0.7)),
  at(10, Array.from({ length: 5 }, (_, i) => at(i * 0.086, toc(630 + 20 * i, { vol: 0.15 })))))
sfx("amb_morro_cigarras", { dur: AMB, loop: true, norm: -18, fx: [AR()] },
  folhas(0.12, 1322),
  espalhar(7, AMB - 4, 1323, (r) => cigarra(r, r() * 1.5 - 0.75)),
  espalhar(6, AMB - 1, 1324, (r) => grilo(4040 + r() * 400, r() - 0.5, 2)))
sfx("amb_morro_grilos", { dur: AMB, loop: true, norm: -19, fx: [AR()] },
  folhas(0.07, 1325),
  espalhar(34, AMB - 1, 1326, (r) => grilo(4000 + r() * 640, r() * 1.7 - 0.85, 2 + Math.floor(r() * 3))))
sfx("amb_morro_sapos", { dur: AMB, loop: true, norm: -19, fx: [AR()] },
  correnteza(0.15, 1327),
  espalhar(9, AMB - 1, 1328, (r) => sapo(r, -0.6 + r() * 0.8)))
