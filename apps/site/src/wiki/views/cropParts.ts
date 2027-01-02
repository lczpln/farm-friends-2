/** The pieces that a crop's card and the seed calculator share. */
import { CROP_ROLE_LOOK, type CropRole } from '@ff2/shared'
import { el } from '../dom'

/** Gives something the colours of a kind of seed. */
export function inColoursOf(role: CropRole, part: HTMLElement): HTMLElement {
  const { fill, light, rim } = CROP_ROLE_LOOK[role]
  part.style.setProperty('--cor', fill)
  part.style.setProperty('--luz', light)
  part.style.setProperty('--borda', rim)
  return part
}

/** A crop's kind on the same coloured slip as on the seed's receipt in the game. */
export const roleTag = (role: CropRole): HTMLElement =>
  inColoursOf(role, el('small', { class: 'wk-jeito' }, CROP_ROLE_LOOK[role].name))

export function stat(label: string, value: string | HTMLElement): HTMLElement {
  return el('div', {}, el('small', {}, label), el('strong', {}, value))
}
