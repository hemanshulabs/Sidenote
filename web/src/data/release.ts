import { useEffect, useState } from 'react'
import { releaseUrl } from './sidenote'
import { failedRefresh, type ReleaseState } from './releaseState'

export type PlatformId = 'windows' | 'macos' | 'linux'

export type DownloadAsset = {
  label: string
  detail: string
  format: string
  name: string
  size: string
  download: string
  checksum?: string
}

export type ReleaseInfo = {
  tag: string
  date: string
  notes: string
  assets: Record<PlatformId, DownloadAsset[]>
}

type Asset = { name: string; size: number; state: string; browser_download_url: string }
type Release = { tag_name: string; draft: boolean; prerelease: boolean; published_at: string; assets: Asset[] }

const EXPECTED_PATH_PREFIX = new URL(releaseUrl).pathname.toLowerCase() + '/download/'

function isSafeAssetUrl(rawUrl: string, tag: string, name: string) {
  try {
    const parsed = new URL(rawUrl)
    const expectedPath = `${EXPECTED_PATH_PREFIX}${tag}/${name}`.toLowerCase()
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'github.com' &&
      parsed.pathname.toLowerCase() === expectedPath &&
      !parsed.search &&
      !parsed.hash
    )
  } catch {
    return false
  }
}

function formatSize(bytes: number) {
  return (bytes / 1_048_576).toFixed(2) + ' MiB'
}

function isUploadedAsset(item: Asset, tag: string) {
  return (
    item.state === 'uploaded' &&
    Number.isSafeInteger(item.size) &&
    item.size > 0 &&
    isSafeAssetUrl(item.browser_download_url, tag, item.name)
  )
}

function toDownloadAsset(
  item: Asset,
  all: Asset[],
  tag: string,
  label: string,
  detail: string,
  format: string,
): DownloadAsset {
  const checksumAsset = all.find(
    a => a.name === item.name + '.sha256' && isUploadedAsset(a, tag),
  )
  return {
    label,
    detail,
    format,
    name: item.name,
    size: formatSize(item.size),
    download: item.browser_download_url,
    checksum: checksumAsset?.browser_download_url,
  }
}

function parseRelease(data: Release): ReleaseInfo {
  const tag = data.tag_name
  const date = new Date(data.published_at)
  if (data.draft || data.prerelease || !/^v\d+\.\d+\.\d+$/.test(tag) || !Number.isFinite(date.getTime())) {
    throw Error('invalid_release')
  }

  const uploaded = data.assets.filter(a => isUploadedAsset(a, tag))
  const windows: DownloadAsset[] = []
  const macos: DownloadAsset[] = []
  const linux: DownloadAsset[] = []

  const winSetup = uploaded.find(a => a.name === `Sidenote_${tag.slice(1)}_x64-setup.exe`)
    ?? uploaded.find(a => a.name.toLowerCase().endsWith('-setup.exe'))
  if (winSetup) {
    windows.push(toDownloadAsset(winSetup, uploaded, tag, 'Windows x64 installer', 'NSIS setup', '.exe'))
  }

  for (const item of uploaded) {
    const lower = item.name.toLowerCase()
    if (lower.endsWith('.dmg')) {
      const appleSilicon = lower.includes('aarch64') || lower.includes('arm64')
      const intel = lower.includes('x64') || lower.includes('x86_64')
      const label = appleSilicon ? 'macOS Apple Silicon' : intel ? 'macOS Intel' : 'macOS installer'
      const detail = appleSilicon ? 'M1 – M4 chips' : intel ? 'x86_64 Macs' : 'Disk image'
      macos.push(toDownloadAsset(item, uploaded, tag, label, detail, '.dmg'))
    } else if (lower.endsWith('.appimage')) {
      linux.push(toDownloadAsset(item, uploaded, tag, 'Linux AppImage', 'Portable x86_64', '.AppImage'))
    } else if (lower.endsWith('.deb')) {
      linux.push(toDownloadAsset(item, uploaded, tag, 'Linux Debian / Ubuntu', 'APT / dpkg x86_64', '.deb'))
    }
  }

  macos.sort((a, b) => Number(a.label !== 'macOS Apple Silicon') - Number(b.label !== 'macOS Apple Silicon'))
  linux.sort((a, b) => Number(a.format !== '.AppImage') - Number(b.format !== '.AppImage'))

  if (!windows.length && !macos.length && !linux.length) {
    throw Error('no_installers')
  }

  return {
    tag,
    date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
    notes: `${releaseUrl}/tag/${tag}`,
    assets: { windows, macos, linux },
  }
}

async function latest(signal: AbortSignal): Promise<ReleaseInfo> {
  const response = await fetch('https://api.github.com/repos/hemanshulabs/sidenote/releases/latest', {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-cache',
  })
  if (!response.ok) throw Error('fetch_failed')
  const data: Release = await response.json()
  return parseRelease(data)
}

export function useRelease() {
  const [state, setState] = useState<ReleaseState<ReleaseInfo>>({ failed: false })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12000)
    let active = true
    void latest(controller.signal).then(value => {
      if (active) setState({ release: value, failed: false })
    }).catch(() => {
      if (active) setState(failedRefresh)
    }).finally(() => clearTimeout(timeout))
    const timer = setInterval(() => setAttempt(n => n + 1), 30 * 60 * 1000)
    return () => { active = false; clearTimeout(timeout); clearInterval(timer); controller.abort() }
  }, [attempt])
  return {
    release: state.release,
    failed: state.failed,
    retry: () => { setState(current => ({ ...current, failed: false })); setAttempt(n => n + 1) },
  }
}
