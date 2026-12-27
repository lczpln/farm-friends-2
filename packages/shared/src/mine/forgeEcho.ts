import { CAUSOS, advanceCauso } from '../causoMemories'
import { meetsCausoRequirements } from '../player/causo'
import type { PlayerDoc } from '../player/PlayerDoc'
import { DEEP_FROM_FLOOR, MINE_OPEN_LEVEL } from './constants'

/** Only the three lasting steps belong to story.seen. The rhythm belongs to a single seat on one floor. */
export const FORGE_ECHO = {
  requires: { level: MINE_OPEN_LEVEL },
  heard: CAUSOS.cida.steps[0],
  answered: CAUSOS.cida.steps[1],
  told: CAUSOS.cida.ending,
} as const

export const FORGE_LINES = {
  hint: `Meu pai batia duas vezes na bigorna. Eu respondia uma. Lá do andar ${DEEP_FROM_FLOOR} em diante, os cristais fazem igual. Duas no alto, uma no baixinho.`,
  ending:
    'Duas mãos na pedra? A pequenininha é a minha! A gente carimbou com pó de tijolo. Mas quem bateu de volta... foi o pai?',
} as const

/** Called only after the village has checked Cida is awake and in reach. */
export function cidaMemory(doc: PlayerDoc): keyof typeof FORGE_LINES | undefined {
  const { seen } = doc.story
  if (!meetsCausoRequirements(doc, FORGE_ECHO.requires) || seen.includes(FORGE_ECHO.told)) return
  if (advanceCauso(doc, 'cida', FORGE_ECHO.told)) {
    return 'ending'
  }
  if (advanceCauso(doc, 'cida', FORGE_ECHO.heard)) {
    return 'hint'
  }
}

export function awaitsEcho(seen: readonly string[]): boolean {
  return seen.includes(FORGE_ECHO.heard) && !seen.includes(FORGE_ECHO.answered)
}

/** Extra tall taps keep the last two. A premature low tap starts over. No clock or deadline. */
export class ForgeRhythm {
  private tall = 0

  tap(isTall: boolean): boolean {
    if (isTall) {
      this.tall = Math.min(2, this.tall + 1)
      return false
    }
    const replied = this.tall === 2
    this.tall = 0
    return replied
  }
}
