import type { DebugApi } from '../apps/client/src/debug/debugApi'

declare global {
  interface Window {
    __ff2?: DebugApi
  }
}
