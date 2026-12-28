import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import type { Meeting } from './meetings'
import type { Evidence } from './vectors'
import { answerStyle } from './format'

type Context = Pick<Meeting, 'brief' | 'agent' | 'vectors' | 'cloudModel'>

export function selectEvidence(meeting: Context, evidence: Evidence): Context {
  const { agent, brief } = meeting
  const description = evidence.job.filter(text => brief.description.includes(text)).join(' ')
  return {
    ...meeting,
    brief: description ? { ...brief, description } : brief,
    agent: {
      ...agent,
      highlights: [...new Set([...agent.highlights, ...evidence.resume])].slice(0, 3),
      // Keep an exact skill match first. A job passage is never personal evidence.
      retrieve(query) {
        const exact = agent.retrieve(query)
        return [...new Set([...exact.slice(0, 1), ...evidence.resume, ...exact])].slice(0, 3)
      },
    },
  }
}

export function useMeetingContext(meeting: Context, question: string, sourceKey: string, listening: boolean) {
  const [recent] = useState(() => new Map<string, Context>())
  useLayoutEffect(() => () => recent.clear(), [meeting, sourceKey, listening, recent])
  const query = useMemo(() => {
    const style = answerStyle(question)
    if (!listening || !meeting.vectors || !question || style === 'code' || style === 'table') return null
    if (/^(why|how|why not|how so|repeat that|say that again|tell me more)[?.!]*$/i.test(question)) return null
    return { index: meeting.vectors, question, sourceKey }
  }, [meeting, question, sourceKey, listening])
  const [selected, setSelected] = useState<{ query: typeof query; context: Context } | null>(null)
  if (selected && selected.query !== query) setSelected(null)
  useEffect(() => {
    if (!query) return
    let active = true
    const cached = recent.get(query.question)
    const lookup = cached ? Promise.resolve(cached) :
      query.index.search(query.question, () => active).then(evidence => selectEvidence(meeting, evidence))
    void lookup.then(context => {
      if (!active) return
      recent.delete(query.question)
      recent.set(query.question, context)
      if (recent.size > 8) recent.delete(recent.keys().next().value!)
      setSelected({ query, context })
    }).catch(() => {
      if (active) setSelected({ query, context: meeting })
    })
    return () => { active = false }
  }, [meeting, query, recent])
  return query ? selected?.context : meeting
}
