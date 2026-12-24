import type Phaser from 'phaser'
import { quadBatchOf } from './quadBatch'

/**
 * On a computer Phaser draws up to 16 textures in one batch: each corner of a quad carries the number of its texture
 * (`outTexDatum`), and each pixel compares that number with "==" to pick one. The GPU blends the corners' numbers for
 * every pixel, and on a turned quad 7 may come out as 6.9999: no texture matches and the pixel stays empty, so the
 * order board's 'Feito' stamp lost half its letters (Lucas, 2026-12-24).
 *
 * This rounds the number once per pixel and hands it to Phaser's code under the name it reads. A batch of one texture
 * (phones, lit pieces) compares nothing, so there it does nothing.
 */
export const WHOLE_TEXTURE_NUMBER: Phaser.Types.Renderer.WebGL.ShaderAdditionConfig = {
  name: 'WholeTextureNumber',
  additions: {
    fragmentHeader: `
#if TEXTURE_COUNT > 1
float wholeTexDatum;
void roundTexDatum () { wholeTexDatum = floor(outTexDatum + 0.5); }
#define outTexDatum wholeTexDatum
#else
void roundTexDatum () {}
#endif`,
    fragmentProcess: 'roundTexDatum();',
  },
}

/** Before every step of Phaser's: the ones that pick the texture and read its size must see the rounded number. */
const FIRST = 0

/** Rounds the texture number in the batch that draws images, sprites and bitmap texts. Call once per game. */
export function installWholeTextureNumber(game: Phaser.Game): void {
  quadBatchOf(game)?.programManager.addAddition(WHOLE_TEXTURE_NUMBER, FIRST)
}
