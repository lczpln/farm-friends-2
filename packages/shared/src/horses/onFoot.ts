import { FARM_COMMAND, type FarmCommandType } from '../commands/farmCommand'

/**
 * What is done with a tool or the hands on the ground is done on foot (#888): the client gets the farmer off first. All
 * the rest (sheets, letters, shops, talking) works from the saddle.
 */
const ON_FOOT: ReadonlySet<FarmCommandType> = new Set([
  FARM_COMMAND.till,
  FARM_COMMAND.plant,
  FARM_COMMAND.water,
  FARM_COMMAND.harvest,
  FARM_COMMAND.refill,
  FARM_COMMAND.cut,
  FARM_COMMAND.plantTree,
  FARM_COMMAND.cast,
  FARM_COMMAND.reel,
])

export function isDoneOnFoot(command: FarmCommandType): boolean {
  return ON_FOOT.has(command)
}
