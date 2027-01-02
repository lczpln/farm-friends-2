import Phaser from 'phaser'

/** Something worth a motion or a sound, apart from the state change itself (screen px where it happened). */
export interface FeedbackEvents {
  /** Units went into the bag from a plot or a catch (predicted at once). */
  harvested: { itemId: string; qty: number; screenX: number; screenY: number }
  /**
   * One thing lying in the world (a log off a fallen tree) flies from where it lies into the bag, drawn as this icon;
   * `copies`: that many, one after another. `qty` is told once, as the first lands.
   */
  collected: {
    iconId: string
    qty?: number
    copies?: number
    screenX: number
    screenY: number
    fromScale?: number
    trail?: boolean
  }
  /** The tool in hand was put away: its icon flies from the tool chip into the Bolsa (nothing new in it, no pip). */
  toolStowed: { iconId: string; screenX: number; screenY: number }
  /** What the server rolled for a harvest of this player's: its stars and the XP it gave (`restedXp` of it doubled). */
  harvestJudged: { stars: number; xp: number; restedXp: number; screenX: number; screenY: number }
  /** Nível XP from work outside the garden (cut, break, fish; #404), on the server's answer: rises and flies into the Nível. */
  earned: { xp: number; screenX: number; screenY: number }
  /** The server raised the player's Nível. */
  levelUp: { from: number; to: number }
  /** A piece of plot work spent energy. */
  worked: { energy: number; screenX: number; screenY: number }
  /** The last water left the can (over the farmer). */
  canEmptied: { screenX: number; screenY: number }
  /** A cell was marked for water with an empty can. */
  canRefused: Record<string, never>
  /** The can was filled at the well (over the farmer). */
  canFilled: { screenX: number; screenY: number }
  /** An action was refused for lack of energy (optionally on a plot cell). */
  noEnergy: { cell?: { u: number; v: number } }
  /** The visitor tried to take past one of the day's theft limits (#651). */
  theftRefused: Record<string, never>
  luckRefused: Record<string, never>
  /** An action did not fit in the Bolsa (#410). Theft alerts use the framed HUD toast. */
  bagFull: { screenX: number; screenY: number } | { toast: true }
  /** The tool in hand is too weak for what was touched at this screen point (#182): paper with the tool it asks for. */
  toolMissing: { text: string; iconId: string; screenX: number; screenY: number; holdMs: number }
  /** The box was paid: coins fly from `from` (screen px; the shipping box when left out), `afterMs` from now. */
  paid: { reis: number; from?: { x: number; y: number }; afterMs?: number }
}
export type FeedbackName = keyof FeedbackEvents

/**
 * The feedback bus: rules change the player doc (the store tells the widgets), and the scene tells this bus what
 * just happened so the HUD can animate it. Kept apart from state so a server patch (M3) redraws without replaying
 * animations.
 */
export class GameFeedback {
  private readonly emitter = new Phaser.Events.EventEmitter()

  emit<K extends FeedbackName>(name: K, event: FeedbackEvents[K]): void {
    this.emitter.emit(name, event)
  }

  on<K extends FeedbackName>(name: K, listener: (event: FeedbackEvents[K]) => void): void {
    this.emitter.on(name, listener)
  }
}
