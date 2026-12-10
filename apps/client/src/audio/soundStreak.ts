import { SOUND_STREAK } from '../constants/audio'

/**
 * The pitch of a sound played in a row (audit 01, 3.4): each sound keeps its own streak; played again soon after,
 * it climbs one step of the scale, and after a pause it starts at the bottom again.
 */
export class SoundStreak {
  private readonly last = new Map<string, { at: number; step: number }>()

  constructor(
    private readonly scale: readonly number[] = SOUND_STREAK.semitones,
    private readonly withinMs: number = SOUND_STREAK.withinMs,
  ) {}

  /** Semitones to play `id` at, now (ms on any steady clock). */
  next(id: string, now: number): number {
    const before = this.last.get(id)
    const step = before && now - before.at <= this.withinMs ? Math.min(before.step + 1, this.scale.length - 1) : 0
    this.last.set(id, { at: now, step })
    return this.scale[step]!
  }
}
