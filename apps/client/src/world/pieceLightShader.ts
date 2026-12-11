import Phaser from 'phaser'
import {
  EMISSIVE_NORMAL_Z,
  FOLIAGE,
  LIGHT_SHARE_CAP,
  LIGHT_SHARE_STEPS,
  LUMA_WEIGHTS,
  PAINTED_LIGHT,
} from '../constants/pieceLighting'
import type { PieceSun } from './pieceSun'

/** Phaser's quad batch (images and sprites) and the lighting step its fragment shader runs. */
const QUAD_BATCH_NODE = 'BatchHandlerQuad'
const PHASER_LIGHTING = 'ApplyLighting'
const PIECE_LIGHTING = 'PieceLighting'
const LIGHTING_TAG = 'LIGHTING'

const UNIFORM = {
  sunDirection: 'uPieceSunDirection',
  sunLight: 'uPieceSunLight',
} as const

const glslFloat = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(value))
const glslVec3 = ({ x, y, z }: { x: number; y: number; z: number }): string =>
  `vec3(${glslFloat(x)}, ${glslFloat(y)}, ${glslFloat(z)})`

/**
 * Replaces Phaser's `applyLighting` for lit quads. Phaser's lights (the lamps) and its ambient come from
 * `getLighting`; the sun is a direction (a point light would be culled first, being the farthest). The light is then
 * taken as a share of the light atelier painted under (the colour is the painted one divided by it), rounded to flat
 * bands and capped, so at the painted light a piece is exactly its painted picture. Glass and flames (black normal)
 * keep their colour. Foliage (a colour that leads with green) takes only the sun's value, not its warm tint, and a
 * lower cap, so its lit side turns a lighter green instead of pink or cream.
 */
const PIECE_LIGHTING_GLSL = `
uniform vec3 ${UNIFORM.sunDirection};
uniform vec3 ${UNIFORM.sunLight};

vec4 applyLighting (vec4 fragColor, vec3 normal)
{
    if (normal.z < ${glslFloat(EMISSIVE_NORMAL_Z)}) return fragColor;
    bool foliage = fragColor.g >= fragColor.r * ${glslFloat(FOLIAGE.greenOverRed)} && fragColor.g > fragColor.b * ${glslFloat(FOLIAGE.greenOverBlue)};
    vec3 sunLight = foliage ? vec3(dot(${UNIFORM.sunLight}, ${glslVec3({ x: LUMA_WEIGHTS.r, y: LUMA_WEIGHTS.g, z: LUMA_WEIGHTS.b })})) : ${UNIFORM.sunLight};
    float cap = foliage ? ${glslFloat(FOLIAGE.capShare)} : ${glslFloat(LIGHT_SHARE_CAP)};
    vec3 light = getLighting(fragColor, normal).rgb + sunLight * max(dot(normal, ${UNIFORM.sunDirection}), 0.0);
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

/**
 * Puts the piece lighting into the game's quad batch, once per game (later calls do nothing). Must run before the
 * first lit quad is drawn: Phaser keeps its compiled programs by the names of their steps.
 */
export function installPieceLighting(game: Phaser.Game): void {
  const renderer = game.renderer
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return
  const node = renderer.renderNodes.getNode(
    QUAD_BATCH_NODE,
  ) as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | null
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
  }
}
