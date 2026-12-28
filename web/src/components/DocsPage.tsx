import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Search } from 'lucide-react'
import { useState } from 'react'
import { docArticles, docCategories, type DocArticle } from '../data/docs'

function DocCard({ article, onOpen }: { article: DocArticle; onOpen: (slug: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(article.slug)}
      className="group flex h-full flex-col text-left"
    >
      <div className="w-full overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-elevated">
        <img
          src={article.image}
          alt=""
          width={1024}
          height={640}
          loading="lazy"
          className="block aspect-[16/10] w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </div>
      <p className="mt-4 text-[12.5px] text-muted">
        {article.category} · {article.readTime}
      </p>
      <h3 className="mt-2 text-[20px] font-medium leading-[1.3] tracking-[-0.02em] text-foreground transition-colors group-hover:text-[var(--accent-text)]">
        {article.title}
      </h3>
      <p className="mt-2.5 text-[14px] leading-[1.6] text-muted">
        {article.summary}
      </p>
    </button>
  )
}

export function DocsPage({
  slug,
  onSelectDoc,
  onOpenDownload,
}: {
  slug: string | null
  onSelectDoc: (slug: string | null) => void
  onOpenDownload: () => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<(typeof docCategories)[number]>('All')

  const active = slug ? docArticles.find(article => article.slug === slug) ?? null : null

  if (active) {
    const related = docArticles.filter(article => article.slug !== active.slug)
    return (
      <div className="panel-enter">
        <article className="mx-auto max-w-[1180px] px-5 pt-12 pb-20 sm:px-8 sm:pt-16">
          <button
            type="button"
            onClick={() => onSelectDoc(null)}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft size={14} />
            <span>All docs</span>
          </button>

          <header className="mt-8 max-w-[780px]">
            <p className="text-[13px] text-muted">
              {active.category} · {active.readTime}
            </p>
            <h1 className="mt-3 text-[34px] font-medium leading-[1.1] tracking-[-0.03em] text-balance text-foreground sm:text-[48px]">
              {active.title}
            </h1>
            <p className="mt-4 max-w-[620px] text-[16px] leading-[1.65] text-muted">
              {active.summary}
            </p>
          </header>

          <div className="mt-10 overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-elevated">
            <img
              src={active.image}
              alt=""
              width={1024}
              height={640}
              className="block max-h-[440px] w-full object-cover"
            />
          </div>

          <div className="mt-14 grid gap-12 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-16">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <dl className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-[13px]">
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Section</dt>
                  <dd className="font-medium text-foreground">{active.category}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Reading time</dt>
                  <dd className="font-medium tabular-nums text-foreground">{active.readTime.replace(' read', '')}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Applies to</dt>
                  <dd className="text-right font-medium text-foreground">{active.appliesTo}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Reference</dt>
                  <dd className="font-medium tabular-nums text-foreground">{active.updatedLabel}</dd>
                </div>
              </dl>

              <div className="mt-6 rounded-[12px] border border-[var(--border-card)] bg-elevated p-5">
                <p className="text-[13.5px] font-medium text-foreground">Ready to try Sidenote?</p>
                <p className="mt-1.5 text-[12.5px] leading-[1.55] text-muted">
                  Download the latest installer for Windows, macOS, or Linux.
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
                </section>
              ))}

              <div className="border-t border-[var(--border-subtle)] pt-6">
                <a
                  href={active.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-foreground transition-colors hover:text-[var(--accent-text)]"
                >
                  <span>{active.sourceLabel}</span>
                  <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </article>

        {/* Keep reading */}
        <section className="border-t border-[var(--border-subtle)]">
          <div className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8">
            <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.028em] text-foreground sm:text-[34px]">
                  Keep reading
                </h2>
                <p className="mt-2 text-[15px] text-muted">
                  More guides on how Sidenote runs locally.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectDoc(null)}
                className="inline-flex shrink-0 items-center gap-1.5 self-start border-b border-[var(--border-strong)] pb-1 text-[13.5px] font-medium text-foreground transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] sm:self-auto"
              >
                <span>All docs</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {related.map(item => (
                <DocCard key={item.slug} article={item} onOpen={s => onSelectDoc(s)} />
              ))}
            </div>
          </div>
        </section>
      </div>
    )
  }

  const normalized = query.trim().toLowerCase()
  const filtered = docArticles.filter(article => {
    const matchesCategory = category === 'All' || article.category === category
    const matchesQuery =
      !normalized ||
      article.title.toLowerCase().includes(normalized) ||
      article.summary.toLowerCase().includes(normalized) ||
      article.category.toLowerCase().includes(normalized)
    return matchesCategory && matchesQuery
  })

  return (
    <div className="panel-enter mx-auto max-w-[1180px] px-5 py-16 sm:px-8 sm:py-22">
      <header className="max-w-[660px]">
        <h1 className="text-[36px] font-medium leading-[1.08] tracking-[-0.032em] text-foreground sm:text-[50px]">
          Guides &amp; docs
        </h1>
        <p className="mt-4 text-[16px] leading-[1.6] text-muted">
          Short, practical articles on local model setup, AI routing, and screen-share checks.
        </p>
      </header>

      {/* Rounded filter bar matching reference screenshot 091312.png */}
      <div className="mt-10 flex max-w-[540px] flex-wrap items-center gap-2 rounded-full border border-[var(--border-card)] bg-elevated p-1.5 sm:flex-nowrap">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 py-1.5 text-[13px]">
          <Search size={14} className="shrink-0 text-muted" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search docs"
            aria-label="Search docs"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
        </label>

        <span aria-hidden="true" className="hidden h-5 w-px bg-[var(--border-subtle)] sm:block" />

        <div className="relative shrink-0">
          <select
            aria-label="Filter docs by category"
            value={category}
            onChange={event => setCategory(event.target.value as (typeof docCategories)[number])}
            className="h-8 appearance-none rounded-full bg-transparent pl-3 pr-8 text-[13px] font-medium text-foreground focus:outline-none"
          >
            {docCategories.map(item => (
              <option key={item} value={item} className="bg-elevated text-foreground">
                {item}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted"
          />
        </div>

        <button
          type="button"
          onClick={() => { setQuery(''); setCategory('All') }}
          className="surface-btn h-8 shrink-0 rounded-full px-3.5 text-[12.5px] font-medium"
        >
          Clear
        </button>
      </div>

      <div className="mt-12">
        {filtered.length > 0 ? (
          <div className="grid gap-8 md:grid-cols-3 md:gap-7">
            {filtered.map(article => (
              <DocCard key={article.slug} article={article} onOpen={s => onSelectDoc(s)} />
            ))}
          </div>
        ) : (
          <div className="rounded-[12px] border border-[var(--border-subtle)] bg-elevated px-6 py-12 text-center">
            <p className="text-[14.5px] font-medium text-foreground">No matching guides</p>
            <p className="mt-1.5 text-[13.5px] text-muted">Try another keyword or reset the category filter.</p>
          </div>
        )}
      </div>
    </div>
  )
}
