import { ArrowUpRight, LoaderCircle, RefreshCw } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { Button } from '@/components/ui/button'
import { accountAction, cancelLogin, useAccount } from '@/lib/account'

export function DesktopLogin() {
  const { pending, message, retry } = useAccount()
  const waiting = pending === 'login'
  const restoring = pending === 'restore'
  const loggingOut = pending === 'logout'
  const title = waiting
    ? 'Finish signing in'
    : retry
      ? 'Reconnect'
      : 'Sign in to Sidenote'

  return (
    <div
      aria-labelledby="login-title"
      className="view-enter flex w-full max-w-[328px] flex-col items-center text-center"
    >
      <BrandMark size={52} />

      <h1
        id="login-title"
        className="mt-6 text-[26px] font-medium leading-[1.18] tracking-[-0.028em] text-foreground"
      >
        {title}
      </h1>

      <p className="mt-2.5 max-w-[300px] text-[13.5px] leading-[1.55] text-muted-foreground [text-wrap:balance]">
        Sidenote understands your interview questions and drafts answers in seconds.
      </p>

      {message && (
        <p
          role="alert"
          className="mt-5 w-full rounded-[7px] border border-[var(--destructive)]/25 bg-[var(--destructive)]/8 px-3.5 py-2.5 text-center text-[12px] leading-5 text-[var(--destructive)]"
        >
          {message}
        </p>
      )}

      <div className="mt-6 flex w-full flex-col gap-2.5">
        {waiting ? (
          <div className="flex items-center gap-2">
            <Button
              className="h-10 min-w-[140px] flex-1 px-4 text-[13px] disabled:opacity-85"
              disabled
              aria-busy
              aria-label="Waiting for browser sign-in"
            >
              <LoaderCircle className="motion-safe:animate-spin" />
              Log in
            </Button>
            <Button
              variant="secondary"
              className="h-10 px-4 text-[13px]"
              onClick={cancelLogin}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <>
            <Button
              className="h-10 w-full px-5 text-[13px]"
              disabled={!!pending}
              aria-busy={restoring}
              onClick={() => void accountAction(retry ? 'restore' : 'login')}
            >
              {restoring ? <LoaderCircle className="motion-safe:animate-spin" /> : retry ? <RefreshCw /> : null}
              <span>{retry ? 'Retry connection' : 'Log in'}</span>
              {!retry && !restoring && <ArrowUpRight size={15} />}
            </Button>
            {retry && (
              <Button
                variant="secondary"
                className="h-9 w-full text-[12.5px]"
                disabled={!!pending}
                aria-busy={loggingOut}
                onClick={() => void accountAction('logout')}
              >
                {loggingOut && <LoaderCircle className="motion-safe:animate-spin" />}
                Sign out
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
