import { Channel, invoke } from '@tauri-apps/api/core'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnswerCache, answerKey } from './answerCache'
import { ConversationMemory, encodePrompt } from './conversationMemory'
import { answerStyle, formatted } from './format'
import { resumeEvidence } from './answer'
import { directAnswer } from './directAnswer'
import type { Meeting } from './meetings'

type Context = Pick<Meeting, 'brief' | 'agent' | 'cloudModel'>

function field(text: string, max: number) {
  return text.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function safeLines(text: string) {
  return text.split(/[\r\n]+|(?<=[.!?])\s+/).map(line => line.trim())
    .filter(line => line && !/@|https?:|www\.|(?:\d[ ().+-]*){9}/i.test(line))
}

export function cloudPrompt(context: Context, question: string) {
  const style = answerStyle(question)
  // The local runtime rejects newlines in its input. Flatten any line breaks a
  // pasted question brings, still keeping < and > (encode() escapes those).
  const prompt = question.replace(/\s+/g, ' ').trim().slice(0, 800)
  if (style === 'code' || style === 'table') return { question: prompt, candidateFacts: [] }
  const { brief } = context
  const terms = new Set(prompt.toLowerCase().match(/[\p{L}\p{N}+#]+/gu)?.filter(t => t.length > 2) ?? [])
  const description = safeLines(brief.description).map(line => ({
    line, score: (line.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? []).filter(t => terms.has(t)).length,
  })).sort((a, b) => b.score - a.score)[0]?.line ?? ''
  return {
    question: prompt,
    role: field(safeLines(brief.role).join(' '), 80),
    jobRequirements: [field(safeLines(brief.skills).join(' '), 90), field(safeLines(brief.experience).join(' '), 50),
      field(description, 160)].filter(Boolean).join(' / '),
    candidateFacts: resumeEvidence(context, prompt).flatMap(safeLines).slice(0, 3).map(line => field(line, 200)),
  }
}

export function buildInput(context: Context, question: string) {
  const data = cloudPrompt(context, question)
  if (!('role' in data)) return encodePrompt({ question: data.question })
  if (context.brief.memory && /\b(?:you|your|yourself)\b/i.test(question)) {
    const notes = context.agent.recall(data.question).flatMap(safeLines)
      .filter(line => line.length <= 200).slice(0, 2).map(line => field(line, 200))
    data.candidateFacts = [...new Set([...notes, ...data.candidateFacts])].slice(0, 3)
  }
  return encodePrompt(data)
}

type Request = { input: string; meeting: Context; slots?: number[]; sourceKey: string; question: string }
type Result = { request: Request; text: string; phase: 'writing' | 'ready' | 'fallback'; cloud: boolean }
let sequence = 0

export function useLocalAnswer(meeting: Context, question: string, enabled: boolean, slots: number[] | undefined, sourceKey: string, detected: boolean, context = meeting) {
  const request = useMemo(() => ({
    input: enabled && question.trim() ? buildInput(context, question) : '', meeting, slots, sourceKey, question,
  }), [enabled, context, meeting, question, slots, sourceKey])
  const { input } = request
  const instant = useMemo(() => input && !slots?.length ? directAnswer(input, answerStyle(question)) : undefined, [input, question, slots])
  const [cache] = useState(() => new AnswerCache())
  const [memory] = useState(() => new ConversationMemory())
  const lastCloud = useRef<{ input: string; text: string } | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  if (result && result.request !== request) setResult(null)

  // A gap between utterances cancels the current answer but keeps the session.
  // Changing the capture, provider or meeting discards all previous answers.
  useLayoutEffect(() => () => {
    cache.clear()
    memory.clear()
    lastCloud.current = null
  }, [cache, memory, enabled, meeting, slots, sourceKey])

  useLayoutEffect(() => {
    if (!input) return
    const style = answerStyle(question)
    const turn = memory.prepare(input, style)
    if (instant) {
      if (detected) turn.remember(instant)
      return
    }
    const key = turn.contextual ? undefined : answerKey(input, style)
    const id = ++sequence
    let active = true
    let cloud = !!slots?.length
    function channel(remote: boolean) {
      const stream = new Channel<string>()
      stream.onmessage = text => {
        if (active && remote === cloud) setResult({ request, text: formatted(text, style), phase: 'writing', cloud })
      }
      return stream
    }
    function finish(text: string, generated = false) {
      const answer = formatted(text, style)
      if (cloud) {
        memory.clear()
        if (answer) lastCloud.current = { input, text: answer }
      } else if (detected) turn.remember(answer)
      if (generated && !cloud) cache.store(key, answer, style)
      setResult({ request, text: answer, phase: answer ? 'ready' : 'fallback', cloud })
      active = false
    }
    async function run() {
      if (slots?.length) {
        try {
          const text = await invoke<string>('cloud_answer', {
            id, prompt: { ...cloudPrompt(context, question), model: meeting.cloudModel ?? '20b' }, slots, consent: true, style, stream: channel(true),
          })
          if (!active) return
          if (text.trim()) return finish(text)
        } catch {
          // Provider errors stay out of the UI and logs.
        }
        if (!active) return
        cloud = false
        const local = directAnswer(input, style)
        if (local) return finish(local)
        const fallback = turn.replay ?? cache.get(key)
        if (fallback) return finish(fallback)
        setResult({ request, text: '', phase: 'writing', cloud })
      }
      const text = await invoke<string>('generate_answer', { id, input: turn.prompt, style, stream: channel(false) })
      if (!active) return
      finish(text, true)
    }
    // Resolve before paint, without scheduling a timer or crossing IPC.
    if (cloud && lastCloud.current?.input === input) return finish(lastCloud.current.text)
    // Reuse a valid local fallback before retrying the provider. The session
    // cache expires and is cleared on meeting, capture or provider changes.
    const hit = cloud ? cache.get(key) : turn.replay ?? cache.get(key)
    if (hit) {
      cloud = false
      return finish(hit)
    }
    const timer = window.setTimeout(() => void run().catch(() => {
      if (active) setResult({ request, text: '', phase: 'fallback', cloud })
      active = false
    }), 0)
    return () => {
      window.clearTimeout(timer)
      if (active) void invoke('cancel_answer', { id }).catch(() => {})
      active = false
    }
  }, [cache, memory, request, input, instant, meeting, context, question, slots, detected])

  if (!enabled) return null
  if (instant) return { input, text: instant, phase: 'ready' as const, cloud: false }
  return result?.request === request ? result : { text: '', phase: 'writing', cloud: !!slots?.length }
}
