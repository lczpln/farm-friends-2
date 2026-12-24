import type Phaser from 'phaser'
import {
  EMISSIVE_NORMAL_Z,
  FOLIAGE,
  LIGHT_SHARE_CAP,
  LIGHT_SHARE_STEPS,
  LUMA_WEIGHTS,
  PAINTED_LIGHT,
} from '../constants/pieceLighting'
import { quadBatchOf } from '../view/quadBatch'
import type { PieceSun } from './pieceSun'

/** The lighting step the fragment shader of Phaser's quad batch (images and sprites) runs. */
const PHASER_LIGHTING = 'ApplyLighting'
const PIECE_LIGHTING = 'PieceLighting'
const LIGHTING_TAG = 'LIGHTING'

const UNIFORM = {
  sunDirection: 'uPieceSunDirection',
  sunLight: 'uPieceSunLight',
  artPxPerPixel: 'uArtPxPerPixel',
} as const

const glslFloat = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(value))
const glslVec3 = ({ x, y, z }: { x: number; y: number; z: number }): string =>
  `vec3(${glslFloat(x)}, ${glslFloat(y)}, ${glslFloat(z)})`

/**
 * Replaces Phaser's `applyLighting` for lit quads. Phaser's lights (the lamps) and its ambient come from
 * `lampLighting` (Phaser's math); the sun is a direction (a point light would be culled first, being the farthest). The light is then
 * taken as a share of the light atelier painted under (the colour is the painted one divided by it), rounded to flat
 * bands and capped, so at the painted light a piece is exactly its painted picture. Glass and flames (black normal)
 * keep their colour. Foliage (a colour that leads with green) takes only the sun's value, not its warm tint, and a
 * lower cap, so its lit side turns a lighter green instead of pink or cream.
 */
const PIECE_LIGHTING_GLSL = `
uniform vec3 ${UNIFORM.sunDirection};
uniform vec3 ${UNIFORM.sunLight};
uniform float ${UNIFORM.artPxPerPixel};

// Phaser's getLighting without its cone and self-shadow, stopping at the last lamp in view: by day there is none,
// and a fixed loop over every light slot per pixel is what costs on software GL (CI, low phones).
vec3 lampLighting (vec3 normal)
{
    vec3 sum = uAmbientLightColor;
    vec2 res = vec2(min(uResolution.x, uResolution.y)) * uCamera.w;
    // Lamps come in art px, but on a sharp screen (view/hiDpiCanvas) a pixel is smaller than that.
    vec2 here = gl_FragCoord.xy * ${UNIFORM.artPxPerPixel};
    for (int index = 0; index < kMaxLights; ++index)
    {
        if (index >= uLightCount) break;
        Light light = uLights[index];
        vec3 lightDir = vec3((light.position.xy - here) / res, light.position.z / res.x);
        float distance = length(lightDir) * uCamera.w;
        float radius = light.radius / res.x * uCamera.w * uCamera.w;
        float attenuation = clamp(1.0 - distance * distance / (radius * radius), 0.0, 1.0);
        sum += light.color * (attenuation * light.intensity * max(dot(normal, normalize(lightDir)), 0.0));
    }
    return sum;
}

vec4 applyLighting (vec4 fragColor, vec3 normal)
{
    if (normal.z < ${glslFloat(EMISSIVE_NORMAL_Z)}) return fragColor;
    bool foliage = fragColor.g >= fragColor.r * ${glslFloat(FOLIAGE.greenOverRed)} && fragColor.g > fragColor.b * ${glslFloat(FOLIAGE.greenOverBlue)};
    vec3 sunLight = foliage ? vec3(dot(${UNIFORM.sunLight}, ${glslVec3({ x: LUMA_WEIGHTS.r, y: LUMA_WEIGHTS.g, z: LUMA_WEIGHTS.b })})) : ${UNIFORM.sunLight};
    float cap = foliage ? ${glslFloat(FOLIAGE.capShare)} : ${glslFloat(LIGHT_SHARE_CAP)};
    vec3 light = lampLighting(normal) + sunLight * max(dot(normal, ${UNIFORM.sunDirection}), 0.0);
    float painted = ${glslFloat(PAINTED_LIGHT.ambient)} + ${glslFloat(PAINTED_LIGHT.sun)} * max(dot(normal, normalize(${glslVec3(PAINTED_LIGHT.direction)})), 0.0);
    vec3 share = min(floor(light / painted * ${glslFloat(LIGHT_SHARE_STEPS)} + 0.5) / ${glslFloat(LIGHT_SHARE_STEPS)}, vec3(cap));
    return fragColor * vec4(share * painted, 1.0);
}
`

/** The sun every lit quad takes this frame (one world scene runs at a time). */
const sun: { direction: number[]; light: number[] } = { direction: [0, 0, 1], light: [0, 0, 0] }

/** Sets the sun the lit pieces take (world/PieceLighting, when the hour moves). */
export function setPieceSun({ direction, light }: PieceSun): void {
  sun.direction = [direction.x, direction.y, direction.z]
  sun.light = [...light]
}

/** How many art px one pixel of what is being drawn on covers: less than 1 on a sharp canvas, 1 on a texture. */
export function artPxPerPixel(
  { canvas }: Pick<Phaser.Game, 'canvas'>,
  { useCanvas, width }: Pick<Phaser.Renderer.WebGL.DrawingContext, 'useCanvas' | 'width'>,
): number {
  return useCanvas ? width / canvas.width : 1
}

/**
 * Puts the piece lighting into the game's quad batch, once per game (later calls do nothing). Must run before the
 * first lit quad is drawn: Phaser keeps its compiled programs by the names of their steps.
 */
export function installPieceLighting(game: Phaser.Game): void {
  const node = quadBatchOf(game)
  if (!node) return
  const programs = node.programManager
  const phaserLighting = programs.getAddition(PHASER_LIGHTING)
  if (!phaserLighting) return
  programs.replaceAddition(PHASER_LIGHTING, {
    name: PIECE_LIGHTING,
    additions: {
      fragmentHeader: PIECE_LIGHTING_GLSL,
      fragmentProcess: 'fragColor = applyLighting(fragColor, normal);',
    },
    tags: [LIGHTING_TAG],
    disable: phaserLighting.disable,
  })
  const setupUniforms = node.setupUniforms.bind(node)
  node.setupUniforms = (drawingContext) => {
    setupUniforms(drawingContext)
    // Programs without lighting have no such uniforms: Phaser skips them.
    programs.setUniform(UNIFORM.sunDirection, sun.direction)
    programs.setUniform(UNIFORM.sunLight, sun.light)
    programs.setUniform(UNIFORM.artPxPerPixel, artPxPerPixel(game, drawingContext))
  }
}
