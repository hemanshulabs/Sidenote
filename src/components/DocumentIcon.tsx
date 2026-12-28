import { cn } from '@/lib/utils'

export function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('size-5 shrink-0 text-foreground/85', className)}
    >
      <path
        d="M6 2.5h8.2L19.5 7.8V19.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z"
        fill="currentColor"
      />
      <path
        d="M14.2 2.5V6.6a1.2 1.2 0 0 0 1.2 1.2h4.1L14.2 2.5Z"
        fill="var(--bg-card)"
        fillOpacity="0.45"
      />
      <rect x="7.5" y="11" width="9" height="1.6" rx="0.8" fill="var(--bg-card)" />
      <rect x="7.5" y="14" width="9" height="1.6" rx="0.8" fill="var(--bg-card)" />
      <rect x="7.5" y="17" width="6" height="1.6" rx="0.8" fill="var(--bg-card)" />
    </svg>
  )
}
