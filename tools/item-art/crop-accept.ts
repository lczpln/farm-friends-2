/** What the flat-pixel crops stray from on purpose, with the reason atelier's style check prints (its `accept`). */
import type { Accept } from './crop-piece'

/**
 * The house's measures (13-17 tones a colour, soft lightness steps) are those of a big lit volume; a plant of one tile
 * reads from a few flat tones a leaf, like every crop of the set (milho, tomate, batata show the same lines). Given to
 * the crops drawn since the checks named them.
 */
export const FLAT_CROP: readonly Accept[] = [
  { axis: 'tones', why: 'planta pequena em pixels planos: poucos tons por folha, como milho, tomate e batata' },
  { axis: 'spread', why: 'folhas lisas de 2-3 tons, como as outras culturas; o contraste vem do contorno' },
  { axis: 'flat', why: 'lâminas de folha e caule em tom chapado de propósito, igual ao milho' },
]
/** The ripe fruit of a crop is the harvest signal: saturated on purpose, like the ripe tomato and coffee. */
export const RIPE_COLOUR: Accept = {
  axis: 'chroma',
  why: 'o fruto maduro é o sinal de colheita: saturado de propósito, como o tomate e o café maduros',
}
/** Thin leaves (tubes, fronds) read as single pixels: the plant's look, like the carrot's and the bean's. */
export const FINE_LEAVES: Accept = {
  axis: 'detail',
  why: 'folhas finas (tubos da cebola) são a cara da planta, como as da cenoura',
}
