/** Grows an upright quad (corners in Phaser's order: top left, bottom left, bottom right, top right) on every side. */
export function growQuad(quad: Float32Array | number[], by: number): void {
  quad[0]! -= by
  quad[1]! -= by
  quad[2]! -= by
  quad[3]! += by
  quad[4]! += by
  quad[5]! += by
  quad[6]! += by
  quad[7]! -= by
}
