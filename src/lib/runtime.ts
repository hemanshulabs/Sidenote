import { invoke, isTauri } from '@tauri-apps/api/core'
import { version } from '../../package.json'

export const APP_VERSION = version

export interface RuntimeInfo {
  version: string
  platform: string
  audioCapture: boolean
  firstRun?: boolean
}

export function getRuntimeInfo() {
  return isTauri() ? invoke<RuntimeInfo>('runtime_info') : Promise.resolve(null)
}
