import type Phaser from 'phaser'

/** Anything on an entry screen that answers a tap and has a name, so scripted checks can list and press it. */
export interface LiveButton {
  readonly label: string
  /** On screen and answering now. */
  readonly live: boolean
  bounds(): Phaser.Geom.Rectangle
  press(): void
}

const buttons = new Set<LiveButton>()

/** Lists a button until the returned call takes it off. */
export function listButton(button: LiveButton): () => void {
  buttons.add(button)
  return () => buttons.delete(button)
}

export const visibleButtons = (): LiveButton[] => [...buttons].filter((button) => button.live)
