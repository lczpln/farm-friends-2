import type { MachineId, ReactionId, Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { ActionId } from '../constants/interaction'

/** What lights up while a thing's bubbles are open: its sprites' rims, a cell of ground (whole tiles), or both. */
export interface OutlineTarget {
  /** For a layered object, put every rim behind its bottom layer. */
  baseDepth?: number
  images?: readonly (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[]
  cell?: Vec2
  /** Raised walking surfaces, in world pixels above their ground cell. */
  cellLift?: number
}

/** The player's own farmer under the finger: the stickers to show over them. */
export interface OwnFarmer {
  anchor: Vec2
  outline: OutlineTarget
  options: readonly BubbleOption[]
}

/** Something on the map the player tapped and can act on (at least: walk there). */
export interface Interactable {
  /** `ground`, `zone:<kind>`, `piece:<piece id>` or `door:<door name>`. */
  target: string
  /** Where the bubbles open, in world px. */
  anchor: Vec2
  /** The tapped ground point, in tiles: where "walk" goes. */
  tile: Vec2
  /** Bubble order: "walk" first. */
  actions: readonly ActionId[]
  /** What lights up while the bubbles are open. */
  outline?: OutlineTarget
  /** Let a world sign yield its space to the action arc while this target is selected. */
  onSelection?: (selected: boolean) => void
  /** The map piece tapped (its Tiled object id), for actions on that one piece (cutting it). */
  pieceId?: number
  /** The farmer was told to do it (`chores/FarmerChores`): which of his chores it is. */
  choreId?: number
  /**
   * The finger was on the player's own farmer too: with nothing else to do there the bubbles are the stickers, else one
   * more bubble ("Reagir") opens them.
   */
  farmer?: OwnFarmer
}

/** One bubble: an action, or a seed of the planting arc (with how many the bag holds). */
export interface BubbleOption {
  cornQuality?: number
  action: ActionId
  /** Atelier icon id shown on the bubble. */
  iconId: string
  /** What goes into the machine, and its stars. */
  input?: { itemId: string; tier: number }
  machine?: MachineId
  seedId?: string
  count?: number
  /** Shown greyed out: a tap shakes it and chooses nothing (Plantar with no seed in the bag, #312). */
  empty?: boolean
  /** Greyed with a padlock: a visitor may not do this on a friend's farm (#405). Implies `empty`. */
  locked?: boolean
  /** A line under the bubble (the garden sign's price, or the Nível it waits for, #139). */
  caption?: BubbleCaption
  /** A risky action (Pegar, #191): its paper blushes brick red. */
  risky?: boolean
  /** The sticker it shows over the farmer. */
  reaction?: ReactionId
  /** The floor a cart bubble rides to (#184). */
  stop?: number
  /** Drawn as a wide row of a list, its icon beside this text, instead of a disc (#649). */
  rowText?: string
  /** What the bubble does, in words, where its picture alone does not say it (scripted checks). */
  label?: string
  /** A tap leaves the bubbles open, so this one can turn into a list (`morph`, #649) or turn the arc (`turn`). */
  opensList?: boolean
  /** The second tap an action that cannot be undone asks for (cutting a fruit tree down). */
  confirmed?: boolean
}

/** How bubbles are laid out: the usual arc, or a list of rows (#649). */
export type BubbleArrangement = 'arc' | 'list'

/** A line under a bubble, on a parchment tag: a price with a coin, or a plain text. */
export interface BubbleCaption {
  above?: boolean
  /** Moves the tag sideways, off the bubble next to its own (px). */
  shift?: number
  /** A first line over the text: what the price or the Nível is for ("+5 espaços", #409). */
  lead?: string
  /** A padlock before the text: the Nível it waits for, never read as part of the lead. */
  lock?: boolean
  /** The text in brick red: a price the purse is short of. */
  warn?: boolean
  text: string
  stars?: number
  coin?: boolean
}

/** The choice made in the bubbles. */
export interface ChosenAction {
  cornQuality?: number
  target: string
  /** The map piece the bubbles opened on, if any. */
  pieceId?: number
  action: ActionId
  tile: Vec2
  /** What goes into the machine, and its stars. */
  input?: { itemId: string; tier: number }
  /** The seed picked in the planting arc. */
  machine?: MachineId
  seedId?: string
  reaction?: ReactionId
  /** The floor picked in the cart's arc (#184). */
  stop?: number
  /** The chore the bubbles opened on, if any. */
  choreId?: number
  /** Chosen in the bubble that asked for a second tap (`BubbleOption.confirmed`). */
  confirmed?: boolean
}
