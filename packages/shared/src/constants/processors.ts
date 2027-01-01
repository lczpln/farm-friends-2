import { BARN_ITEM_ID } from '../items/barn'
import { COOP_ITEM_ID } from '../items/coop'
import type { MachineId } from './machines'

/**
 * The machines that turn one thing into another with the same stars, one at a time, through the night and with the game
 * closed: the hours of a batch and what comes out of each thing. A new one is a line here (commands/processing.ts has
 * the rules) and one in the client's `PROCESSOR_LOOK`.
 */
export const PROCESSORS = {
  maioneseira: { hours: 3, makes: { [COOP_ITEM_ID.ovo]: COOP_ITEM_ID.maionese } },
  prensa: {
    hours: 4,
    makes: {
      [BARN_ITEM_ID.leiteVaca]: BARN_ITEM_ID.queijo,
      [BARN_ITEM_ID.leiteCabra]: BARN_ITEM_ID.queijoCabra,
    },
  },
} as const satisfies Partial<Record<MachineId, { hours: number; makes: Readonly<Record<string, string>> }>>
export type ProcessorId = keyof typeof PROCESSORS
export const PROCESSOR_IDS = Object.keys(PROCESSORS) as ProcessorId[]
export const isProcessorId = (id: unknown): id is ProcessorId => typeof id === 'string' && Object.hasOwn(PROCESSORS, id)
