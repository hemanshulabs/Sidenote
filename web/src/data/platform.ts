import type { PlatformId } from './release'

const mobile = /android|iphone|ipad|ipod/i

/**
 * The desktop platform to preselect, or null on a phone or tablet.
 *
 * Android browsers include "Linux" in their user agent, so mobile is checked
 * first; otherwise they would be offered the Linux installers.
 * Modern iPadOS in desktop mode sends a "Macintosh" user agent without "iPad",
 * so a Macintosh UA with touch points is also treated as a tablet.
 */
export function detectPlatform(
  userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  maxTouchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0,
): PlatformId | null {
  const agent = userAgent.toLowerCase()
  if (mobile.test(agent)) return null
  if (agent.includes('macintosh') && maxTouchPoints > 0) return null
  if (agent.includes('mac')) return 'macos'
  if (agent.includes('linux')) return 'linux'
  return 'windows'
}
