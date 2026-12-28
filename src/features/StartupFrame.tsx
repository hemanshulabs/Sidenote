import type { ReactNode } from 'react'
import { BrandMark } from '@/components/BrandMark'
import { WindowControls } from '@/components/WindowControls'
import { cn } from '@/lib/utils'

export function StartupFrame({ label, children, wide }: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <main className="flex h-dvh flex-col overflow-hidden border border-[var(--border-popover)] bg-workspace text-xs text-foreground">
      <header data-tauri-drag-region className="flex h-10 shrink-0 items-center justify-between bg-background pl-4">
        <span className="pointer-events-none flex items-center gap-2 font-medium tracking-tight">
          <BrandMark size={19} />
          <span className="translate-y-[0.5px] leading-none">Sidenote</span>
          <span className="mx-0.5 h-3 w-px bg-[var(--border-popover)]" />
          <span className="font-normal leading-none text-muted-foreground">{label}</span>
        </span>
        <WindowControls />
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center p-3 [@media(min-height:560px)]:p-6">
        <div className={cn('section-tray flex max-h-full w-full flex-col', wide ? 'max-w-[528px]' : 'max-w-[398px]')}>
          <div className="section-body flex min-h-0 flex-col overflow-hidden">{children}</div>
        </div>
      </div>
    </main>
  )
}
