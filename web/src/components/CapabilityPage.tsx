import { ArrowLeft, ArrowRight } from 'lucide-react'
import { capabilities } from '../data/capabilities'

export function CapabilityPage({
  slug,
  onBack,
  onSelectCapability,
  onOpenDoc,
  onOpenDownload,
}: {
  slug: string
  onBack: () => void
  onSelectCapability: (slug: string) => void
  onOpenDoc: (slug: string) => void
  onOpenDownload: () => void
}) {
  const active = capabilities.find(item => item.slug === slug) ?? capabilities[0]
  const others = capabilities.filter(item => item.slug !== active.slug)

  return (
    <div className="panel-enter">
      <article className="mx-auto max-w-[1180px] px-5 pt-12 pb-20 sm:px-8 sm:pt-16">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft size={14} />
          <span>All capabilities</span>
        </button>

        <header className="mt-8 max-w-[760px]">
          <p className="text-[13px] tabular-nums text-muted">
            Capability {active.num} · {active.metaTop}
          </p>
          <h1 className="mt-3 text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-balance text-foreground sm:text-[50px]">
            {active.title}
          </h1>
          <p className="mt-4 max-w-[620px] text-[16.5px] leading-[1.6] text-muted">
            {active.description}
          </p>
        </header>

        <div className="mt-14 grid gap-12 border-t border-[var(--border-subtle)] pt-12 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-16">
          {/* Sticky specs rail */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <dl className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-[13px]">
              {active.specs.map(spec => (
                <div key={spec.label} className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">{spec.label}</dt>
                  <dd className="text-right font-medium text-foreground">{spec.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 rounded-[12px] border border-[var(--border-card)] bg-elevated p-5">
              <p className="text-[13.5px] font-medium text-foreground">Try it in Sidenote</p>
              <p className="mt-1.5 text-[12.5px] leading-[1.55] text-muted">
                Download Sidenote for Windows, macOS, or Linux.
              </p>
              <button
                type="button"
                onClick={onOpenDownload}
                className="mt-4 inline-flex items-center gap-1.5 border-b border-[var(--border-strong)] pb-0.5 text-[13px] font-medium text-foreground transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
              >
                <span>Download Sidenote</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </aside>

          {/* Editorial body */}
          <div className="max-w-[700px] space-y-10">
            <p className="text-[16px] leading-[1.75] text-foreground/90">
              {active.lead}
            </p>

            {active.sections.map(section => (
              <section key={section.heading} className="space-y-4">
                <h2 className="text-[24px] font-medium leading-[1.22] tracking-[-0.024em] text-foreground sm:text-[28px]">
                  {section.heading}
                </h2>
                {section.paragraphs.map(paragraph => (
                  <p key={paragraph} className="text-[15px] leading-[1.75] text-muted">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="space-y-2.5 pt-1">
                    {section.bullets.map(bullet => (
                      <li key={bullet} className="flex items-start gap-3 text-[15px] leading-[1.65] text-muted">
                        <span aria-hidden="true" className="mt-[10px] size-[5px] shrink-0 rounded-[1.5px] bg-[var(--accent)]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.keys && (
                  <div className="section-tray mt-2">
                    <div className="section-head">
                      <span>Shortcut</span>
                      <span>Action</span>
                    </div>
                    <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
                      {section.keys.map(item => (
                        <div key={item.combo} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                          <kbd className="keycap rounded-[5px] px-2 py-0.5 font-mono text-[11.5px]">
                            {item.combo}
                          </kbd>
                          <span className="text-[13.5px] text-foreground/90">{item.action}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}

            {active.relatedDocSlug && (
              <div className="border-t border-[var(--border-subtle)] pt-6">
                <p className="text-[12px] text-muted">Related guide</p>
                <button
                  type="button"
                  onClick={() => onOpenDoc(active.relatedDocSlug!.slug)}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-[14.5px] font-medium text-foreground transition-colors hover:text-[var(--accent-text)]"
                >
                  <span>{active.relatedDocSlug.label}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Explore other capabilities (matching ruled list layout) */}
      <section className="border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8">
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.028em] text-foreground sm:text-[34px]">
                More capabilities
              </h2>
              <p className="mt-2 text-[15px] text-muted">
                Explore the rest of Sidenote’s desktop workflow.
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex shrink-0 items-center gap-1.5 self-start border-b border-[var(--border-strong)] pb-1 text-[13.5px] font-medium text-foreground transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] sm:self-auto"
            >
              <span>All capabilities</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="border-t border-[var(--border-subtle)]">
            {others.map(item => (
              <button
                key={item.slug}
                type="button"
                onClick={() => onSelectCapability(item.slug)}
                className="group relative grid w-full items-center gap-3 border-b border-[var(--border-subtle)] py-5 text-left transition-colors md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_168px_40px] md:gap-8"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -top-px h-px origin-left scale-x-0 bg-[var(--accent)] transition-transform duration-200 ease-[var(--ease-out)] group-hover:scale-x-100 motion-reduce:transition-none"
                />
                <span className="text-[19px] font-medium tracking-[-0.02em] text-foreground transition-colors group-hover:text-[var(--accent-text)]">
                  {item.title}
                </span>
                <span className="text-[13.5px] leading-[1.55] text-muted">
                  {item.description}
                </span>
                <span className="text-[12.5px] leading-[1.45] tabular-nums">
                  <span className="block text-muted">{item.metaTop}</span>
                  <span className="block font-medium text-foreground">{item.metaBottom}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="hidden size-9 place-items-center rounded-full border border-[var(--border-strong)] text-muted transition-colors duration-150 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-white md:grid"
                >
                  <ArrowRight size={14} />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
