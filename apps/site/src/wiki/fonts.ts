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
      element.replaceChildren(await drawText(font, text, scaleOf(element)))
    }),
  )
}
