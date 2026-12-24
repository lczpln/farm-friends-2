import { STARTER_WEAR, colourOfWorn, ownColourOf, type CharacterLook, type WearSlot } from '@ff2/shared'
import type { PickItem } from '../ui/picker/PickGrid'
import type { CharacterDraft, DraftRow } from './CharacterDraft'

const GARMENT_ICON_PREFIX = 'roupa-'

/** The look without what is worn in those places (the hat over the hair being picked). */
export function lookWithout(look: CharacterLook, slots: readonly WearSlot[]): CharacterLook {
  if (slots.length === 0) return look
  const hidden = new Set(
    STARTER_WEAR.filter((entry) => slots.includes(entry.slot)).flatMap((entry) => entry.itemsByBody[look.body]),
  )
  return { ...look, wearing: look.wearing.filter((worn) => !hidden.has(worn.item)) }
}

/** The icon of what the look wears in that place, in its colour (art/icons/roupa-*, one per garment and colour). */
export function garmentIcon(look: CharacterLook, slot: WearSlot): string | undefined {
  const offer = STARTER_WEAR.find((entry) => entry.slot === slot)
  const worn = offer && look.wearing.find(({ item }) => offer.itemsByBody[look.body].includes(item))
  const colour = worn && colourOfWorn(offer, worn)
  if (!worn || !colour) return undefined
  const icon = `${GARMENT_ICON_PREFIX}${worn.item}`
  return colour === ownColourOf(worn.item) ? icon : `${icon}-${colour}`
}

/**
 * A row's choices as pictures: the character as it is now, wearing each of them, without what is worn in `hidden`.
 * With no row (a place with one item so far), that one item, chosen.
 */
export function pickItems(
  draft: CharacterDraft,
  row: DraftRow | undefined,
  labelOf: (choice: string) => string,
  hidden: readonly WearSlot[] = [],
): PickItem[] {
  const look = draft.look()
  const option = row && draft.option(row)
  if (!row || !option) return [{ label: labelOf(''), look: lookWithout(look, hidden), chosen: true }]
  return option.choices.map((choice, index) => {
    const wearing = draft.copy()
    wearing.pick(row, index)
    return { label: labelOf(choice), look: lookWithout(wearing.look(), hidden), chosen: index === option.index }
  })
}
