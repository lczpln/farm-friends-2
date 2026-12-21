import { machineJob, type PlayerDoc } from '@ff2/shared'
import { ACTION } from '../constants/interaction'
import type { ActionExtras } from '../interaction/ActionBubbles'

export function machineCountdown(doc: PlayerDoc, id: number | undefined, now: number) {
  const job = machineJob(id === undefined ? undefined : doc.layout.placed.find((p) => p.id === id))
  if (!job) return undefined
  const minutes = Math.max(0, Math.ceil((job.readyAt - now) / 60000))
  return minutes ? Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') : 'Pronto'
}

export function machineActions(doc: PlayerDoc, id: number | undefined, now: number): ActionExtras {
  const text = machineCountdown(doc, id, now)
  if (!text) return {}
  const state = { locked: true, caption: { text } }
  return { [ACTION.move]: state, [ACTION.storeDecoration]: state }
}
