import { mineDay, towerRestored } from '@ff2/shared'

/** Only a room already occupied at the mine's 05:00 reset rings. Opening a room never catches up a missed bell. */
export class VillageBell {
  private day: number

  constructor(now: number) {
    this.day = mineDay(now)
  }

  rings(now: number, donated: number): boolean {
    const day = mineDay(now)
    if (day <= this.day) return false
    this.day = day
    return towerRestored(donated)
  }
}
