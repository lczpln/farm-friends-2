import Phaser from 'phaser'

/** Something worth a motion or a sound, apart from the state change itself (screen px where it happened). */
export interface FeedbackEvents {
  harvested: { itemId: string; qty: number; screenX: number; screenY: number }
  paid: { reis: number }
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
