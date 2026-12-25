import { NAME_TAG } from '../constants/nameTags'

/** The size of a name's chip in art px of the screen. */
export interface NamePlateSize {
  readonly width: number
  readonly height: number
  /** Room added over the plain capitals for their accents. */
  readonly above: number
}

const ACCENTED = /[^\p{M}]\p{M}/u
/** Ç and Q hang under the line: their tail needs room there, not above. */
const HANGS = /[ÇQ]/
const CEDILLA = /Ç/g

/** How big a chip its letters need: `lettersWidth` is the drawn line's (art px). */
export function namePlateSize(name: string, lettersWidth: number): NamePlateSize {
  const capitals = name.toLocaleUpperCase('pt-BR').normalize('NFC')
  const above = ACCENTED.test(capitals.replace(CEDILLA, 'C').normalize('NFD')) ? NAME_TAG.accentRoom : 0
  const below = HANGS.test(capitals) ? NAME_TAG.tailRoom : 0
  return { width: Math.round(lettersWidth) + NAME_TAG.padX * 2, height: NAME_TAG.height + above + below, above }
}
