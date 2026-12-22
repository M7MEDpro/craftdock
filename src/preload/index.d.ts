import type { CraftDockAPI } from './index'

declare global {
  interface Window {
    craftdock: CraftDockAPI
  }
}
