import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Alert, Button, Card, Input, Spinner } from '@/components/ui'
import HoleOverridesEditor from '@/components/HoleOverridesEditor'
import { ApiError, api } from '@/lib/api'
import type { HoleOverride } from '@/lib/sessionApi'
import { cn } from '@/lib/utils'

interface CourseRow {
  id: string
  name: string
  city: string | null
  state: string | null
  teeCount: number
}
interface CourseDetail {
  id: string
  name: string
  tees: { id: string; name: string; holes: unknown[] }[]
}

const WEATHER = ['Clear', 'Partly cloudy', 'Overcast', 'Rainy']
const STEPS = ['Course', 'Details', 'Cameras', 'Conditions', 'Review']

function Radio({ name, label, checked, onChange }: { name: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      {label}
    </label>
  )
}

export default function NewRoundPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preselected = params.get('courseId')

  const [step, setStep] = useState(preselected ? 1 : 0)
  const [courseId, setCourseId] = useState<string | null>(preselected)
  const [search, setSearch] = useState('')
  const [teeId, setTeeId] = useState<string | null>(null)
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [weather, setWeather] = useState('')
  const [temp, setTemp] = useState('')
  const [wind, setWind] = useState('')
  const [filming, setFilming] = useState(true)
  const [synced, setSynced] = useState(false)
  const [overrides, setOverrides] = useState<HoleOverride[]>([])
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const courses = useQuery({ queryKey: ['courses'], queryFn: () => api.get<{ courses: CourseRow[] }>('/api/courses'), staleTime: 30_000 })
  const course = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => api.get<{ course: CourseDetail }>(`/api/courses/${courseId}`),
    enabled: !!courseId,
    retry: false,
  })
  const detail = course.data?.course
  const tee = detail?.tees.find((t) => t.id === teeId) ?? (detail?.tees.length === 1 ? detail.tees[0] : undefined)
  const q = search.trim().toLowerCase()
  const list = (courses.data?.courses ?? []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.city?.toLowerCase().includes(q))
  const shown = q ? list : list.slice(0, 5)

  const canNext = [!!courseId && !!detail, !!tee && !!date, true, true][step] ?? true

  async function create() {
    if (!detail || !tee) return
    setCreating(true)
    setError(null)
    try {
      const r = await api.post<{ session: { id: string } }>('/api/sessions', {
        type: 'round',
        courseId: detail.id,
        teeId: tee.id,
        sessionDate: date,
        weatherConditions: weather || undefined,
        temperatureF: temp.trim() === '' ? undefined : Number(temp),
        windDescription: wind.trim() || undefined,
        camerasConfigured: filming ? synced : undefined,
        holeOverrides: overrides.length ? overrides : undefined,
      })
      navigate(`/rounds/${r.session.id}`)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not create the round. Try again.')
      setCreating(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">New round</h1>
      <ol className="flex gap-2 text-xs font-medium" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === step ? 'step' : undefined}
            className={cn('flex-1 border-t-4 pt-1', i <= step ? 'border-brand-green-500 text-brand-green-700 dark:text-brand-green-100' : 'border-brand-slate-100 text-brand-slate-500 dark:border-brand-slate-700')}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      <Card padding="lg" className="space-y-4">
        {step === 0 && (
          <>
            <h2 className="text-lg font-semibold">Choose a course</h2>
            <Input label="Search your courses" value={search} onChange={(e) => setSearch(e.target.value)} />
            {courses.isLoading && <Spinner />}
            {courses.data && shown.length === 0 && <p className="text-sm text-brand-slate-500">No courses yet.</p>}
            <ul className="space-y-2">
              {shown.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCourseId(c.id)
                      setTeeId(null)
                    }}
                    aria-pressed={courseId === c.id}
                    className={cn(
                      'w-full rounded-lg border p-3 text-left focus-visible:outline-2 focus-visible:outline-brand-green-500',
                      courseId === c.id ? 'border-brand-green-500 bg-brand-green-50 dark:bg-brand-green-900' : 'border-brand-slate-100 dark:border-brand-slate-700',
                    )}
                  >
                    <p className="font-medium">{c.name}</p>
                    <p className="text-sm text-brand-slate-500">{[c.city, c.state].filter(Boolean).join(', ')}</p>
                  </button>
                </li>
              ))}
            </ul>
            <Link to="/courses/new" className="text-sm font-medium text-brand-green-600 hover:underline">
              + Add new course
            </Link>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="text-lg font-semibold">{detail?.name ?? 'Round details'}</h2>
            {course.isLoading && <Spinner />}
            {course.isError && <Alert variant="error">That course could not be loaded. Go back and pick another.</Alert>}
            {detail && (
              <>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Tee</legend>
                  <div className="flex flex-wrap gap-4">
                    {detail.tees.map((t) => (
                      <Radio key={t.id} name="tee" label={t.name} checked={tee?.id === t.id} onChange={() => setTeeId(t.id)} />
                    ))}
                  </div>
                </fieldset>
                <Input label="Date" type="date" value={date} max={format(new Date(), 'yyyy-MM-dd')} onChange={(e) => setDate(e.target.value)} />
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Weather</legend>
                  <div className="flex flex-wrap gap-4">
                    {WEATHER.map((w) => (
                      <Radio key={w} name="weather" label={w} checked={weather === w} onChange={() => setWeather(w)} />
                    ))}
                  </div>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Temp (°F)" type="number" value={temp} onChange={(e) => setTemp(e.target.value)} />
                  <Input label="Wind (optional)" value={wind} onChange={(e) => setWind(e.target.value)} />
                </div>
              </>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-lg font-semibold">Camera setup</h2>
            <fieldset className="flex gap-6">
              <legend className="mb-1 w-full text-sm font-medium">Filming today?</legend>
              <Radio name="filming" label="Yes" checked={filming} onChange={() => setFilming(true)} />
              <Radio name="filming" label="No" checked={!filming} onChange={() => setFilming(false)} />
            </fieldset>
            {filming && (
              <>
                <ul className="text-sm text-brand-slate-500">
                  <li>Camera 1: Down-the-line (DTL)</li>
                  <li>Camera 2: Face-on</li>
                </ul>
                <div className="rounded-lg bg-brand-slate-50 p-4 text-sm dark:bg-brand-slate-700/40">
                  <p className="font-medium">Sync reminder</p>
                  <ul className="mt-1 space-y-1">
                    <li>✓ Open GoPro Quik and sync both cameras to your phone&apos;s time</li>
                    <li>✓ Start recording before you tee off</li>
                  </ul>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={synced} onChange={(e) => setSynced(e.target.checked)} />
                  I&apos;ve synced my cameras
                </label>
              </>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-lg font-semibold">Hole conditions (optional)</h2>
            <p className="text-sm text-brand-slate-500">Flag holes that played differently today. You can skip this.</p>
            <HoleOverridesEditor holeCount={tee?.holes.length ?? 18} value={overrides} onChange={setOverrides} />
          </>
        )}

        {step === 4 && detail && tee && (
          <>
            <h2 className="text-lg font-semibold">Review</h2>
            {error && <Alert variant="error">{error}</Alert>}
            <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-brand-slate-500">Course</dt>
              <dd>{detail.name}</dd>
              <dt className="text-brand-slate-500">Tee</dt>
              <dd>{tee.name}</dd>
              <dt className="text-brand-slate-500">Date</dt>
              <dd>{format(new Date(`${date}T00:00:00`), 'MMM d, yyyy')}</dd>
              <dt className="text-brand-slate-500">Conditions</dt>
              <dd>{[weather, temp && `${temp}°F`, wind && `wind: ${wind}`].filter(Boolean).join(' · ') || '—'}</dd>
              <dt className="text-brand-slate-500">Cameras</dt>
              <dd>{filming ? `Filming${synced ? ', synced' : ''}` : 'Not filming'}</dd>
              <dt className="text-brand-slate-500">Hole flags</dt>
              <dd>{overrides.length ? overrides.map((o) => o.holeNumber).join(', ') : 'None'}</dd>
            </dl>
          </>
        )}

        <div className="flex justify-between gap-2 pt-2">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || creating}>
            Back
          </Button>
          {step < 4 ? (
            <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
              {step === 3 && overrides.length === 0 ? 'Skip' : 'Next'}
            </Button>
          ) : (
            <Button onClick={() => void create()} loading={creating}>
              Create round →
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
