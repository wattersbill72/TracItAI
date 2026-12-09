import type { ReactNode } from 'react'

export interface LegalSection {
  id: string
  heading: string
  body: ReactNode
}

/** Shared layout for public legal documents: title, date, contents list, readable line length. */
export default function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: LegalSection[] }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold text-brand-slate-900 dark:text-white">{title}</h1>
      <p className="mt-2 text-sm text-brand-slate-500">Last updated {updated}</p>
      <nav aria-label="Contents" className="mt-6 rounded-lg border border-brand-slate-100 p-4 text-sm dark:border-brand-slate-700">
        <ol className="list-decimal space-y-1 pl-5">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-brand-green-700 hover:underline dark:text-brand-green-500">
                {s.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-8 space-y-8">
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-20">
            <h2 className="text-xl font-semibold text-brand-slate-900 dark:text-white">{s.heading}</h2>
            <div className="mt-2 space-y-3 leading-relaxed text-brand-slate-700 dark:text-brand-slate-300">{s.body}</div>
          </section>
        ))}
      </div>
    </article>
  )
}
