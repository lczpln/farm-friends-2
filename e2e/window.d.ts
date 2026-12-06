import type { DebugApi } from '../apps/client/src/debug/debugApi'
import type { EntryDebugApi } from '../apps/client/src/debug/entryDebugApi'

declare global {
  interface Window {
    __ff2?: DebugApi
    __ff2entry?: EntryDebugApi
  }
}
