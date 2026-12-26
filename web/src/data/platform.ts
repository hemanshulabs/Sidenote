import type { PlatformId } from './release'

const mobile = /android|iphone|ipad|ipod/i

/**
 * The desktop platform to preselect, or null on a phone or tablet.
 *
 * Android browsers include "Linux" in their user agent, so mobile is checked
 * first; otherwise they would be offered the Linux installers.
 */
export function detectPlatform(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): PlatformId | null {
  const agent = userAgent.toLowerCase()
  if (mobile.test(agent)) return null
  if (agent.includes('mac')) return 'macos'
  if (agent.includes('linux')) return 'linux'
  return 'windows'
}
