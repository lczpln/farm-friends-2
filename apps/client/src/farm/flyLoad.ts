import type { ItemStack } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { DEFAULT_FLIGHT, type FlightLook } from '../ui/kit/FlyingIcons'
import type { BagPoint } from '../ui/BagPanel'
import type { FarmUi } from './FarmUi'

/** What goes into a place that makes something is drawn this small as it lands. */
export const LANDING_SCALE = 0.5
export const LOAD_FLIGHT: FlightLook = { ...DEFAULT_FLIGHT, endScale: LANDING_SCALE }

/** What a recipe takes leaves the Bolsa for the place, one thing after the other, a note higher each. */
export function flyLoad(
  { bag, flying, audio }: Pick<FarmUi, 'bag' | 'flying' | 'audio'>,
  load: readonly ItemStack[],
  to: () => BagPoint,
  { afterMs, everyMs }: { afterMs: number; everyMs: number },
): void {
  let delayMs = afterMs
  for (const { itemId, qty, quality } of load) {
    const flight = { ...LOAD_FLIGHT, stars: quality, delayMs, everyMs }
    flying.fly(itemId, bag.buttonCentre(), to, qty, () => audio.playInRow(SOUND.itemIn), flight)
    delayMs += everyMs * qty
  }
}
