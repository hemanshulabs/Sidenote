import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Side = 'top' | 'bottom' | 'right'
type PlacedSide = Side | 'left'

const OPEN_DELAY_MS = 340
const WARM_WINDOW_MS = 320
const EXIT_MS = 95
const VIEWPORT_MARGIN = 8
const OFFSET_VERTICAL = 6
const OFFSET_HORIZONTAL = 7

let lastClosedAt = 0
let dismissActive: (() => void) | null = null

export function Tooltip({
  label,
  shortcut,
  side = 'bottom',
  disabled = false,
  fullWidth = false,
  children,
}: {
  label: string
  shortcut?: string
  side?: Side
  disabled?: boolean
  fullWidth?: boolean
  children: ReactNode
}) {
  const id = useId()
  const triggerRef = useRef<HTMLSpanElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const openTimerRef = useRef<number | undefined>(undefined)
  const exitTimerRef = useRef<number | undefined>(undefined)

  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [layout, setLayout] = useState<{
    top: number
    left: number
    placedSide: PlacedSide
    origin: string
  } | null>(null)

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== undefined) {
      window.clearTimeout(openTimerRef.current)
      openTimerRef.current = undefined
    }
    if (exitTimerRef.current !== undefined) {
      window.clearTimeout(exitTimerRef.current)
      exitTimerRef.current = undefined
    }
  }, [])

  const unmountNow = useCallback(() => {
    clearTimers()
    setOpen(false)
    setMounted(false)
    setLayout(null)
  }, [clearTimers])

  const openNow = useCallback(() => {
    if (dismissActive && dismissActive !== unmountNow) {
      dismissActive()
    }
    dismissActive = unmountNow
    setMounted(true)
    setOpen(true)
  }, [unmountNow])

  const show = (immediate = false) => {
    if (disabled) return
    clearTimers()
    const isWarm = Date.now() - lastClosedAt < WARM_WINDOW_MS
    if (immediate || isWarm) {
      openNow()
      return
    }
    openTimerRef.current = window.setTimeout(openNow, OPEN_DELAY_MS)
  }

  const hide = (instant = false) => {
    clearTimers()
    if (!mounted && !open) return
    lastClosedAt = Date.now()
    if (instant) {
      if (dismissActive === unmountNow) dismissActive = null
      unmountNow()
      return
    }
    // A neighboring trigger can dismiss this tooltip before its exit completes.
    setOpen(false)
    exitTimerRef.current = window.setTimeout(() => {
      if (dismissActive === unmountNow) dismissActive = null
      setMounted(false)
      setLayout(null)
    }, EXIT_MS)
  }

  if (disabled && (mounted || open || layout !== null)) {
    setOpen(false)
    setMounted(false)
    setLayout(null)
  }

  useEffect(() => {
    if (!disabled) return
    clearTimers()
    if (dismissActive === unmountNow) dismissActive = null
  }, [disabled, clearTimers, unmountNow])

  useEffect(() => () => {
    clearTimers()
    if (dismissActive === unmountNow) dismissActive = null
  }, [clearTimers, unmountNow])

  useLayoutEffect(() => {
    if (!mounted || disabled || !triggerRef.current || !tooltipRef.current) return

    const updatePosition = () => {
      const triggerEl = triggerRef.current
      const tipEl = tooltipRef.current
      if (!triggerEl || !tipEl) return

      const rect = triggerEl.getBoundingClientRect()
      const tipWidth = tipEl.offsetWidth
      const tipHeight = tipEl.offsetHeight
      const vw = window.innerWidth
      const vh = window.innerHeight

      let placedSide: PlacedSide = side
      let top: number
      let left: number

      if (side === 'right') {
        const fitsRight = rect.right + OFFSET_HORIZONTAL + tipWidth + VIEWPORT_MARGIN <= vw
        const fitsLeft = rect.left - OFFSET_HORIZONTAL - tipWidth >= VIEWPORT_MARGIN
        placedSide = fitsRight || !fitsLeft ? 'right' : 'left'
        left = placedSide === 'right'
          ? rect.right + OFFSET_HORIZONTAL
          : rect.left - OFFSET_HORIZONTAL - tipWidth
        top = rect.top + rect.height / 2 - tipHeight / 2
      } else {
        const fitsBottom = rect.bottom + OFFSET_VERTICAL + tipHeight + VIEWPORT_MARGIN <= vh
        const fitsTop = rect.top - OFFSET_VERTICAL - tipHeight >= VIEWPORT_MARGIN
        if (side === 'bottom' && !fitsBottom && fitsTop) placedSide = 'top'
        else if (side === 'top' && !fitsTop && fitsBottom) placedSide = 'bottom'

        top = placedSide === 'bottom'
          ? rect.bottom + OFFSET_VERTICAL
          : rect.top - OFFSET_VERTICAL - tipHeight
        left = rect.left + rect.width / 2 - tipWidth / 2
      }

      left = Math.max(VIEWPORT_MARGIN, Math.min(vw - tipWidth - VIEWPORT_MARGIN, left))
      top = Math.max(VIEWPORT_MARGIN, Math.min(vh - tipHeight - VIEWPORT_MARGIN, top))

      const triggerCenterX = rect.left + rect.width / 2 - left
      const triggerCenterY = rect.top + rect.height / 2 - top
      const originX = Math.max(6, Math.min(tipWidth - 6, triggerCenterX))
      const originY = Math.max(4, Math.min(tipHeight - 4, triggerCenterY))
      const origin = placedSide === 'bottom'
        ? `${originX}px 0px`
        : placedSide === 'top'
          ? `${originX}px ${tipHeight}px`
          : placedSide === 'right'
            ? `0px ${originY}px`
            : `${tipWidth}px ${originY}px`

      const next = { top: Math.round(top), left: Math.round(left), placedSide, origin }
      setLayout(prev =>
        prev && prev.top === next.top && prev.left === next.left && prev.placedSide === next.placedSide && prev.origin === next.origin
          ? prev
          : next,
      )
    }

    updatePosition()

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') unmountNow()
    }
    const onScroll = () => unmountNow()
    window.addEventListener('keydown', onEscape)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('keydown', onEscape)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [mounted, disabled, side, label, shortcut, unmountNow])

  return (
    <>
      <span
        ref={triggerRef}
        className={fullWidth ? 'flex w-full shrink-0' : 'inline-flex shrink-0'}
        aria-describedby={mounted && !disabled ? id : undefined}
        onMouseEnter={() => show(false)}
        onMouseLeave={() => hide(false)}
        onFocusCapture={event => {
          if (event.target.matches(':focus-visible')) show(true)
        }}
        onBlurCapture={() => hide(true)}
        onPointerDownCapture={() => hide(true)}
      >
        {children}
      </span>
      {mounted && !disabled && typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={tooltipRef}
            id={id}
            role="tooltip"
            data-side={layout?.placedSide ?? side}
            data-state={open ? 'open' : 'closed'}
            style={{
              top: layout?.top ?? 0,
              left: layout?.left ?? 0,
              transformOrigin: layout?.origin ?? 'center',
              visibility: layout ? 'visible' : 'hidden',
            }}
            className="tooltip-surface pointer-events-none fixed z-[60] flex max-w-[260px] items-center gap-1.5 rounded-[6px] px-2 py-[4.5px] text-[11px] font-medium leading-[14px] tracking-[-0.005em] whitespace-nowrap"
          >
            <span>{label}</span>
            {shortcut && (
              <kbd className="tooltip-kbd rounded-[4px] px-[4px] py-[1px] font-sans text-[10px] font-medium leading-[13px] tracking-[0.01em]">
                {shortcut}
              </kbd>
            )}
          </span>,
          document.body,
        )}
    </>
  )
}
