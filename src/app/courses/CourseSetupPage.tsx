import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, Input } from '@/components/ui'
import { ApiError, api } from '@/lib/api'
import { manualCourseSchema } from '@/lib/schemas'
import HoleGrid from './HoleGrid'
import { blankHoles, toInt, type HoleRow } from './holeRows'

interface SearchResult {
  giId: string
  name: string
  city: string
  state: string
  cachedLocally: boolean
}
interface CatalogResult {
  courseId: string
  name: string
  city: string | null
  state: string | null
  totalHoles: number
  teeCount: number
  holders: number
  inLibrary: boolean
}
interface SearchResponse {
  catalog: CatalogResult[]
  courses: SearchResult[]
  giUnavailable: boolean
}
interface GITee {
  name: string
  color: string
  totalYards: number
  courseRating: number
  slopeRating: number
  holes: { number: number; par: number; yards: number; handicapIndex: number }[]
}
interface Scorecard {
  course: { giId: string; name: string; city: string; state: string; country: string; tees: GITee[] }
  source: 'cache' | 'api'
}
interface ManualTee {
  name: string
  color: string
  rating: string
  slope: string
  holes: HoleRow[]
}

const nonZero = (n: number) => (n > 0 ? String(n) : '')
const rowsOf = (t: GITee): HoleRow[] =>
  t.holes.map((h) => ({ number: h.number, par: String(h.par), yards: nonZero(h.yards), hcp: nonZero(h.handicapIndex) }))

function useDuplicateHandling() {
  const [duplicate, setDuplicate] = useState<{ message: string; existingId: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  function handle(e: unknown): boolean {
    if (e instanceof ApiError && e.code === 'DUPLICATE_COURSE') {
      const existingId = typeof e.details.existingId === 'string' ? e.details.existingId : ''
      setDuplicate({ message: e.message, existingId })
      return true
    }
    setDuplicate(null)
    setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.')
    return false
  }
  return { duplicate, error, setError, setDuplicate, handle }
}

function DuplicateAlert({ d, onSaveAnyway, saving }: { d: { message: string; existingId: string }; onSaveAnyway: () => void; saving: boolean }) {
  return (
    <Alert variant="warning" title="Possible duplicate">
      <p>{d.message}.</p>
      <div className="mt-2 flex gap-3">
        {d.existingId && (
          <Link to={`/courses/${d.existingId}`} className="font-medium underline">
            Open existing course
          </Link>
        )}
        <Button size="sm" variant="secondary" onClick={onSaveAnyway} loading={saving}>
          Save anyway
        </Button>
      </div>
    </Alert>
  )
}

// ── Review a pulled scorecard ────────────────────────────────────────────────

function ReviewStep({ sc, onBack }: { sc: Scorecard; onBack: () => void }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [name, setName] = useState(sc.course.name)
  const [city, setCity] = useState(sc.course.city)
  const [state, setState] = useState(sc.course.state)
  const [selected, setSelected] = useState(() => new Set(sc.course.tees.map((t) => t.name)))
  const [viewTee, setViewTee] = useState(sc.course.tees[0].name)
  const [rowsByTee, setRowsByTee] = useState(() => Object.fromEntries(sc.course.tees.map((t) => [t.name, rowsOf(t)])))
  const [saving, setSaving] = useState(false)
  const dup = useDuplicateHandling()

  async function save(allowDuplicate: boolean) {
    dup.setError(null)
    setSaving(true)
    const holes = sc.course.tees.flatMap((t) =>
      rowsByTee[t.name].flatMap((r, i) => {
        const o = rowsOf(t)[i]
        if (r.par === o.par && r.yards === o.yards && r.hcp === o.hcp) return []
        return [{ tee: t.name, number: r.number, par: Number(r.par), yards: toInt(r.yards), handicapIndex: toInt(r.hcp) }]
      }),
    )
    try {
      const r = await api.post<{ course: { id: string } }>('/api/courses', {
        giId: sc.course.giId,
        selectedTees: [...selected],
        allowDuplicate,
        edits: { name, city, state, holes },
      })
      await qc.invalidateQueries({ queryKey: ['courses'] })
      navigate(`/courses/${r.course.id}`)
    } catch (e) {
      dup.handle(e)
    } finally {
      setSaving(false)
    }
  }

  const toggle = (n: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })

  return (
    <Card padding="lg" className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Review course</h2>
        <Badge>{sc.source === 'cache' ? 'From cache' : 'Freshly pulled'}</Badge>
      </div>
      {dup.error && <Alert variant="error">{dup.error}</Alert>}
      {dup.duplicate && <DuplicateAlert d={dup.duplicate} saving={saving} onSaveAnyway={() => void save(true)} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Course name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <Input label="State" value={state} onChange={(e) => setState(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Tees to save</legend>
        <div className="flex flex-wrap gap-4">
          {sc.course.tees.map((t) => (
            <label key={t.name} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.has(t.name)} onChange={() => toggle(t.name)} />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Preview and edit tee</legend>
        <div className="flex flex-wrap gap-4">
          {sc.course.tees.map((t) => (
            <label key={t.name} className="flex items-center gap-2 text-sm">
              <input type="radio" name="view-tee" checked={viewTee === t.name} onChange={() => setViewTee(t.name)} />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>
      <HoleGrid label={viewTee} rows={rowsByTee[viewTee]} onChange={(rows) => setRowsByTee((m) => ({ ...m, [viewTee]: rows }))} />
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={() => void save(false)} loading={saving} disabled={selected.size === 0 || !name.trim()}>
          Save course →
        </Button>
      </div>
    </Card>
  )
}

// ── Manual entry ─────────────────────────────────────────────────────────────

const newTee = (count: number): ManualTee => ({ name: '', color: '', rating: '', slope: '', holes: blankHoles(count) })

function ManualStep({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [country, setCountry] = useState('USA')
  const [holeCount, setHoleCount] = useState(18)
  const [tees, setTees] = useState<ManualTee[]>([newTee(18)])
  const [saving, setSaving] = useState(false)
  const dup = useDuplicateHandling()

  function changeHoleCount(n: number) {
    setHoleCount(n)
    setTees((ts) => ts.map((t) => ({ ...t, holes: n < t.holes.length ? t.holes.slice(0, n) : [...t.holes, ...blankHoles(n).slice(t.holes.length)] })))
  }
  const patchTee = (i: number, patch: Partial<ManualTee>) => setTees((ts) => ts.map((t, j) => (j === i ? { ...t, ...patch } : t)))

  async function save(allowDuplicate: boolean) {
    dup.setError(null)
    const body = {
      name,
      city,
      state,
      country,
      allowDuplicate,
      tees: tees.map((t) => ({
        name: t.name,
        color: t.color || null,
        courseRating: toInt(t.rating) === null ? null : Number(t.rating),
        slopeRating: toInt(t.slope),
        holes: t.holes.map((h) => ({ number: h.number, par: Number(h.par), yards: toInt(h.yards), handicapIndex: toInt(h.hcp) })),
      })),
    }
    const check = manualCourseSchema.safeParse(body)
    if (!check.success) {
      dup.setError(check.error.issues[0]?.message ?? 'Check the course details: name, city, state, unique tee names, par 3–6 on every hole.')
      return
    }
    setSaving(true)
    try {
      const r = await api.post<{ course: { id: string } }>('/api/courses/manual', body)
      await qc.invalidateQueries({ queryKey: ['courses'] })
      navigate(`/courses/${r.course.id}`)
    } catch (e) {
      dup.handle(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card padding="lg" className="space-y-5">
      <h2 className="text-lg font-semibold">Enter a course manually</h2>
      {dup.error && <Alert variant="error">{dup.error}</Alert>}
      {dup.duplicate && <DuplicateAlert d={dup.duplicate} saving={saving} onSaveAnyway={() => void save(true)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Course name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <Input label="State" value={state} onChange={(e) => setState(e.target.value)} />
        <Input label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        Holes
        <select className="h-9 rounded-lg border border-brand-slate-100 bg-white px-2 dark:border-brand-slate-500 dark:bg-brand-slate-700" value={holeCount} onChange={(e) => changeHoleCount(Number(e.target.value))}>
          <option value={18}>18</option>
          <option value={9}>9</option>
        </select>
      </label>
      {tees.map((t, i) => (
        <div key={i} className="space-y-3 rounded-lg border border-brand-slate-100 p-4 dark:border-brand-slate-700">
          <div className="grid gap-3 sm:grid-cols-4">
            <Input label="Tee name" value={t.name} onChange={(e) => patchTee(i, { name: e.target.value })} />
            <Input label="Color" value={t.color} onChange={(e) => patchTee(i, { color: e.target.value })} />
            <Input label="Rating" type="number" step="0.1" value={t.rating} onChange={(e) => patchTee(i, { rating: e.target.value })} />
            <Input label="Slope" type="number" value={t.slope} onChange={(e) => patchTee(i, { slope: e.target.value })} />
          </div>
          <HoleGrid label={t.name || `Tee ${i + 1}`} rows={t.holes} onChange={(holes) => patchTee(i, { holes })} />
          {tees.length > 1 && (
            <Button size="sm" variant="ghost" onClick={() => setTees((ts) => ts.filter((_, j) => j !== i))}>
              Remove tee
            </Button>
          )}
        </div>
      ))}
      <Button variant="secondary" onClick={() => setTees((ts) => [...ts, { ...newTee(holeCount), holes: ts[0].holes.map((h) => ({ ...h })) }])} disabled={tees.length >= 8}>
        + Add another tee box
      </Button>
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={() => void save(false)} loading={saving}>
          Save course →
        </Button>
      </div>
    </Card>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function CourseSetupPage() {
  const [step, setStep] = useState<'search' | 'review' | 'manual'>('search')
  const [input, setInput] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [q, setQ] = useState('')
  const [scorecard, setScorecard] = useState<Scorecard | null>(null)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [pullError, setPullError] = useState<string | null>(null)
  const navigate = useNavigate()
  const qc = useQueryClient()

  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 400)
    return () => clearTimeout(t)
  }, [input])

  const params = useMemo(() => new URLSearchParams({ q, ...(stateFilter.trim() && { state: stateFilter.trim() }) }), [q, stateFilter])
  const search = useQuery({
    queryKey: ['course-search', params.toString()],
    queryFn: () => api.get<SearchResponse>(`/api/courses/search?${params}`),
    enabled: q.length >= 3,
    staleTime: 5 * 60_000,
    retry: false,
  })

  async function pull(giId: string) {
    setPullError(null)
    setLoadingId(giId)
    try {
      setScorecard(await api.get<Scorecard>(`/api/courses/gi/${encodeURIComponent(giId)}/scorecard`))
      setStep('review')
    } catch (e) {
      setPullError(e instanceof ApiError ? e.message : 'Could not load that course.')
    } finally {
      setLoadingId(null)
    }
  }

  async function copyCourse(courseId: string, allowDuplicate = false) {
    setPullError(null)
    setLoadingId(courseId)
    try {
      const r = await api.post<{ course: { id: string } }>('/api/courses/catalog/copy', { courseId, allowDuplicate })
      await qc.invalidateQueries({ queryKey: ['courses'] })
      navigate(`/courses/${r.course.id}`)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'DUPLICATE_COURSE' && typeof e.details.existingId === 'string') navigate(`/courses/${e.details.existingId}`)
      else setPullError(e instanceof ApiError ? e.message : 'Could not add that course.')
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Add course</h1>
      {step === 'review' && scorecard && <ReviewStep sc={scorecard} onBack={() => setStep('search')} />}
      {step === 'manual' && <ManualStep onBack={() => setStep('search')} />}
      {step === 'search' && (
        <Card padding="lg" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <Input label="Search courses" placeholder="Meadow Springs" value={input} onChange={(e) => setInput(e.target.value)} />
            <Input label="State" placeholder="WA" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} />
          </div>
          {pullError && <Alert variant="error">{pullError}</Alert>}
          {search.isError && (
            <Alert variant="warning">
              {search.error instanceof ApiError ? search.error.message : 'Search failed.'} You can still enter the course manually.
            </Alert>
          )}
          {search.isFetching && <p className="text-sm text-brand-slate-500">Searching…</p>}
          {search.data && search.data.catalog.length === 0 && search.data.courses.length === 0 && (
            <p className="text-sm text-brand-slate-500">No courses found. Enter it manually; other golfers can then reuse it.</p>
          )}
          {search.data?.giUnavailable && <Alert variant="warning">Golf Intelligence is unavailable right now.</Alert>}
          {search.data && search.data.catalog.length > 0 && (
            <ul className="divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
              {search.data.catalog.map((c) => (
                <li key={c.courseId} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-sm text-brand-slate-500">
                      {[c.city, c.state].filter(Boolean).join(', ')} · {c.totalHoles} holes · {c.teeCount} {c.teeCount === 1 ? 'tee' : 'tees'}
                      {c.holders > 1 && ` · used by ${c.holders} golfers`}
                    </p>
                  </div>
                  {c.inLibrary ? (
                    <Badge variant="green">In your library</Badge>
                  ) : (
                    <Button size="sm" loading={loadingId === c.courseId} disabled={!!loadingId} onClick={() => void copyCourse(c.courseId)}>
                      Use this course
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <ul className="divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
            {search.data?.courses?.map((c) => (
              <li key={c.giId} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-sm text-brand-slate-500">
                    {c.city}, {c.state} {c.cachedLocally && <Badge variant="green">Saved locally</Badge>}
                  </p>
                </div>
                <Button size="sm" loading={loadingId === c.giId} disabled={!!loadingId} onClick={() => void pull(c.giId)}>
                  Use this course
                </Button>
              </li>
            ))}
          </ul>
          <button type="button" className="text-sm font-medium text-brand-green-600 hover:underline" onClick={() => setStep('manual')}>
            Course not found? Enter manually
          </button>
        </Card>
      )}
    </div>
  )
}
