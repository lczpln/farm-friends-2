import type { DebugApi } from '../apps/client/src/debug/debugApi'
import type { EntryDebugApi } from '../apps/client/src/debug/entryDebugApi'
import type { WorldDebugApi } from '../apps/client/src/debug/worldDebugApi'

declare global {
  interface Window {
    __ff2?: DebugApi
    __ff2entry?: EntryDebugApi
    __ff2world?: WorldDebugApi
  }
}
