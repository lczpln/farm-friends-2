/** Draws the page's headings with the game's bitmap font: elements with `data-fonte` get a canvas in place of text. */
import { drawText } from '../bitmapText'
import { FONT } from '../constants'
import { PLANK_FONT_SCALE, WIDE_FROM_PX } from './constants'

const SCALE_KIND = { title: 'titulo' } as const

function scaleOf(element: HTMLElement): number {
  const wide = innerWidth >= WIDE_FROM_PX
  if (element.dataset.escala === SCALE_KIND.title) return wide ? PLANK_FONT_SCALE.wide : PLANK_FONT_SCALE.narrow
  return PLANK_FONT_SCALE.narrow
}

/** Paints every `[data-fonte]` under `root`; call again after a resize (the text is kept in `data-texto`). */
export async function paintFonts(root: ParentNode = document): Promise<void> {
  const elements = root.querySelectorAll<HTMLElement>('[data-fonte]')
  await Promise.all(
    [...elements].map(async (element) => {
      const font = element.dataset.fonte as keyof typeof FONT
      if (!(font in FONT)) return
      const text = element.dataset.texto ?? element.textContent ?? ''
      element.dataset.texto = text
      element.setAttribute('aria-label', text)
      element.replaceChildren(await drawText(font, text, scaleOf(element)))
    }),
  )
}

/** Subheadings are painted once. Keep their original words available to search and screen readers. */
export async function paintSubheadings(): Promise<void> {
  await Promise.all(
    [...document.querySelectorAll<HTMLElement>('.wk-papel h3')].map(async (heading) => {
      const text = heading.textContent?.trim() ?? ''
      const label = document.createElement('span')
      label.className = 'sr-only'
      label.textContent = text
      const canvas = await drawText('label', text, 1, true)
      canvas.style.setProperty('--w', canvas.width + 'px')
      heading.replaceChildren(...heading.querySelectorAll('.icone'), label, canvas)
    }),
  )
}
