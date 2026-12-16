import { CONTEXT_LOST_NOTICE } from '../constants/render'

/**
 * Builds the "Toque para recarregar" paper over the page. Hidden by `display: none` until the context is lost
 * (styles in style.css), and the whole overlay takes the tap.
 */
function createNotice(doc: Document, onTap: () => void): HTMLElement {
  const overlay = doc.createElement('div')
  overlay.id = CONTEXT_LOST_NOTICE.elementId
  for (const [name, colour] of Object.entries(CONTEXT_LOST_NOTICE.cssColours)) overlay.style.setProperty(name, colour)
  const paper = doc.createElement('div')
  paper.className = 'context-lost-paper'
  const title = doc.createElement('div')
  title.textContent = CONTEXT_LOST_NOTICE.title
  const hint = doc.createElement('div')
  hint.textContent = CONTEXT_LOST_NOTICE.text
  paper.append(title, hint)
  overlay.append(paper)
  overlay.addEventListener('pointerup', onTap)
  doc.body.append(overlay)
  return overlay
}

/**
 * When the browser drops the WebGL context the canvas goes black and Phaser cannot recover its textures, so the
 * only safe way back is a reload. Show the paper notice and reload on a tap. Nothing is lost: the server keeps the
 * farm and the client saves nothing.
 */
export function guardContextLoss(
  canvas: HTMLCanvasElement,
  reload: () => void = () => window.location.reload(),
  doc: Document = document,
): void {
  const notice = createNotice(doc, reload)
  canvas.addEventListener('webglcontextlost', (event) => {
    // Without this the browser never offers the context back, and we want the notice either way.
    event.preventDefault()
    notice.classList.add('visible')
  })
}
