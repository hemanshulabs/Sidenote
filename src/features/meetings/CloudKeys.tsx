import { ArrowUpRight, LoaderCircle } from 'lucide-react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

import { useSlots } from './useSlots'

export function CloudKeys() {
  const { slots, error, setError, refresh } = useSlots()
  const [busy, setBusy] = useState(false)
  const [remove, setRemove] = useState<number>()

  async function change(args: { slot: number } | { key: string }) {
    setBusy(true)
    setError('')
    try {
      await invoke('slot' in args ? 'groq_remove' : 'groq_add', args)
      setRemove(undefined)
      await refresh()
    } catch (code) {
      setError(code === 'duplicate_key' ? 'This key is already saved.' : 'Could not update your keys. Check the key and try again.')
    } finally { setBusy(false) }
  }

  return (
    <section className="section-tray text-[12px]">
      <div className="section-head">
        <span>Models</span>
      </div>
      <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div className="max-w-lg space-y-1">
          <h3 className="text-[12.5px] font-medium text-foreground">Local AI</h3>
          <p className="text-[12px] leading-5 text-muted-foreground">
            Qwen 2.5 0.5B Instruct runs on your device to draft answers from your meeting brief. No API key required.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-foreground/85">
          <span aria-hidden="true" className="size-[6px] rounded-[2px] bg-[var(--ready)]" />
          On device
        </span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div className="max-w-lg space-y-1">
          <h3 className="text-[12.5px] font-medium text-foreground">Speech recognition</h3>
          <p className="text-[12px] leading-5 text-muted-foreground">
            Whisper.cpp (English tiny) and Silero VAD transcribe selected meeting audio locally while your microphone stays off.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-foreground/85">
          <span aria-hidden="true" className="size-[6px] rounded-[2px] bg-[var(--ready)]" />
          On device
        </span>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-lg space-y-1">
            <h3 className="text-[12.5px] font-medium text-foreground">Cloud AI &middot; Groq</h3>
            <p className="text-[12px] leading-5 text-muted-foreground">
              Add a Groq key to use GPT-OSS 20B or 120B with permission for individual meetings. Your Groq plan determines limits and charges.
            </p>
            <p className="text-[11.5px] leading-5 text-muted-foreground">
              Cloud AI tries saved keys in order when a key is rate limited or rejected, then falls back to this device. Keys stay in Windows Credential Manager. Use one key per independently authorized organization. Keys in the same organization share limits.
            </p>
          </div>
          <a
            href="https://console.groq.com/keys"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex max-w-full shrink-0 flex-col gap-1 rounded-[6px] focus-visible:outline-primary"
            onClick={event => {
              if (!isTauri()) return
              event.preventDefault()
              void invoke('open_groq_keys').catch(() => setError('Open console.groq.com/keys in your browser.'))
            }}
          >
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-foreground">
              Create a Groq API key <ArrowUpRight aria-hidden="true" size={13} />
            </span>
            <span className="break-all text-[11px] text-muted-foreground underline underline-offset-4 group-hover:text-foreground">
              https://console.groq.com/keys
            </span>
          </a>
        </div>

        {isTauri() && (
          <div className="space-y-3 pt-1">
            {slots.map(slot => (
              <div className="flex items-center justify-between gap-3 py-1" key={slot}>
                <span className="text-[12px] text-foreground">
                  {remove === slot ? 'Remove this key from this device?' : 'Groq key ' + slot}
                </span>
                <div className="flex items-center gap-2">
                  {remove === slot && <Button size="sm" variant="ghost" onClick={() => setRemove(undefined)}>Cancel</Button>}
                  <Button size="sm" variant="secondary" aria-busy={busy} disabled={busy} onClick={() => remove === slot ? void change({ slot }) : setRemove(slot)}>
                    {busy && remove === slot && <LoaderCircle className="motion-safe:animate-spin" />}
                    {remove === slot ? 'Confirm removal' : 'Remove'}
                  </Button>
                </div>
              </div>
            ))}
            {slots.length < 5 && (
              <form
                className="flex items-center gap-2 pt-1"
                autoComplete="off"
                onSubmit={event => {
                  event.preventDefault()
                  const input = event.currentTarget.elements.namedItem('credential') as HTMLInputElement
                  const key = input.value.trim()
                  input.value = ''
                  void change({ key })
                }}
              >
                <input
                  name="credential"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={16}
                  maxLength={512}
                  aria-label="Groq API key"
                  placeholder="Groq API key"
                  className="h-8 min-w-0 flex-1 rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-[12px] transition-colors focus:border-[var(--border-input-focus)] focus:outline-none"
                />
                <Button className="h-8 px-3" aria-busy={busy} disabled={busy}>
                  {busy && <LoaderCircle className="motion-safe:animate-spin" />}
                  Add key
                </Button>
              </form>
            )}
            {error && <p role="alert" className="text-[12px] text-red-400">{error}</p>}
          </div>
        )}
      </div>
      </div>
    </section>
  )
}
