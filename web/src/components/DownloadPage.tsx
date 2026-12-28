import { ArrowUpRight, ChevronDown, Download } from 'lucide-react'
import { useState } from 'react'
import { releaseUrl, repoUrl } from '../data/sidenote'
import { detectPlatform } from '../data/platform'
import type { PlatformId, useRelease } from '../data/release'
import { getLogoSrc, type AppTheme } from '../lib/themeAssets'

const platforms: Array<{ id: PlatformId; label: string; requirement: string; formats: string }> = [
  { id: 'windows', label: 'Windows', requirement: 'Windows 11 · 64-bit', formats: '.exe setup installer' },
  { id: 'macos', label: 'macOS', requirement: 'Apple Silicon & Intel', formats: '.dmg disk image' },
  { id: 'linux', label: 'Linux', requirement: 'x86_64', formats: '.AppImage & .deb packages' },
]

const help = [
  ['How do I install Sidenote?', 'On Windows, run the .exe installer; setup downloads about 570 MB of local models plus runtime files. On macOS, open the .dmg (Apple Silicon or Intel) and drag Sidenote to Applications. On Linux, install the .deb package or run chmod +x on the .AppImage.'],
  ['How do I upgrade from an earlier version?', 'Run the latest installer for your OS. Starting with v0.4.0 on Windows, the desktop app checks for new releases and asks before installing a signed update. On macOS and Linux, replace your previous app or package with the newer release below.'],
  ['Do I need an API key?', 'Local AI works without a key once setup finishes. For Cloud AI, add your own Groq key under Preferences, then Models & API keys. Groq limits and charges may apply.'],
]

export function DownloadPage({ release, failed, retry, theme = 'dark' }: ReturnType<typeof useRelease> & { theme?: AppTheme }) {
  const [selected, setSelected] = useState<PlatformId | null>(detectPlatform)
  const platform = platforms.find(item => item.id === selected) ?? platforms[0]
  const assets = selected === null ? [] : release?.assets[selected] ?? []
  const primary = assets[0]
  const secondary = assets[1]
  const macArchitecture = primary?.label === 'macOS Apple Silicon'
    ? 'Apple Silicon'
    : primary?.label === 'macOS Intel' ? 'Intel' : undefined
  const macInstallHelp = macArchitecture
    ? `Downloads the ${macArchitecture} (.dmg) installer by default. Drag Sidenote to Applications after opening.`
    : 'Open the .dmg when available. Drag Sidenote to Applications after opening.'

  return (
    <div className="panel-enter mx-auto max-w-[660px] px-5 py-16 sm:px-8 sm:py-22">
      <section className="section-tray">
        <div className="section-head">
          <span>Download</span>
          <span>Windows · macOS · Linux</span>
        </div>
        <div className="section-body p-8 text-center sm:p-11">
        <span className="mx-auto mb-5 block size-12" aria-hidden="true">
          <img src={getLogoSrc(theme)} alt="" width={48} height={48} className="brand-mark" />
        </span>
        <h1 className="text-[32px] font-medium tracking-[-0.03em] text-foreground sm:text-[38px] sm:leading-[1.1]">
          Download Sidenote
        </h1>
        <p className="mt-2.5 text-[14.5px] text-muted">
          Windows, macOS &amp; Linux · Google or GitHub sign-in from v0.6.1
        </p>

        {selected === null ? (
          <p className="mx-auto mt-7 max-w-md text-[15px] leading-6 text-muted">
            Sidenote is a desktop app. Open this page on Windows, macOS or Linux to download the installer.
          </p>
        ) : (
          <>
        <div
          role="tablist"
          aria-label="Operating system"
          className="mx-auto mt-7 inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-subtle)] bg-workspace p-1"
        >
          {platforms.map(item => {
            const active = item.id === selected
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelected(item.id)}
                className={
                  active
                    ? 'white-btn h-8 rounded-[5px] px-4 text-[13px] font-medium'
                    : 'h-8 rounded-[5px] px-4 text-[13px] font-medium text-muted transition-colors hover:text-foreground'
                }
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <p className="mt-4 text-[13px] text-muted">
          {platform.requirement} · {platform.formats}
        </p>

        <div className="mt-6" aria-live="polite">
          {release ? (
            primary ? (
              <>
                <a
                  href={primary.download}
                  className="primary-btn inline-flex h-10 items-center justify-center gap-2 rounded-[6px] px-5.5 text-[14px] font-medium"
                >
                  <Download size={15} />
                  <span>Download for {platform.label}</span>
                </a>
                <p className="mt-4 text-[13px] tabular-nums text-muted">
                  {release.tag} · {primary.detail} · {primary.size} · {release.date}
                </p>
                {secondary && (
                  <p className="mt-2 text-[13px] text-muted">
                    {selected === 'macos' ? 'Using an Intel Mac? ' : 'Using Debian or Ubuntu? '}
                    <a
                      href={secondary.download}
                      className="font-medium text-foreground underline decoration-[var(--border-popover)] underline-offset-4 transition-colors hover:decoration-foreground"
                    >
                      Download {secondary.format} ({secondary.size})
                    </a>
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <p className="text-[14px] text-muted">
                  {platform.label} setup ({platform.formats}) is not available for {release.tag} yet.
                </p>
                <a
                  className="primary-btn inline-flex h-10 items-center gap-2 rounded-[6px] px-5 text-[14px] font-medium"
                  href={`${repoUrl}/actions/workflows/platform-builds.yml`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View {platform.label} builds <ArrowUpRight size={14} />
                </a>
              </div>
            )
          ) : failed ? (
            <div className="space-y-4 text-[14px]">
              <p className="text-muted">We couldn’t load the latest installer.</p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={retry}
                  className="white-btn inline-flex h-10 items-center rounded-[6px] px-4 text-[14px] font-medium"
                >
                  Try again
                </button>
                <a
                  className="primary-btn inline-flex h-10 items-center rounded-[6px] px-4 text-[14px] font-medium"
                  href={releaseUrl + '/latest'}
                >
                  Open GitHub Releases
                </a>
              </div>
            </div>
          ) : (
            <div role="status" className="flex flex-col items-center gap-3 py-5">
              <span className="inline-spinner" aria-hidden="true" />
              <p className="text-[13px] text-muted">Checking the latest release…</p>
            </div>
          )}
        </div>

        <p className="mx-auto mt-8 max-w-md border-t border-[var(--border-subtle)] pt-5 text-[12.5px] leading-6 text-muted">
          {selected === 'windows'
            ? 'Windows may show an unknown publisher warning when launching the unsigned setup installer.'
            : selected === 'macos'
              ? macInstallHelp
              : 'Downloads the portable .AppImage setup by default. Mark it executable before running, or use the .deb package for Debian and Ubuntu.'}
        </p>
          </>
        )}
        </div>
      </section>

      <section
        className="section-tray mt-6"
        aria-label="Installation help"
      >
        <div className="section-head">
          <span>Installation help</span>
        </div>
        <div className="section-body divide-y divide-[var(--border-subtle)] px-5">
        {help.map(([title, body]) => (
          <details key={title} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-medium text-foreground transition-colors hover:text-[var(--accent-text)]">
              {title}
              <ChevronDown
                size={15}
                className="shrink-0 text-muted transition-transform duration-150 ease-[var(--ease-out)] motion-reduce:transition-none group-open:rotate-180"
              />
            </summary>
            <p className="pb-5 text-[13.5px] leading-[1.65] text-muted">{body}</p>
          </details>
        ))}
        </div>
      </section>
    </div>
  )
}
