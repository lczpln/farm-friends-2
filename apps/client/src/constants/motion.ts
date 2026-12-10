import { EFFECT, type EffectArt } from './effects'

/**
 * Pieces that move on their own (beauty pass step 2, Lucas 2026-12-09): the map piece's frame name -> its loop, whose
 * frames `<loop> 0`, `<loop> 1`, ... atelier writes into the pieces atlas (style export.loopsInAtlas), so moving pieces
 * draw in one batch with the rest. Wind sway is an atelier stack (`art/anims/vento-*`, loop `pilha_<stack>`). Without its frames a piece stays still.
 */
export const PIECE_LOOPS: Readonly<Record<string, string>> = {
  arvore: 'pilha_vento-arvore',
  arvore_larga: 'pilha_vento-arvore-larga',
  arvore_alta: 'pilha_vento-arvore-alta',
  pinheiro: 'pilha_vento-pinheiro',
  arbusto: 'pilha_vento-arbusto',
  mato: 'pilha_vento-mato',
}

/** Each looping piece plays at its own speed within this share of the strip's, so a grove never sways in step. */
export const LOOP_SPEED_SPREAD = 0.15

/** How often a fish rings the backwater's surface (ms, a random wait in this range after each ring). */
export const FISH_RING_EVERY_MS = { min: 5_000, max: 14_000 } as const

/**
 * Looping effects laid on a piece (beauty pass step 2): the map piece's frame name -> an effect drawn on the piece's
 * own frame, so it sits on the piece's foot and draws just over it (the fountain's water, Lucas 2026-12-10).
 */
export const PIECE_LOOP_EFFECTS: Readonly<Record<string, EffectArt>> = {
  chafariz: EFFECT.fountain,
}
