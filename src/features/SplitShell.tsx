import type { ReactNode } from 'react'
import { WindowControls } from '@/components/WindowControls'

export function SplitShell({
  children,
  rightContent,
}: {
  children: ReactNode
  rightContent?: ReactNode
}) {
  return (
    <main className="relative flex h-dvh flex-col overflow-hidden border border-[var(--border-popover)] bg-workspace text-foreground">
      <div
        data-tauri-drag-region
        className="login-window-controls absolute inset-x-0 top-0 z-20 flex h-10 items-center justify-end"
      >
        <WindowControls />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 min-[840px]:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <section className="flex min-h-0 flex-col items-center justify-center overflow-y-auto px-8 py-10 sm:px-10">
          {children}
        </section>

        <aside
          aria-hidden="true"
          className="relative hidden min-h-0 items-center justify-center overflow-hidden border-l border-[var(--border-subtle)] bg-[#140a07] min-[840px]:flex"
        >
          <img
            src="/login-bg.png"
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 90% 80% at 88% 96%, rgba(16, 12, 11, 0.34) 0%, rgba(16, 12, 11, 0.14) 48%, transparent 78%)',
            }}
          />
          <div className="relative z-10 flex w-full items-center justify-center px-8">
            {rightContent ?? (
              <img
                src="/overlay-component.png"
                alt=""
                draggable={false}
                style={{
                  filter:
                    'drop-shadow(0 18px 34px rgba(0, 0, 0, 0.34)) drop-shadow(0 42px 72px rgba(0, 0, 0, 0.28))',
                }}
                className="w-[94%] max-w-[700px] select-none object-contain"
              />
            )}
          </div>
        </aside>
      </div>
    </main>
  )
}
