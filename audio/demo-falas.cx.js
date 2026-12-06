// Listening aid only (not exported): each NPC's dialogue blip as it sounds in game, one random syllable every ~2 letters
// while a line types out, with the small random pitch the client adds.
include("kit.cx.js")
include("ui.cx.js")
include("acoes.cx.js")
include("social.cx.js")
include("ambiente.cx.js")
const FALAS = { tio: "Bom dia, sô! O poço secou de novo, uai.", tia: "Tomate bão hoje, pago o dobro!", mane: "Deixa comigo, amanhã tá pronto.",
  zeca: "Esse rio já foi cheio de peixe...", ferreiro: "Ferro bom custa caro.", feirante: "Semente rara, só hoje!" }
for (const [npc, linha] of Object.entries(FALAS)) {
  const r = rng(npc.length * 7), letras = [...linha].filter((c) => c !== " ")
  sfx("demo_" + npc, { norm: -10 },
    letras.filter((_, i) => i % 2 === 0).map((_, i) => at(i * VOZES[npc].dur * 0.85, play(`fala_${npc}_${1 + Math.floor(r() * 9)}`, { pitch: Math.round(r() * 2 - 1) }))))
}

// A whole conversation in the village: balloons open, each NPC speaks in turn, commas pause, questions rise.
const linha = (npc, texto, seed) => {
  // Word-level prosody, as in voiced-gibberish games: each word gets its own pitch (small random step), the line
  // declines toward its end, a question rises on its last word; syllables overlap inside a word, a gap between words.
  const o = VOZES[npc], r = rng(seed), passo = o.dur * 0.85, itens = [], palavras = texto.split(" ")
  let t = 0
  palavras.forEach((p, w) => {
    const fim = w === palavras.length - 1, pergunta = fim && p.endsWith("?")
    const n = Math.max(1, Math.round(p.replace(/[^\p{L}]/gu, "").length / 2.5))
    const tomPalavra = (r() * 2 - 1) * 1.2 - (w / palavras.length) * 1.5 + (w === 0 ? 0.8 : 0)
    for (let i = 0; i < n; i++) {
      const sobe = pergunta ? (i / Math.max(1, n - 1)) * 3 : 0
      const cai = fim && !pergunta ? -(i / n) * 1.5 : 0
      itens.push(at(t, play(`fala_${npc}_${1 + Math.floor(r() * 9)}`, { pitch: tomPalavra + sobe + cai })))
      t += passo
    }
    t += /[,.!?…]$/.test(p) ? 0.2 : 0.06
  })
  return { itens, dur: t }
}
const CONVERSA = [
  ["tio", "Ô, Lurdinha! Bom dia, sô."],
  ["tia", "Bom dia, Cedinho! Veio buscar o café?"],
  ["tio", "Vim sim. E o sobrinho, já passou aqui hoje?"],
  ["tia", "Passou cedinho, levou semente de milho e foi embora correndo, uai!"],
  ["mane", "Tô indo lá consertar o poço dele amanhã."],
  ["zeca", "Hum. Aquele rio ainda não tem peixe que preste..."],
  ["tio", "Calma, Zeca. A terra cuida de quem cuida dela."],
]
{
  let t = 0.6
  const partes = CONVERSA.map(([npc, txt], i) => {
    const { itens, dur } = linha(npc, txt, 77 + i * 13)
    const bloco = [at(t, play("ui_bolha")), at(t + 0.25, itens)]
    t += 0.25 + dur + 0.45
    return bloco
  })
  sfx("dialogo", { dur: t + 1, norm: -3, fx: [limiter({ ceiling: 0.95 })] },
    play("amb_vila", { vol: 0.35 }), at(24, play("amb_vila", { vol: 0.35 })), partes, at(t - 0.3, play("ui_fechar")))
}
