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

const encode = promisify(execFile)
const flags = ['-quiet', '-lossless', '-exact']
const maxWorkers = 4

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

/** Only Phaser textures. Keep the install icons, HTML/offline artwork and Tiled sources at their public URLs. */
export function isGameTexture(path: string): boolean {
  return /^assets\/atelier\/(personagens|phaser|tiles|efeitos|pecas)\/.+\.png$/.test(path)
}

/** Give Vite and the version manifest the same deploy-only public tree. Never edit Atelier's exports. */
export async function deployImages(source: string, cache: string): Promise<string> {
  const version = execFileSync('cwebp', ['-version'], { encoding: 'utf8' })
  mkdirSync(cache, { recursive: true })
  const stage = mkdtempSync(join(cache, 'public-'))
  const files = readdirSync(source, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
  let converted = 0
  let saved = 0
  let encoded = 0
  async function worker() {
    while (files.length) {
      const entry = files.pop()!
      const file = join(entry.parentPath, entry.name)
      const path = relative(source, file).split(sep).join('/')
      const output = join(stage, path)
      mkdirSync(dirname(output), { recursive: true })
      if (isGameTexture(path)) {
        const webp = path.replace(/\.png$/, '.webp')
        if (existsSync(join(source, webp))) throw new Error('Conflicting WebP source: ' + webp)
        const bytes = readFileSync(file)
        const key = createHash('sha256')
          .update(JSON.stringify([version, flags]))
          .update(bytes)
          .digest('hex')
        const cached = join(cache, key + '.bin')
        let image = cachedImage(cached)
        if (!image) {
          await encode('cwebp', [...flags, file, '-o', output])
          image = readFileSync(output)
          if (image.toString('ascii', 8, 16) !== 'WEBPVP8L' || image.readUInt32LE(4) + 8 !== image.length)
            throw new Error('Invalid lossless WebP: ' + path)
          writeFileSync(output, Buffer.concat([digest(image), image]))
          renameSync(output, cached)
          encoded++
        }
        if (image.length < bytes.length) {
          writeFileSync(join(stage, webp), image)
          converted++
          saved += bytes.length - image.length
          continue
        }
      }
      copyFileSync(file, output)
    }
  }
  const workers = Array.from({ length: Math.min(maxWorkers, availableParallelism()) }, worker)
  try {
    await Promise.all(workers)
    console.log('WebP: ' + converted + ' smaller textures, ' + saved + ' bytes saved, ' + encoded + ' new encodings')
    return stage
  } catch (error) {
    files.length = 0
    await Promise.allSettled(workers)
    rmSync(stage, { recursive: true, force: true })
    throw error
  }
}
