// Decoration (#287). The game chooses a variant and handles distance and timing (#283).
{
  // Loose tubes, struck unevenly. The last note is always the lightest.
  const chimes = [
    [[0, "D5"], [0.12, "A5"], [0.41, "E5"]],
    [[0, "A5"], [0.07, "B5"], [0.19, "F#5"], [0.52, "D5"]],
    [[0, "E5"], [0.23, "D5"], [0.37, "A5"]],
  ]
  chimes.forEach((hits, i) => sfx("sino_vento_" + (i + 1), { norm: -11, fx: [reverb({ size: 0.35, mix: 0.13 })] },
    hits.map(([t, note], j) => at(t, sino(note, {
      ratio: 2.76, index: 0.85, fmDecay: 0.06, dur: 0.18, decay: 0.55, release: 0.65,
      vol: 0.72 ** j, pan: j % 2 ? 0.16 : -0.16,
    })))))
}

{
  // A nasal quack with a quick scoop into the falling, breathier syllable.
  function quack(hz, length, seed) {
    const bill = { formant: 1080, formant2: 1950, q: 2.7, breath: 0.32, seed }
    return [
      voz(hz * 0.68, hz, 0.038, { ...bill, env: [0.009, 0.02, 0.8, 0.01] }),
      at(0.034, voz(hz, hz * 0.55, length, { ...bill, env: [0.006, length, 0.24, 0.04], vib: 26, depth: 0.48 })),
    ]
  }
  sfx("pato_1", { norm: -9 }, quack(356, 0.19, 2871))
  sfx("pato_2", { norm: -9 }, quack(386, 0.12, 2872), at(0.21, quack(318, 0.17, 2873)))
}

// A hollow pottery call, deliberately smaller than the farm's galo.
sfx("galo_barro", { norm: -11, fx: [reverb({ size: 0.28, mix: 0.1 })] },
  toc(510, { vol: 0.18, seed: 2874 }),
  voz(470, 595, 0.11, { formant: 1130, seed: 2878 }),
  at(0.14, voz(615, 688, 0.14, { formant: 1230, seed: 2879 })),
  at(0.31, voz(735, 683, 0.49, { formant: 1390, vib: 7, depth: 0.28, seed: 2880 })),
  at(0.31, piu(735, 683, 0.49, { vib: 7, depth: 0.28, vol: 0.12 })),
  at(0.82, voz(674, 379, 0.24, { formant: 1150, seed: 2881 })))

// Rope and wood taking weight on a half swing.
sfx("balanco", { norm: -11 },
  tone({ wave: "triangle", freq: 244, to: 388, slide: 0.29, dur: 0.32, vibrato: { rate: 17, depth: 0.8 },
    tremolo: { rate: 31, depth: 0.65 }, env: [0.045, 0.24, 0.34, 0.09], vol: 0.23 }),
  noise({ color: "pink", seed: 2876, dur: 0.3, filter: { type: "bp", from: 580, to: 1150, q: 2 },
    env: [0.05, 0.23, 0.3, 0.1], vol: 0.7 }),
  at(0.3, toc(189, { vol: 0.07, seed: 2877 })))

{
  // Paired steel strings slightly apart, ending in a rolled D chord.
  const lick = [146.83, 220, 293.66, 369.99, 440, 493.88, 440, 369.99, 329.63, 277.18, 220]
  const pick = (t, hz, ring) => at(t,
    corda(hz, ring, { damp: 0.38, bright: 0.63 }),
    at(0.006, corda(hz * 1.004, ring, { vol: 0.7, damp: 0.42, pan: 0.12 })))
  sfx("viola_ponteio", { norm: -8, fx: [filter({ type: "lp", cutoff: 5400 })] },
    lick.map((hz, i) => pick(i * 0.156, hz, 0.43)),
    [146.83, 220, 293.66, 369.99, 440].map((hz, i) => pick(1.88 + i * 0.022, hz, 0.98)))
}

// Eight bars in D. A second course answers in thirds above a thumb-picked bass.
// Keep just the midrange of a small AM receiver.
{
  const lead = [
    "F#4 A4 B4 A4 F#4 - E4 D4", "E4 - C#4 E4 A4 - - .",
    "E4 A4 C#5 B4 A4 - G4 E4", "F#4 - E4 D4 A3 - - .",
    "B3 D4 G4 A4 B4 - A4 G4", "F#4 A4 D5 - A4 F#4 E4 D4",
    "C#4 E4 A4 B4 A4 - G4 E4", "F#4 E4 D4 - - . A3 D4",
  ]
  const thirds = [
    "D4 F#4 G4 F#4 D4 - C#4 B3", "C#4 - A3 C#4 F#4 - - .",
    "C#4 F#4 A4 G4 F#4 - E4 C#4", "D4 - C#4 B3 F#3 - - .",
    "G3 B3 E4 F#4 G4 - F#4 E4", "D4 F#4 B4 - F#4 D4 C#4 B3",
    "A3 C#4 F#4 G4 F#4 - E4 C#4", "D4 C#4 A3 - - . F#3 A3",
  ]
  const bass = ["D", "A", "A", "D", "G", "D", "A", "D"].map((c) => {
    const [root, , fifth] = chord(c, 2).split("+")
    return [root, "-", ".", fifth, fifth, "-", root, "."].join(" ")
  })
  song("radio_viola", { bpm: 96, steps: 2, vol: 0.7, fx: [
    filter({ type: "hp", cutoff: 245 }), filter({ type: "lp", cutoff: 3350 }),
    drive({ amount: 1.12 }), reverb({ size: 0.38, mix: 0.13 }), limiter({ ceiling: 0.72 }),
  ] }, track("viola", lead.join(" | ")), track("viola", thirds.join(" | ")), track("violao", bass.join(" | ")))
}
