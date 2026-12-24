import type { AsepriteSheet } from './asepriteSheet'

const RGBA = 4
const OPAQUE = 255
const PNG_FIRST_BYTE = 0x89
const LITTLE_ENDIAN = new Uint8Array(Uint32Array.of(1).buffer)[0] === 1

export interface IndexedSheet extends AsepriteSheet {
  palettes: string[]
}

/** Reverse tools/pack-character-palettes' opaque RGB indices in place, keeping one RGBA buffer for the GPU upload. */
export function restoreColours(pixels: Uint8Array, palette: string): void {
  const bytes = Uint8Array.from(atob(palette), (value) => value.charCodeAt(0))
  if (bytes.length % RGBA !== 0) throw new Error('Incomplete character palette')
  // Copy complete RGBA words, without four bounds checks per pixel on a million-pixel body sheet.
  const output = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / RGBA)
  const colours = new Uint32Array(bytes.buffer)
  const indices = LITTLE_ENDIAN ? undefined : new DataView(pixels.buffer, pixels.byteOffset, pixels.length)
  for (let i = 0; i < output.length; i++) {
    const pixel = indices ? indices.getUint32(i * RGBA, true) : output[i]!
    const index = pixel & 0xffffff
    if (pixel >>> 24 !== OPAQUE || index >= colours.length) throw new Error('Invalid character palette index')
    output[i] = colours[index]!
  }
}

/** The repository keeps the index pictures as PNG, the deploy serves them as WebP. */
const imageType = (picture: ArrayBuffer) => (new Uint8Array(picture)[0] === PNG_FIRST_BYTE ? 'image/png' : 'image/webp')

async function loadIndexImage(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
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

/** Only the final colours may become Phaser textures. Zero the temporary canvas promptly on memory-limited phones. */
export async function decodeLayer(picture: ArrayBuffer, sheet: IndexedSheet, palette: number): Promise<Uint8Array> {
  const colours = sheet.palettes?.[palette]
  if (!colours) throw new Error('Missing character palette')
  const { w, h } = sheet.meta.size
  const canvas = document.createElement('canvas')
  const image = await loadIndexImage(new Blob([picture], { type: imageType(picture) }))
  try {
    if (image.width !== w || image.height !== h) throw new Error('Character atlas size mismatch')
    canvas.width = w
    canvas.height = h
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No canvas for character palette')
    context.drawImage(image, 0, 0)
    const data = context.getImageData(0, 0, w, h).data
    const pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    restoreColours(pixels, colours)
    return pixels
  } finally {
    canvas.width = canvas.height = 0
    if ('close' in image) image.close()
  }
}
