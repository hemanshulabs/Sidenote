import { DocumentIcon } from '@/components/DocumentIcon'

export function MeetingThumb() {
  return (
    <span
      aria-hidden="true"
      className="grid h-[44px] w-[76px] shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-thumb-list)]"
    >
      <DocumentIcon className="size-6 text-foreground/80" />
    </span>
  )
}
