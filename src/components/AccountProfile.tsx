import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { useAccount } from '@/lib/account'
import { cn } from '@/lib/utils'

const defaultAvatar = '/default-avatar.svg'

function avatarSource(provider: string | null, value: string | null) {
  if (!value) return defaultAvatar
  try {
    const url = new URL(value)
    const allowed = provider === 'github' ? url.hostname === 'avatars.githubusercontent.com'
      : provider === 'google' && /^lh[3-6]\.googleusercontent\.com$/.test(url.hostname)
    if (allowed && url.protocol === 'https:' && !url.port && !url.username && !url.password && url.pathname !== '/') {
      return url.origin + url.pathname
    }
  } catch { /* Invalid photos use the bundled avatar. */ }
  return defaultAvatar
}

export function AccountProfile({ compact = false, avatarOnly = false }: { compact?: boolean; avatarOnly?: boolean }) {
  const { email, displayName, photoUrl, provider } = useAccount()
  const [failed, setFailed] = useState<string>()
  const src = avatarSource(provider, photoUrl)
  const label = email?.replace(/^@/, '').split('@')[0] || 'Account'
  const name = displayName || label.split(/[._-]+/).filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')

  return (
    <span className={cn('flex min-w-0 items-center text-left', compact ? 'gap-2' : 'gap-2.5')}>
      <img
        key={src}
        src={failed === src ? defaultAvatar : src}
        alt=""
        referrerPolicy="no-referrer"
        className={cn('shrink-0 rounded-[8px] bg-secondary object-cover', avatarOnly ? 'size-7' : compact ? 'size-8' : 'size-9')}
        onLoad={() => { if (failed !== src) setFailed(undefined) }}
        onError={() => { if (src !== defaultAvatar) setFailed(src) }}
      />
      {!avatarOnly && <span className="min-w-0">
        <span className={cn('block truncate font-semibold tracking-[-0.015em] text-foreground', compact ? 'text-[12px] leading-4' : 'text-[14px] leading-5')}>{name}</span>
        <span className={cn('block truncate text-muted-foreground', compact ? 'text-[11px] leading-4' : 'text-[12.5px] leading-[18px]')}>{email}</span>
      </span>}
    </span>
  )
}

export type ThemeProps = { theme: 'dark' | 'light'; onToggleTheme: () => void }

export function ThemeSwitch({ theme, onToggleTheme }: ThemeProps) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <Sun size={15} className={theme === 'light' ? 'text-foreground' : 'text-muted-foreground/70'} />
      <button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Toggle dark theme"
        onClick={onToggleTheme} className="theme-pill-switch">
        <span className="theme-pill-thumb" />
      </button>
      <Moon size={15} className={theme === 'dark' ? 'text-foreground' : 'text-muted-foreground/70'} />
    </div>
  )
}
