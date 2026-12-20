import { DRAG_THRESHOLD } from './constants'

/** Wait for direction before dragging so a vertical page scroll never moves the divider. */
export function gesture(dx: number, dy: number): 'wait' | 'drag' | 'scroll' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return 'wait'
  return Math.abs(dy) >= Math.abs(dx) ? 'scroll' : 'drag'
}

export function bindComparison(photo: HTMLElement): void {
  const input = photo.querySelector('input')!
  let start: { id: number; x: number; y: number; dragging: boolean } | undefined
  function render(): void {
    photo.style.setProperty('--split', input.value + '%')
    input.setAttribute('aria-valuetext', `${input.value}% antes, ${Number(input.max) - input.valueAsNumber}% depois`)
  }
  function dragAt(x: number): void {
    const rect = photo.getBoundingClientRect()
    input.valueAsNumber = Math.round(((x - rect.left) * Number(input.max)) / rect.width)
    render()
  }
  input.addEventListener('input', render)
  photo.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: event.pointerType === 'mouse' }
    photo.setPointerCapture(event.pointerId)
    if (start.dragging) dragAt(event.clientX)
  })
  photo.addEventListener('pointermove', (event) => {
    if (start?.id !== event.pointerId) return
    if (!start.dragging) {
      const intent = gesture(event.clientX - start.x, event.clientY - start.y)
      if (intent === 'wait') return
      if (intent === 'scroll') {
        start = undefined
        return
      }
      start.dragging = true
    }
    dragAt(event.clientX)
  })
  photo.addEventListener('pointerup', (event) => {
    if (start?.id !== event.pointerId) return
    if (start.dragging || gesture(event.clientX - start.x, event.clientY - start.y) !== 'scroll') dragAt(event.clientX)
    start = undefined
  })
  const cancel = (event: PointerEvent) => {
    if (start?.id === event.pointerId) start = undefined
  }
  photo.addEventListener('pointercancel', cancel)
  photo.addEventListener('lostpointercapture', cancel)
  render()
}
