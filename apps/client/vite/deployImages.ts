import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { promisify } from 'node:util'
import { characterPalettes } from './characterPalettes'

const encode = promisify(execFile)
const flags = ['-quiet', '-lossless', '-exact']
const maxWorkers = 4

/** Inline UI elements must also work offline, before the asset cache is ready. */
export function inlineImage(png: Buffer, deploy: boolean): string {
  if (!deploy) return 'data:image/png;base64,' + png.toString('base64')
  const image = execFileSync('cwebp', [...flags, '-o', '-', '--', '-'], { input: png })
  return 'data:image/webp;base64,' + image.toString('base64')
}

function digest(bytes: Buffer) {
  return createHash('sha256').update(bytes).digest()
}

// A single atomic record holds the checksum and the encoded bytes together.
function cachedImage(file: string) {
  if (!existsSync(file)) return
  const record = readFileSync(file)
  const image = record.subarray(32)
  if (image.length && digest(image).equals(record.subarray(0, 32))) return image
}

/** All game artwork ships as WebP. Install icons and Tiled sources keep their public URLs. */
export function isGameTexture(path: string): boolean {
  return /^assets\/atelier\/.+\.png$/.test(path)
}

/** Give Vite and the version manifest the same deploy-only public tree. Never edit Atelier's exports. */
export async function deployImages(source: string, cache: string): Promise<string> {
  const version = execFileSync('cwebp', ['-version'], { encoding: 'utf8' })
  mkdirSync(cache, { recursive: true })
  const paths = new Set(
    readdirSync(source, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(source, join(entry.parentPath, entry.name)).split(sep).join('/')),
  )
  const changes = characterPalettes(source, paths)
  for (const [path, replacement] of changes) {
    if (replacement === null) paths.delete(path)
    else paths.add(path)
  }
  const files = [...paths]
  const stage = mkdtempSync(join(cache, 'public-'))
  let converted = 0
  let saved = 0
  let encoded = 0
  async function worker() {
    while (files.length) {
      const path = files.pop()!
      const file = join(source, path)
      const replacement = changes.get(path)
      const output = join(stage, path)
      mkdirSync(dirname(output), { recursive: true })
      if (isGameTexture(path)) {
        const webp = path.replace(/\.png$/, '.webp')
        if (existsSync(join(source, webp))) throw new Error('Conflicting WebP source: ' + webp)
        const bytes = replacement ?? readFileSync(file)
        const key = createHash('sha256')
          .update(JSON.stringify([version, flags]))
          .update(bytes)
          .digest('hex')
        const cached = join(cache, key + '.bin')
        let image = cachedImage(cached)
        if (!image) {
          if (replacement) writeFileSync(output + '.tmp', replacement)
          await encode('cwebp', [...flags, replacement ? output + '.tmp' : file, '-o', output])
          if (replacement) rmSync(output + '.tmp')
          image = readFileSync(output)
          if (image.toString('ascii', 8, 16) !== 'WEBPVP8L' || image.readUInt32LE(4) + 8 !== image.length)
            throw new Error('Invalid lossless WebP: ' + path)
          writeFileSync(output, Buffer.concat([digest(image), image]))
          renameSync(output, cached)
          encoded++
        }

        writeFileSync(join(stage, webp), image)
        converted++
        saved += bytes.length - image.length
        continue
      }
      if (replacement) writeFileSync(output, replacement)
      else copyFileSync(file, output)
    }
  }
  const workers = Array.from({ length: Math.min(maxWorkers, availableParallelism()) }, worker)
  try {
    await Promise.all(workers)
    console.log('WebP: ' + converted + ' lossless textures, ' + saved + ' bytes saved, ' + encoded + ' new encodings')
    return stage
  } catch (error) {
    files.length = 0
    await Promise.allSettled(workers)
    rmSync(stage, { recursive: true, force: true })
    throw error
  }
}
