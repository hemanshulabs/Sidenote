import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as vectors from './vectors'
import { emptyBrief, prepareAgent } from './agent'
import { useMeetings } from './meetings'

const sample = {
  ...emptyBrief,
  role: 'Developer',
  description: 'Build distributed billing services',
  experience: '3 years',
  skills: 'C++, Java, C#, .NET, c++, SQL',
  resume: 'Maintained a JavaScript dashboard.\nBuilt billing services with C++ and .NET.\nTuned SQL indexes.',
}

beforeEach(() => useMeetings.setState({ meetings: [], tab: 'today' }))
afterEach(() => vi.restoreAllMocks())

it('ranks relevant evidence, handles punctuation and avoids substring matches', () => {
  const agent = prepareAgent(sample)
  expect(agent.skills.filter(skill => skill.mentioned).map(s => s.name)).toEqual(['C++', '.NET', 'SQL'])
  expect(agent.skills.filter(skill => !skill.mentioned).map(s => s.name)).toEqual(['Java', 'C#'])
  expect(agent.highlights[0]).toContain('billing services')
  expect(agent.retrieve('What indexes did you tune?')).toEqual(['Tuned SQL indexes.'])
  expect(agent.retrieve('Java')).toEqual([])
})

it('keeps indexes separate and replaces prior evidence on edit', async () => {
  vi.spyOn(vectors, 'buildVectors').mockImplementation(() => new Promise(() => {}))
  const state = useMeetings.getState()
  const first = await state.prepare(sample)
  const second = await state.prepare({ ...sample, resume: 'Coordinated design reviews.' })
  expect(second.agent.retrieve('billing')).toEqual([])
  const updated = await state.prepare({ ...sample, resume: 'Wrote service contracts.' }, first.id)
  expect(updated.agent.retrieve('billing')).toEqual([])
  expect(useMeetings.getState().meetings).toEqual([updated, second])
  await state.finish(updated.id)
  expect(useMeetings.getState().meetings.map(item => item.ended)).toEqual([true, false])
  await state.remove(first.id)
  expect(useMeetings.getState().meetings).toEqual([second])
})

it('never marks an unavailable encoder ready and can retry without duplicating the meeting', async () => {
  const build = vi.spyOn(vectors, 'buildVectors').mockRejectedValueOnce(Error('unavailable'))
  const state = useMeetings.getState()
  const saved = await state.prepare(sample)
  expect(saved.preparation).toBe('processing')
  await vi.waitFor(() => expect(useMeetings.getState().meetings[0].preparation).toBe('failed'))
  build.mockResolvedValue('synthetic')
  vi.spyOn(vectors, 'restoreVectors').mockReturnValue({ search: async () => ({ resume: [], job: [] }) })
  state.retry(useMeetings.getState().meetings[0])
  await vi.waitFor(() => expect(useMeetings.getState().meetings[0].preparation).toBe('ready'))
  expect(useMeetings.getState().meetings.map(m => m.id)).toEqual([saved.id])
})

it('drops late vectors after delete or replacement', async () => {
  let complete!: (value: string) => void
  const job = new Promise<string>(resolve => { complete = resolve })
  vi.spyOn(vectors, 'buildVectors').mockReturnValue(job)
  const restore = vi.spyOn(vectors, 'restoreVectors')
  const state = useMeetings.getState()
  const saved = await state.prepare(sample)
  await state.remove(saved.id)
  complete('late')
  await job
  expect(restore).not.toHaveBeenCalled()
  expect(useMeetings.getState().meetings).toEqual([])
})
