// Listening aid only (not exported): each NPC's dialogue blip as it sounds in game, one blip every ~2 letters
// while a line types out, with the small random pitch the client adds.
include("kit.cx.js")
include("ui.cx.js")
const FALAS = { tio: "Bom dia, sô! O poço secou de novo, uai.", tia: "Tomate bão hoje, pago o dobro!", mane: "Deixa comigo, amanhã tá pronto.",
  zeca: "Esse rio já foi cheio de peixe...", ferreiro: "Ferro bom custa caro.", feirante: "Semente rara, só hoje!" }
for (const [npc, linha] of Object.entries(FALAS)) {
  const r = rng(npc.length * 7), letras = [...linha].filter((c) => c !== " ")
  sfx("demo_" + npc, { norm: -10 },
    letras.filter((_, i) => i % 2 === 0).map((_, i) => at(i * 0.07, play("fala_" + npc, { pitch: Math.round(r() * 2 - 1) }))))
}
