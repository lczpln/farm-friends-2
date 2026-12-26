import { WORKBENCH_HOURS } from './machines'
/**
 * Tio Cedinho's builds take real working hours (#242, owner approved 2026-12-15). The rules live in `builds/`; what
 * each build costs and unlocks is its own issue (#229 coop, #243 barn, #244 workbench).
 */

export const BUILD_ID = {
  secondGarden: 'second-garden',
  coop4: 'coop-4',
  coop8: 'coop-8',
  coop12: 'coop-12',
  silo: 'silo',
  workbench: 'bancada',
  barn4: 'barn-4',
  barn8: 'barn-8',
  barn12: 'barn-12',
} as const
export type BuildId = (typeof BUILD_ID)[keyof typeof BUILD_ID]

/** Working hours each build takes (they only count while the village is open, 05:00 to 19:00 Brasília). */
export const BUILD_HOURS: Readonly<Record<BuildId, number>> = {
  [BUILD_ID.secondGarden]: 12,
  [BUILD_ID.coop4]: 6,
  [BUILD_ID.coop8]: 12,
  [BUILD_ID.coop12]: 18,
  [BUILD_ID.silo]: 4,
  [BUILD_ID.workbench]: WORKBENCH_HOURS,
  [BUILD_ID.barn4]: 12,
  [BUILD_ID.barn8]: 18,
  [BUILD_ID.barn12]: 24,
}

/** Working minutes one visitor's help takes off the job (each visitor may help a job once). */
export const JOB_HELP_MINUTES = 10
