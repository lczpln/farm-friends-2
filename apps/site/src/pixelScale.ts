import { DEFAULT_PICTURE_MAX_SCALE, SELECTOR } from './constants'

/** The largest whole number of screen px per image px that fits `available`, never below 1 or above `max`. */
export function wholeScale(available: number, native: number, max: number): number {
  return Math.max(1, Math.min(max, Math.floor(available / native)))
}

function sizeOne(picture: HTMLImageElement): void {
  const box = picture.parentElement?.closest<HTMLElement>(SELECTOR.pictureBox) ?? document.body
  const available = (box.clientWidth || innerWidth) * Number(picture.dataset.fit ?? 1)
  const scale = wholeScale(available, picture.naturalWidth, Number(picture.dataset.max ?? DEFAULT_PICTURE_MAX_SCALE))
  picture.style.width = `${picture.naturalWidth * scale}px`
  picture.style.height = `${picture.naturalHeight * scale}px`
  if (picture.parentElement?.classList.contains('botao')) picture.parentElement.style.setProperty('--k', String(scale))
}

/** Sizes every `img[data-arte]` once it has loaded, and again on every call (resize). */
export function sizePictures(root: ParentNode = document): void {
  for (const picture of root.querySelectorAll<HTMLImageElement>(SELECTOR.artPicture)) {
    if (picture.complete && picture.naturalWidth > 0) sizeOne(picture)
    else picture.addEventListener('load', () => sizeOne(picture), { once: true })
  }
}
