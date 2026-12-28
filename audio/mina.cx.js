// A five-note call travels down the shaft. As the daylight recedes the same notes
// (E A B C G) pass from thumb-picked strings to quartz to a low, breathy flute.
// polegar and rabecao come from caminhos.cx.js. Keep headroom for the pickaxe.
{
  const part = (name, bars, vol, pan = 0, gate = 0.92) => track(name, bars.join(" | "), { vol, pan, gate })
  const rests = (count, steps) => Array(count).fill(Array(steps).fill(".").join(" "))
  const cavern = (time, mix) => [
    filter({ type: "lp", cutoff: 3550, q: 0.65 }),
    delay({ time, feedback: 0.23, mix: 0.1, pingpong: true }),
    reverb({ size: 0.83, damp: 0.62, mix }),
    limiter({ ceiling: 0.72 }),
  ]

  // A short, round strike with the hollow octave of a wooden key.
  inst("madeira_mina", (f, d) => [
    tone({ wave: "sine", freq: f, dur: d, env: [0.003, 0.24, 0.13, 0.13], vol: 0.32 }),
    tone({ wave: "sine", freq: f * 3.98, dur: 0.02, env: [0.002, 0.08, 0, 0.07], vol: 0.09 }),
    toc(f * 1.5, { vol: 0.12 }),
  ])
  // Bottom two notes are for the bass player. The upper four are a close voicing
  // for the fingerpicking hand and the sustained strings underneath it.
  const frets = {
    Am: "A2 E3 A3 C4 E4 A4",   Am7: "A2 E3 A3 C4 E4 G4",
    C:  "C3 G2 G3 C4 E4 G4",   C9:  "C3 G2 G3 C4 D4 E4",
    F:  "F2 C3 A3 C4 E4 F4",   Dm:  "D3 A2 A3 C4 D4 F4",
    D:  "D3 A2 A3 D4 F#4 A4",  G:   "G2 D3 G3 B3 D4 G4",
    G6: "G2 D3 G3 B3 D4 E4",   Em:  "E2 B2 G3 B3 E4 G4",
    Bm: "B2 F#3 F#3 B3 D4 F#4", Em7: "E2 B2 G3 B3 D4 E4",
  }
  const pick = (form, patterns) => form.map((key, i) => {
    const notes = frets[key].split(" ")
    return patterns[i % patterns.length].replace(/[0-5]/g, n => notes[n])
  })

  // Entrance, "À luz do lampião". A syncopated ponteio, with answering taps on wood.
  {
    const A = ["Am7", "C", "G6", "Dm", "F", "C9", "Em", "Am"]
    const B = ["C", "G", "Dm", "Am", "F", "G6", "Am7", "Em7"]
    const turn = ["Dm", "F", "G", "Em"]
    const form = [...A, ...B, ...turn, ...A]
    const quiet = rests(8, 8)
    const call = [
      ". E4 A4 B4 C5 - G4 -", "E4 - . G4 C5 - B4 G4",
      "D4 - B3 D4 E4 - G4 -", "F4 - E4 D4 - . A3 -",
      "C4 F4 A4 - . G4 F4 E4", "D4 E4 - G4 C5 - - .",
      "B4 - G4 E4 . B3 D4 E4", "A4 - - . . . . .",
    ]
    const arch = [
      "G4 - . C5 E5 - D5 C5", "B4 - D5 G4 - . D4 -",
      "F4 A4 - C5 - A4 F4 -", "E4 - . G4 A4 - - .",
      "A4 C5 F5 - E5 C5 A4 -", "B4 - G4 E4 D4 - B3 D4",
      "E4 - A4 B4 C5 - G4 -", "B4 - E4 - . . . .",
    ]
    const taps = [
      ". . . . . . . .", ". . E5 - . . . .", ". . . . . . . .", ". . . . A4 - D5 -",
      ". . . . . . . .", ". . . . . . G4 E4", ". . . . . . . .", ". . . E4 A4 - C5 -",
    ]
    const bridge = ["D4 F4 A4 - - . F4 -", "E4 F4 A4 C5 - - . .", "B4 - . G4 D4 - E4 -", "G4 - E4 - . . . ."]
    const pulse = Array(4).fill(["x . . x . . x .", "x . . . . . x ."]).flat()
    song("mina_entrada", { bpm: 90, steps: 2, swing: 0.11, vol: 1.05, fx: cavern(0.5, 0.22) },
      part("polegar", [...call, ...quiet, ...bridge, ...quiet], 0.7, -0.08),
      part("viola", [...quiet, ...arch, ...rests(4, 8), ...call], 0.6, 0.15),
      part("madeira_mina", [...taps, ...taps, ...rests(4, 8), ...taps], 0.55, 0.23),
      part("violao", pick(form, ["2 - 3 . 4 - 5 4", "2 3 . 4 . 3 4 -", "2 . 3 4 - 5 . 3", "2 - 4 . 3 - . ."]), 0.27, -0.29),
      part("rabecao", pick(form, ["0 - . 1 - . 0 -", "0 - - . 1 - . ."]), 0.48),
      part("zabumba", [...pulse, ...pulse, ...rests(4, 8), ...pulse], 0.22),
      part("ganza", ["x . x x . x X .", ". x X . x . x ."], 0.53, 0.27))
  }

  // A little beating between the glass partials, with no sharp coin-like attack.
  inst("quartzo", (f, d) => [
    tone({ wave: "sine", freq: f, dur: d, env: [0.024, 0.84, 0.22, 0.84], vol: 0.25 }),
    tone({ wave: "sine", freq: 2.006 * f, dur: d, env: [0.016, 0.53, 0.12, 0.55], vol: 0.095, pan: 0.17 }),
    tone({ wave: "sine", freq: 2.994 * f, dur: d, env: [0.021, 0.27, 0.04, 0.32], vol: 0.043, pan: -0.16 }),
  ])

  // Crystal galleries, "O que a pedra ouviu". In six, with the low E as a
  // pedal. Every fourth bar leaves room for a rustle of wings and the delay.
  {
    const A = ["Em", "Am7", "C9", "Bm", "Em7", "D", "G6", "Bm"]
    const B = ["C9", "D", "Em7", "Em", "Am", "G6", "Bm", "Em"]
    const form = [...A, ...B, ...A]
    const still = rests(8, 6)
    const facets = [
      ". E4 A4 - B4 -", "C5 - G4 - . .", ". . E4 G4 D4 -", "B3 - . . . .",
      "E4 - . G4 B4 -", "A4 - F#4 . D4 -", ". G4 E4 - D4 B3", ". . . . . .",
    ]
    const under = [
      "E4 - D4 G3 - .", ". A3 D4 - F#4 -", "G4 - E4 D4 B3 -", "E3 - . . . .",
      ". E3 A3 - C4 -", "B3 - G3 D4 - .", ". F#4 D4 - B3 -", ". . . . . .",
    ]
    const glints = [
      ". . . . . .", ". . . E5 C5 -", ". B4 G4 - . .", ". . . . . .",
      "E5 - . . . .", ". . . . . .", "B4 D5 - . F#4 -", ". . . . . .",
    ]
    const pulse = ["0 - - . . 1", "0 - - . 1 -", "0 - - 1 - .", ". . . . . ."]
    song("mina_cristais", { bpm: 58, steps: 2, vol: 0.86, fx: cavern(45 / 58, 0.34) },
      part("quartzo", [...facets, ...glints, ...glints], 0.71, 0.17),
      part("polegar", [...still, ...under, ...facets], 0.64, -0.18),
      part("pad", pick(form, ["2+3+4 - - - - -", "3+4 - - - - -", "2+4+5 - - - - -", "2+3 - . . . ."]), 1.15, -0.09),
      part("violao", pick(form, ["2 - . . 3 -", "2 - 4 3 - .", "2 . 3 - 4 .", ". . . . . ."]), 0.21, 0.25),
      part("rabecao", pick(form, pulse), 0.58),
      part("madeira_mina", ["E3 - . . . .", ". . . E3 - .", ". . . . . .", ". . . . . ."], 0.41, -0.27))
  }

  // Deep chamber, "O coração do morro". An old toada in A Dorian.
  // A slow drum under the flute, then a shaft of light: viola in the high
  // register. The quartz and wooden notes return together in the last verse.
  {
    const A = ["Am", "Em7", "D", "G6", "Am7", "D", "C9", "Em"]
    const B = ["C", "G", "D", "Em7", "C9", "G6", "Bm", "Em"]
    const C = ["D", "G", "C", "Em7", "Am7", "C9", "G", "D"]
    const form = [...A, ...B, ...C, ...A]
    const quiet = rests(8, 6)
    const chant = [
      "E4 - A4 - B4 -", "C5 - G4 - - .", "A4 - F#4 E4 D4 -", "B3 - - . . .",
      ". C4 E4 G4 - A4", "F#4 - - . E4 D4", "G4 E4 - D4 C4 -", "B3 - E4 - . .",
    ]
    const answer = [
      "C4 E4 G4 - E4 -", "D4 - . G4 B4 -", "A4 F#4 - D4 E4 F#4", "G4 - E4 - - .",
      "G4 - E4 C4 D4 -", "B3 D4 E4 - G4 -", "F#4 - D4 B3 - D4", "E4 - - . . .",
    ]
    const opening = [
      "A4 - D5 E5 - F#5", "D5 - B4 G4 - .", "G4 - C5 E5 - D5", "B4 - G4 E4 - .",
      "E4 A4 B4 C5 - G4", "D5 - C5 E5 - .", "B4 - D5 - A4 G4", "F#4 - A4 - . .",
    ]
    const high = [
      ". . . . . .", ". . . . E5 -", ". D5 - . . .", ". . . B4 - .",
      ". . . . . .", ". . A4 . . .", ". . . G4 - .", ". . . . B4 -",
    ]
    const tread = ["x . . . . .", "x . . x . .", "X . . . . x", ". . . x . ."]
    const drum = Array(2).fill(tread).flat()
    song("mina_profundezas", { bpm: 70, steps: 2, vol: 0.87, fx: cavern(45 / 70, 0.33) },
      part("pifano", [...chant, ...quiet, ...quiet, ...chant], 0.59, -0.12, 0.89),
      part("polegar", [...quiet, ...answer, ...quiet, ...quiet], 0.58, 0.17),
      part("viola", [...quiet, ...quiet, ...opening, ...quiet], 0.53, -0.18),
      part("quartzo", [...quiet, ...high, ...quiet, ...high], 0.42, 0.24),
      part("pad", pick(form, ["2+3+4 - - - - -", "2+4 - - 3+5 - -", "2+3+4 - - - - -", "2+4+5 - - - - -"]), 1.26, 0.09),
      part("violao", pick(form, ["2 . . 4 - .", "2 - 3 5 . 4", "2 . 4 . 3 -", "2 - . . . ."]), 0.24, 0.29),
      part("rabecao", pick(form, ["0 - - - - .", "0 - - 1 - .", "0 - - - 1 -", "0 - - . . ."]), 0.58),
      part("zabumba", [...drum, ...quiet, ...drum, ...drum], 0.39),
      part("madeira_mina", [...quiet, ...quiet, ...quiet, ...pick(A, ["2 - . . . .", ". . . 3 - ."])], 0.42, -0.27))
  }
}
