import type { Letter } from '@ff2/shared'
import { LETTER_LOOK } from '../../constants/mailbox'
import { GIFT_FEEL } from '../../constants/gifts'
import { parcelLook } from './letterText'
import type { FlyingIcons, ScreenPoint } from '../kit/FlyingIcons'

export interface ParcelFlight {
  itemId: string
  icon: string
  source: 'seal' | 'envelope' | number
}

/** Capture the selected stacks before the local prediction mutates the envelope. One icon per
 * type, visible rows first. Items on the other pages emerge from the page counter's envelope. */
export function parcelFlights(letter: Letter, page: number, itemId?: string): ParcelFlight[] {
  const rows = letter.attachments ?? []
  const count = LETTER_LOOK.parcel.rowY.length
  const visible: ParcelFlight[] = []
  const hidden: ParcelFlight[] = []
  rows.forEach((row, i) => {
    if (row.claimedAt !== undefined || (itemId !== undefined && row.itemId !== itemId)) return
    const { itemId: id } = row
    const { icon } = parcelLook(row)
    if (Math.floor(i / count) === page)
      visible.push({ itemId: id, icon, source: rows.length === 1 ? 'seal' : i % count })
    else hidden.push({ itemId: id, icon, source: 'envelope' })
  })
  return [...visible, ...hidden]
}

export function flyParcel(
  flying: FlyingIcons,
  flights: readonly ParcelFlight[],
  centre: ScreenPoint,
  /** Where the seal is, and the middle of the rows' icons across, from the paper's middle. */
  from: { seal: ScreenPoint; rowX: number },
  target: () => ScreenPoint,
  landed: () => void,
): void {
  const { parcel } = LETTER_LOOK
  let left = flights.length
  flights.forEach(({ icon, source }, i) => {
    const offset =
      source === 'seal'
        ? from.seal
        : source === 'envelope'
          ? { x: 0, y: parcel.pageY }
          : { x: from.rowX, y: parcel.rowY[source]! }
    flying.fly(
      icon,
      { x: centre.x + offset.x, y: centre.y + offset.y },
      target,
      1,
      () => {
        if (--left === 0) landed()
      },
      { ms: GIFT_FEEL.flyMs, arc: GIFT_FEEL.arc, endScale: 1, startScale: 1.25, delayMs: i * parcel.staggerMs },
    )
  })
}
