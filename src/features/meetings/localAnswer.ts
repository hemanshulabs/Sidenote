import { Channel, invoke } from '@tauri-apps/api/core'
import { useEffect, useMemo, useRef, useState } from 'react'
import { answerStyle, formatted } from './format'
import { resumeEvidence } from './answer'
import type { Meeting } from './meetings'

type Context = Pick<Meeting, 'brief' | 'agent'>

function field(text: string, max: number) {
  return text.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
}

export function buildInput({ brief, agent }: Context, question: string) {
  const style = answerStyle(question)
  // The local runtime rejects newlines in its input. Flatten any line breaks a
  // pasted question brings, still keeping < and > (encode() escapes those).
  const prompt = question.replace(/\s+/g, ' ').trim().slice(0, 800)
  if (style === 'code' || style === 'table') return encode({ question: prompt })
  const evidence = resumeEvidence({ brief, agent }, question)
    .filter(line => !/@|https?:|www\.|(?:\d[ ().+-]*){9}/i.test(line))
    .slice(0, 3).map(line => field(line, 200))

  return encode({
    role: field(brief.role, 80),
    jobRequirements: field([brief.skills, brief.experience, brief.description].join(' / '), 260),
    candidateFacts: evidence,
    question: prompt,
  })
}

function encode(data: object) {
  return JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')
}

export function cloudPrompt({ agent }: Context, question: string) {
  const style = answerStyle(question)
  return {
    question: question.trim().slice(0, 800),
    candidateFacts: style === 'code' || style === 'table' ? [] : agent.retrieve(question)
      .filter(line => !/@|https?:|www\.|(?:\d[ ().+-]*){9}/i.test(line))
      .slice(0, 3).map(line => field(line, 200)),
  }
}

type Result = { input: string; text: string; phase: 'writing' | 'ready' | 'fallback'; cloud?: boolean }
let sequence = 0

export function useLocalAnswer(meeting: Context, question: string, enabled: boolean, slots?: number[]) {
  const input = useMemo(() => enabled ? buildInput(meeting, question) : '', [enabled, meeting, question])
  const completed = useRef<{ meeting: Context; slots?: number[]; result: Result } | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  if (result && result.input !== input) setResult(null)

  useEffect(() => {
    if (!input) return
    const style = answerStyle(question)
    const id = ++sequence
    let active = true
    let cloud = !!slots?.length
    function channel(remote: boolean) {
      const stream = new Channel<string>()
      stream.onmessage = text => {
        if (active && remote === cloud) setResult({ input, text: formatted(text, style), phase: 'writing', cloud })
      }
      return stream
    }
    function finish(text: string) {
      const answer = formatted(text, style)
      const result: Result = { input, text: answer, phase: answer ? 'ready' : 'fallback', cloud }
      if (answer && (cloud || !slots?.length)) completed.current = { meeting, slots, result }
      setResult(result)
      active = false
    }
    async function run() {
      const cached = completed.current
      if (cached?.meeting === meeting && cached.slots === slots && cached.result.input === input) {
        active = false
        setResult(cached.result)
        return
      }
      if (slots?.length) {
        try {
          const text = await invoke<string>('cloud_answer', {
            id, prompt: cloudPrompt(meeting, question), slots, consent: true, style, stream: channel(true),
          })
          if (!active) return
          if (text.trim()) return finish(text)
        } catch {
          // Provider errors stay out of the UI and logs.
        }
        if (!active) return
        cloud = false
        setResult({ input, text: '', phase: 'writing' })
      }
      const text = await invoke<string>('generate_answer', { id, input, style, stream: channel(false) })
      if (!active) return
      finish(text)
    }
    const timer = window.setTimeout(() => void run().catch(() => {
      if (active) setResult({ input, text: '', phase: 'fallback' })
      active = false
    }), 0)
    return () => {
      window.clearTimeout(timer)
      if (active) void invoke('cancel_answer', { id }).catch(() => {})
      active = false
    }
  }, [input, meeting, question, slots])

  if (!enabled) return null
  return result?.input === input ? result : { text: '', phase: 'writing', cloud: !!slots?.length }
}
