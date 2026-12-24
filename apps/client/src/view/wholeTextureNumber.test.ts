import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { WHOLE_TEXTURE_NUMBER } from './wholeTextureNumber'

const require = createRequire(import.meta.url)
const WEBGL = join(dirname(require.resolve('phaser/package.json')), 'src/renderer/webgl')
const fromPhaser = (file: string) => require(join(WEBGL, file))

/** The fragment shader Phaser's own factory builds for a batch of many textures, with our step first. */
function fragmentShader(): string {
  const ShaderProgramFactory = fromPhaser('ShaderProgramFactory')
  const { MakeGetTexRes, MakeGetTexture } = fromPhaser('shaders/additionMakers')
  let built = ''
  const renderer = { createProgram: (_vertex: string, fragment: string) => (built = fragment) }
  new ShaderProgramFactory(renderer).getShaderProgram(
    { name: 'test', vertexShader: '', fragmentShader: fromPhaser('shaders/Multi-frag') },
    [WHOLE_TEXTURE_NUMBER, MakeGetTexRes(), MakeGetTexture(16)],
    [],
  )
  return built
}

/** Fails when a new Phaser version picks its textures another way: check then if the rounding is still needed. */
describe('whole texture number', () => {
  const shader = fragmentShader()
  const at = (code: string) => {
    expect(shader).toContain(code)
    return shader.indexOf(code)
  }

  it('stands between the number the GPU blends and every place where Phaser reads it', () => {
    const renamed = at('#define outTexDatum wholeTexDatum')
    expect(at('varying float outTexDatum;')).toBeLessThan(renamed)
    expect(at('outTexDatum == 0.0')).toBeGreaterThan(renamed)
    expect(at('outTexDatum == float(INDEX)')).toBeGreaterThan(renamed)
    expect(at('float texId = outTexDatum;')).toBeGreaterThan(renamed)
  })

  it('rounds the number before the pixel picks its texture', () => {
    const main = at('void main')
    const rounded = shader.indexOf('roundTexDatum();', main)
    expect(rounded).toBeGreaterThan(main)
    expect(shader.indexOf('getTexture(texCoord)', main)).toBeGreaterThan(rounded)
  })
})
