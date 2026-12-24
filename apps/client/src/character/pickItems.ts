import { STARTER_WEAR, type CharacterLook, type WearSlot } from '@ff2/shared'
import type { PickItem } from '../ui/picker/PickGrid'
import type { CharacterDraft, DraftRow } from './CharacterDraft'

/** The look without what is worn in those places (the hat over the hair being picked). */
export function lookWithout(look: CharacterLook, slots: readonly WearSlot[]): CharacterLook {
  if (slots.length === 0) return look
  const hidden = new Set(
    STARTER_WEAR.filter((entry) => slots.includes(entry.slot)).flatMap((entry) => entry.itemsByBody[look.body]),
  )
  return { ...look, wearing: look.wearing.filter((worn) => !hidden.has(worn.item)) }
}

/** The look with only what is worn in that place: the garment by itself. */
export function lookOnly(look: CharacterLook, slot: WearSlot): CharacterLook {
  return lookWithout(
    look,
    STARTER_WEAR.map((entry) => entry.slot).filter((other) => other !== slot),
  )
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
