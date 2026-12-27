import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { Meeting } from './meetings'

export function Context({ meeting }: { meeting: Meeting }) {
  const [descOpen, setDescOpen] = useState(false)
  const { agent, brief } = meeting
  const mentioned = agent.skills.filter(skill => skill.mentioned)
  const missing = agent.skills.filter(skill => !skill.mentioned)

  return (
    <div className="space-y-3 break-words text-[12px] leading-[1.5]">
      <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border-subtle)] pb-2.5">
        <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Experience</span>
        <span className="text-right text-[12px] text-foreground">{brief.experience}</span>
      </div>

      <div className="border-b border-[var(--border-subtle)] pb-2.5">
        <button
          type="button"
          aria-expanded={descOpen}
          onClick={() => setDescOpen(prev => !prev)}
          className="flex w-full items-center justify-between gap-2 text-left text-[11.5px] font-medium text-foreground transition-colors hover:text-foreground/85"
        >
          <span>Job description</span>
          <ChevronDown
            size={12}
            className={`shrink-0 text-muted-foreground transition-transform duration-180 ease-[var(--ease-out)] motion-reduce:transition-none ${descOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {descOpen && (
          <p className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-[11.5px] leading-[1.55] text-muted-foreground">
            {brief.description}
          </p>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-medium text-muted-foreground">Skills in resume</h3>
          {agent.skills.length > 0 && (
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {mentioned.length}/{agent.skills.length} matched
            </span>
          )}
        </div>
        {mentioned.length > 0 ? (
          <ul className="flex flex-wrap gap-x-3.5 gap-y-1.5">
            {mentioned.map(skill => (
              <li
                key={skill.name}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-foreground"
              >
                <span aria-hidden="true" className="size-[6px] shrink-0 rounded-[2px] bg-[var(--ready)]" />
                {skill.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11.5px] text-muted-foreground">
            None of the required skills appear by name in your resume.
          </p>
        )}
        {missing.length > 0 && (
          <p className="mt-2 text-[11.5px] leading-[1.5] text-muted-foreground">
            <span className="font-medium text-foreground/85">Not listed by name</span> · {missing.map(skill => skill.name).join(', ')}
          </p>
        )}
      </div>
    </div>
  )
}
