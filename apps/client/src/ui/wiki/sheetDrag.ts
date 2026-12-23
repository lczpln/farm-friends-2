import { WIKI_DRAG } from '../../constants/wiki'

/** Whether a sheet let go `travel` px down closes: it was pulled far enough, or flung down. */
export function letsGo(travel: number, height: number, pxPerMs: number): boolean {
  return travel > height * WIKI_DRAG.closeShare || (travel > 0 && pxPerMs > WIKI_DRAG.flingPxPerMs)
}

export interface SheetDragOptions {
  /** The sheet follows the finger, `travel` px below its place. */
  onMove(travel: number): void
  /** The finger let go: the sheet closes from there, or goes back to its place. */
  onEnd(closes: boolean, travel: number): void
  height(): number
}

/** Pulling the sheet down by its wood. A press on a button of the wood is the button's own. */
export function bindSheetDrag(grip: HTMLElement, { onMove, onEnd, height }: SheetDragOptions): void {
  let drag: { id: number; from: number; travel: number; at: number; speed: number } | undefined
  grip.addEventListener('pointerdown', (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest('button')) return
    grip.setPointerCapture(event.pointerId)
    drag = { id: event.pointerId, from: event.clientY, travel: 0, at: event.timeStamp, speed: 0 }
  })
  grip.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.id) return
    const travel = Math.max(0, event.clientY - drag.from)
    const ms = event.timeStamp - drag.at
    if (ms > 0) drag.speed = (travel - drag.travel) / ms
    drag.travel = travel
    drag.at = event.timeStamp
    onMove(travel)
  })
  const end = (event: PointerEvent, closes: boolean) => {
    if (event.pointerId !== drag?.id) return
    const { travel } = drag
    drag = undefined
    onEnd(closes, travel)
  }
  grip.addEventListener('pointerup', (event) =>
    end(event, drag !== undefined && letsGo(drag.travel, height(), drag.speed)),
  )
  grip.addEventListener('pointercancel', (event) => end(event, false))
}
