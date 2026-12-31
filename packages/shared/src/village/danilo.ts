/**
 * Danilo (Lucas 2026-12-11): the village's carter, who comes by every farm at midnight, empties the shipping box and
 * pays for it. A player on the farm then sees him come in at the gate, walk to the box, pay (the coins fly) and leave;
 * one who was away finds his note on the next entry (what he took, what he paid).
 */

/** How long he stands at the box: empties it, counts, pays and has a word (ms). */
export const DANILO_BOX_PAUSE_MS = 3_500
/** How long he stands at the mailbox: puts the letters in, raises the flag, has a word (ms, #289). */
export const DANILO_MAILBOX_PAUSE_MS = 2_500

/**
 * What he says, in the speech box. `greet` when he comes in and sees the player, one at random; `paid` at the box, with
 * `{reis}`; `empty` if the box was already settled; `letters` at the mailbox once the letters are in (#289, my default).
 */
export const DANILO_LINES = {
  greet: [
    'Boa noite! Vim buscar o caixote.',
    'Ainda de pé a essa hora?',
    'Opa! Tá frio hoje, hein? Vim pelo caixote.',
    'Colheu bastante hoje?',
  ],
  paid: 'Levei tudo! {reis} réis pra você. Até amanhã!',
  empty: 'Já acertei o caixote. Até amanhã!',
  letters: 'Tem carta pra você!',
} as const

/** Danilo's note, for a player who was away at midnight. */
export const DANILO_NOTE = {
  title: 'Do Danilo',
  paid: 'Paguei {reis} réis.',
} as const
