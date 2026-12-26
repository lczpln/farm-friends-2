/** Pixel offsets relative to the bird's perch. Both birds follow the shared batch clock. */
export function nurseryBird(elapsedMs: number, right: boolean, reduced: boolean) {
  const phase = reduced ? 0 : (Math.max(0, elapsedMs) + (right ? 1460 : 0)) % 4400
  const returning = phase >= 2200
  const beat = phase % 2200
  const flight = Math.max(0, Math.min(1, (beat - 960) / 340))
  const hopping = flight > 0 && flight < 1
  const pecking = (beat >= 410 && beat < 570) || (beat >= 1550 && beat < 1680)
  const frame = hopping ? 'viveiro-passaro-saltando' : pecking ? 'viveiro-passaro-bicando' : 'viveiro-passaro-pousado'
  const distance = returning ? 1 - flight : flight
  return {
    frame,
    x: Math.round(distance * (right ? -8 : 8)),
    y: Math.round(4 * distance - 24 * flight * (1 - flight)),
    flipX: right !== returning,
  }
}
