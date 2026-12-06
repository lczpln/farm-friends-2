/** Prints the crop table of docs/design/crops-balance.md. Usage: pnpm tsx tools/crops/table.ts */
import { isMain } from '../lib/cli'
import { fixed, general } from '../lib/pyFormat'
import { build, waterings } from './ladder'

const MINUTES_PER_HOUR = 60

export function growTime(minutes: number): string {
  return minutes < MINUTES_PER_HOUR ? `${minutes} min` : `${general(minutes / MINUTES_PER_HOUR)} h`
}

export function cropTable(): string[] {
  const lines = [
    '| Crop | Grow time | Unlock level | Seed | Sell / unit | Units | Profit / harvest | Profit / h | XP | XP / h | Waterings |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const r of build()) {
    const h = r.minutes / MINUTES_PER_HOUR
    lines.push(
      `| ${r.name} | ${growTime(r.minutes)} | ${r.level} | ${r.seed} | ${r.price} | ${r.units} | ` +
        `${r.profit} | ${fixed(r.profit / h, 0)} | ${r.xp} | ${fixed(r.xp / h, 0)} | ${waterings(r)} |`,
    )
  }
  return lines
}

if (isMain(import.meta.url)) console.log(cropTable().join('\n'))
