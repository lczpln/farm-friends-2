import type { XpGain } from '../commands/runFarmCommand'
import type { DocMessage } from '../net/farmRoomProtocol'
export const BREJO_ROOM_NAME = 'brejo'
export const BREJO_ROOM_JOIN_PATH = '/api/rooms/brejo'
export const CLINIC_ROOM_NAME = 'clinic'
export const CLINIC_ROOM_JOIN_PATH = '/api/rooms/clinic'
export const BREJO_MSG = {
  gathered: 'brejo-gathered',
  gather: 'brejo-gather',
  rescued: 'brejo-rescued',
  readRescue: 'read-rescue',
  paidRescue: 'paid-rescue',
} as const
export interface BrejoGathered extends DocMessage {
  id: number
  refusal?: string
  xpGain?: XpGain
}
export interface PaidRescue extends DocMessage {
  /** Amount actually taken by this request. Zero for waivers and retries. */
  charge: number
}
export interface RescueMessage {
  pending?: true
  charge: number
  fromRiver?: boolean
}

export const BREJO_GATHER_ENERGY = 1
export const BREJO_LARVAE_QTY = 4
