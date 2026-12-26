import { werewolfDraw } from '@ff2/shared'

const FIRST_HOWL_MS = 20_000
const AFTER_HOWL_MS = 7_000
const REPEAT_MS = 180_000

/** Only unimpeded play outdoors advances this clock. Sound playback never drives the encounter. */
export class WerewolfTiming {
  readonly appears: boolean
  readonly right: boolean
  private readonly random: () => number
  private howlIn: number
  private runIn: number
  private warned = false
  ready = false

  constructor(
    owner: string,
    readonly night: number,
    seen: number | null,
  ) {
    const { appears, howls, random } = werewolfDraw(owner, night)
    this.random = random
    this.appears = appears && seen !== night
    this.right = random() < 0.5
    this.howlIn = howls ? FIRST_HOWL_MS + random() * 70_000 : Infinity
    this.runIn = AFTER_HOWL_MS + random() * 23_000
  }

  step(deltaMs: number, watching: boolean): boolean {
    if (!watching) return false
    if (this.warned && this.appears) {
      this.runIn -= deltaMs
      this.ready = this.runIn <= 0
    }
    this.howlIn -= deltaMs
    if (this.howlIn > 0) return false
    this.howlIn = REPEAT_MS + this.random() * 300_000
    this.warned = true
    return true
  }
}
