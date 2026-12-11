/**
 * A steady number in [0, 1) for a place, so the same tree or tuft always sways the same way: it picks the loop's start
 * frame and its speed within LOOP_SPEED_SPREAD.
 */
export function loopSpreadAt(x: number, y: number): number {
  const hash = Math.imul(Math.round(x) ^ Math.imul(Math.round(y), 0x9e3779b1), 0x85ebca6b) >>> 0
  return (hash % 1024) / 1024
}
