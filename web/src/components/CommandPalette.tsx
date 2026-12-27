import { ArrowRight, BookOpen, Compass, Download, Layers, ListChecks, Moon, Search, Sun, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export type NavTarget = 'overview' | 'session-flow' | 'features' | 'contributors' | 'docs' | 'download'

export function CommandPalette({
  open,
  theme,
  onClose,
  onNavigate,
  onToggleTheme,
}: {
  open: boolean
  theme: 'dark' | 'light'
  onClose: () => void
  onNavigate: (target: NavTarget) => void
  onToggleTheme: () => void
}) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const items = [
    { id: 'overview', label: 'Overview', detail: 'Sidenote desktop landing', icon: Compass, action: () => onNavigate('overview') },
    { id: 'session-flow', label: 'Workflow', detail: 'Animated brief, capture, overlay, and cleanup walkthrough', icon: ListChecks, action: () => onNavigate('session-flow') },
    { id: 'features', label: 'Features', detail: 'Transcription, brief context, AI and shortcuts', icon: Layers, action: () => onNavigate('features') },
    { id: 'contributors', label: 'Contributors', detail: 'People building Sidenote on GitHub', icon: Users, action: () => onNavigate('contributors') },
    { id: 'docs', label: 'Docs & guides', detail: 'Local model setup, AI routing, and screen-share checks', icon: BookOpen, action: () => onNavigate('docs') },
    { id: 'download', label: 'Download Sidenote', detail: 'Installers for Windows, macOS & Linux', icon: Download, action: () => onNavigate('download') },
    {
      id: 'theme',
      label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      detail: 'Toggle appearance',
      icon: theme === 'dark' ? Sun : Moon,
      action: onToggleTheme,
    },
  ].filter(item => {
    const q = query.trim().toLowerCase()
    return !q || item.label.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q)
  })

  const boundedIndex = items.length ? Math.min(activeIndex, items.length - 1) : 0

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setQuery('')
        setActiveIndex(0)
        onClose()
      } else if (event.key === 'ArrowDown' && items.length) {
        event.preventDefault()
        setActiveIndex(prev => (prev + 1) % items.length)
      } else if (event.key === 'ArrowUp' && items.length) {
        event.preventDefault()
        setActiveIndex(prev => (prev - 1 + items.length) % items.length)
      } else if (event.key === 'Enter' && items[boundedIndex]) {
        event.preventDefault()
        items[boundedIndex].action()
        setQuery('')
        setActiveIndex(0)
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose, items, boundedIndex])

  if (!open) return null

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation"
      onClick={() => { setQuery(''); setActiveIndex(0); onClose() }}
    >
      <div
        className="modal-surface w-full max-w-[540px] overflow-hidden rounded-[12px]"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search size={16} className="shrink-0 text-muted" />
          <input
            type="text"
            value={query}
            onChange={event => { setQuery(event.target.value); setActiveIndex(0) }}
            placeholder="Jump to a section or action…"
            aria-label="Search commands"
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-[14.5px] text-foreground placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={() => { setQuery(''); setActiveIndex(0); onClose() }}
            aria-label="Close search"
            className="grid size-7 place-items-center rounded-[5px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
          >
            <X size={15} />
          </button>
        </div>

        <ul className="max-h-80 space-y-0.5 overflow-y-auto p-2">
          {items.length > 0 ? (
            items.map((item, idx) => {
              const Icon = item.icon
              const selected = idx === boundedIndex
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.action()
                      setQuery('')
                      setActiveIndex(0)
                      onClose()
                    }}
                    className={
                      selected
                        ? 'flex w-full items-center justify-between gap-3 rounded-[7px] bg-[var(--accent-soft)] px-3 py-2.5 text-left transition-colors'
                        : 'flex w-full items-center justify-between gap-3 rounded-[7px] px-3 py-2.5 text-left text-foreground transition-colors hover:bg-[var(--bg-hover)]'
                    }
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon size={15} className={selected ? 'shrink-0 text-[var(--accent-text)]' : 'shrink-0 text-muted'} />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-foreground">
                          {item.label}
                        </p>
                        <p className="truncate text-[12px] text-muted">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <ArrowRight size={13.5} className={selected ? 'shrink-0 text-[var(--accent-text)]' : 'shrink-0 text-muted'} />
                  </button>
                </li>
              )
            })
          ) : (
            <li className="px-4 py-7 text-center text-[13.5px] text-muted">No matching pages or actions.</li>
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2.5 text-[12px] text-muted">
          <span>Use ↑↓ to move, Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  )
}
