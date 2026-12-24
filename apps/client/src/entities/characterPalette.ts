import type { AsepriteSheet } from './asepriteSheet'

const RGBA = 4
const PNG_FIRST_BYTE = 0x89
const LITTLE_ENDIAN = new Uint8Array(Uint32Array.of(1).buffer)[0] === 1

/**
 * A painted sheet as atelier exports it (docs/export.md there): its picture holds numbers, not colours (red + 256 *
 * green, opaque; clear, number 0, where nothing is drawn), and each palette has the colours of one look.
 */
export interface PaintedAtlas extends AsepriteSheet {
  /** Base64 of RGBA, four bytes a number. */
  palettes: string[]
}

/** Turns a picture's numbers into a palette's colours, in place: the buffer goes to the GPU as it is. */
export function paint(pixels: Uint8Array, palette: string): void {
  const bytes = Uint8Array.from(atob(palette), (value) => value.charCodeAt(0))
  if (bytes.length % RGBA !== 0) throw new Error('Incomplete character palette')
  // Copy complete RGBA words, without four bounds checks per pixel on a million-pixel body sheet.
  const output = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / RGBA)
  const colours = new Uint32Array(bytes.buffer)
  const numbers = LITTLE_ENDIAN ? undefined : new DataView(pixels.buffer, pixels.byteOffset, pixels.length)
  for (let i = 0; i < output.length; i++) {
    const number = (numbers ? numbers.getUint32(i * RGBA, true) : output[i]!) & 0xffffff
    if (number >= colours.length) throw new Error('Character palette is missing a colour')
    output[i] = colours[number]!
  }
}

/** The repository keeps the pictures as PNG, the deploy serves them as WebP. */
const imageType = (picture: ArrayBuffer) => (new Uint8Array(picture)[0] === PNG_FIRST_BYTE ? 'image/png' : 'image/webp')

async function loadPicture(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob)
    } catch {
      // Older browsers can display WebP images but cannot decode them as bitmaps.
    }
  }
  const image = new Image()
  const url = URL.createObjectURL(blob)
  try {
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** A painted sheet's picture as its numbers, for `paint`. Zeroes the temporary canvas promptly on memory-limited phones. */
export async function readNumbers(picture: ArrayBuffer, size: { w: number; h: number }): Promise<Uint8Array> {
  const { w, h } = size
  const canvas = document.createElement('canvas')
  const image = await loadPicture(new Blob([picture], { type: imageType(picture) }))
  try {
    if (image.width !== w || image.height !== h) throw new Error('Character atlas size mismatch')
    canvas.width = w
    canvas.height = h
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No canvas for character palette')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, w, h)
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  } finally {
    canvas.width = canvas.height = 0
    if ('close' in image) image.close()
  }
}
