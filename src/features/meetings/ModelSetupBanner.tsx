import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { retrySetup, useModelSetup } from './modelSetup'

export function ModelSetupBanner() {
  const { status, starting, error } = useModelSetup()
  if (!status && !error) return null
  if (status?.speech && status.answers) return null
  const pending = starting || status?.running
  const title = error ? 'Couldn’t check local models'
    : pending ? 'Setting up local models' : 'Local setup incomplete'

  return (
    <section className="section-tray relative mb-5 overflow-hidden text-[12px]">
      <div className="section-body flex flex-wrap items-center gap-3 p-3.5">
        <div className="min-w-0 flex-1">
          <p role="status" className="font-medium text-foreground">{title}</p>
          <p className="mt-0.5 text-[11.5px] leading-5 text-muted-foreground">
            {status && <>English transcription {status.speech ? 'ready' : 'pending'} · Local answers {status.answers ? 'ready' : 'pending'}</>}
          </p>
          {pending && <p className="mt-0.5 text-[11px] text-muted-foreground">
            You can prepare meetings while setup continues in the background.
            {status?.running && status.progress !== null && ' Current package ' + status.progress + '%'}
          </p>}
          {!pending && <p className="mt-0.5 text-[11px] text-muted-foreground">Check your internet connection and free disk space, then retry.</p>}
        </div>
        {(!pending || starting) && (
          <Button size="sm" variant="secondary" aria-busy={starting} disabled={starting} onClick={() => void retrySetup()}>
            {starting && <LoaderCircle className="motion-safe:animate-spin" />}
            Retry setup
          </Button>
        )}
      </div>
      {pending && status?.running && status.progress !== null && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[var(--accent-toggle)] transition-transform duration-300 motion-reduce:transition-none"
          style={{ transform: `scaleX(${Math.max(0, Math.min(100, status.progress)) / 100})` }}
        />
      )}
    </section>
  )
}
