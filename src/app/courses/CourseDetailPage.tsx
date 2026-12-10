import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Card, Input, Modal, Spinner, Table } from '@/components/ui'
import { ApiError, api } from '@/lib/api'
import HoleMarker from '@/components/courses/HoleMarker'
import { toInt } from './holeRows'
import { TTL } from '@/lib/queryTtl'

interface Hole {
  id: string
  number: number
  par: number
  yards: number | null
  handicapIndex: number | null
  isModified: boolean
}
interface Tee {
  id: string
  name: string
  color: string | null
  totalYards: number | null
  rating: number | null
  slope: number | null
  holes: Hole[]
}
interface Course {
  id: string
  name: string
  city: string | null
  state: string | null
  isManuallyEntered: boolean
  sharedToCatalog: boolean
  tees: Tee[]
}

type Dialog =
  | { kind: 'course' }
  | { kind: 'delete' }
  | { kind: 'addTee' }
  | { kind: 'renameTee' }
  | { kind: 'deleteTee' }
  | { kind: 'hole'; hole: Hole }
  | null

const message = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.')

export default function CourseDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [teeId, setTeeId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['course', id],
    queryFn: () => api.get<{ course: Course }>(`/api/courses/${id}`),
    staleTime: TTL.course,
    retry: false,
  })
  const course = data?.course
  const tee = course?.tees.find((t) => t.id === teeId) ?? course?.tees[0]
  useEffect(() => {
    if (course && !course.tees.some((t) => t.id === teeId)) setTeeId(course.tees[0]?.id ?? null)
  }, [course, teeId])

  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ['course', id] }), qc.invalidateQueries({ queryKey: ['courses'] })])
  const close = () => {
    setDialog(null)
    setError(null)
  }
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: async () => {
      await refresh()
      close()
    },
    onError: (e) => setError(message(e)),
  })
  const field = (k: string) => ({ value: form[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value })) })

  function open(d: NonNullable<Dialog>) {
    setError(null)
    if (d.kind === 'course') setForm({ name: course!.name, city: course!.city ?? '', state: course!.state ?? '' })
    if (d.kind === 'addTee') setForm({ name: '', color: '', rating: '', slope: '' })
    if (d.kind === 'renameTee') setForm({ name: tee!.name })
    if (d.kind === 'hole') setForm({ par: String(d.hole.par), yards: d.hole.yards?.toString() ?? '', hcp: d.hole.handicapIndex?.toString() ?? '' })
    setDialog(d)
  }

  if (isLoading) return <Spinner size="lg" className="mx-auto mt-16" />
  if (loadError || !course || !tee)
    return (
      <div className="space-y-3">
        <Alert variant="error">Course not found.</Alert>
        <Link to="/courses" className="text-sm text-brand-green-600 hover:underline">
          Back to My Courses
        </Link>
      </div>
    )

  const totalPar = tee.holes.reduce((s, h) => s + h.par, 0)
  const totalYards = tee.holes.every((h) => h.yards) ? tee.holes.reduce((s, h) => s + (h.yards ?? 0), 0) : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{course.name}</h1>
          <p className="text-brand-slate-500">{[course.city, course.state].filter(Boolean).join(', ')}</p>
          <label className="mt-2 flex items-center gap-2 text-sm text-brand-slate-500">
            <input
              type="checkbox"
              checked={course.sharedToCatalog}
              disabled={run.isPending}
              onChange={(e) => run.mutate(() => api.put(`/api/courses/${id}`, { sharedToCatalog: e.target.checked }))}
            />
            Share this course with other golfers (scorecard only)
          </label>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => open({ kind: 'course' })}>
            Edit name
          </Button>
          <Button variant="danger" size="sm" onClick={() => open({ kind: 'delete' })}>
            Delete
          </Button>
        </div>
      </div>

      <Card className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">
          Tee
          <select
            className="ml-2 h-10 rounded-lg border border-brand-slate-100 bg-white px-2 dark:border-brand-slate-500 dark:bg-brand-slate-700"
            value={tee.id}
            onChange={(e) => setTeeId(e.target.value)}
          >
            {course.tees.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" variant="secondary" onClick={() => open({ kind: 'addTee' })}>
          + Add tee
        </Button>
        <Button size="sm" variant="ghost" onClick={() => open({ kind: 'renameTee' })}>
          Rename tee
        </Button>
        <span title={course.tees.length <= 1 ? 'A course needs at least one tee' : undefined}>
          <Button size="sm" variant="ghost" disabled={course.tees.length <= 1} onClick={() => open({ kind: 'deleteTee' })}>
            Delete tee
          </Button>
        </span>
        <p className="ml-auto text-sm text-brand-slate-500">
          {tee.rating ? `Rating ${tee.rating}` : ''} {tee.slope ? `· Slope ${tee.slope}` : ''}
        </p>
      </Card>

      <Table<Hole & Record<string, unknown>>
        data={tee.holes as (Hole & Record<string, unknown>)[]}
        columns={[
          { key: 'number', label: 'Hole' },
          { key: 'par', label: 'Par' },
          { key: 'yards', label: 'Yards', render: (h) => h.yards ?? '—' },
          { key: 'handicapIndex', label: 'HCP', render: (h) => h.handicapIndex ?? '—' },
          { key: 'gps', label: 'GPS marks', render: (h) => <HoleMarker compact courseId={course.id} hole={h.number} teeName={tee.name} /> },
          {
            key: 'actions',
            label: '',
            render: (h) => (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="ghost" onClick={() => open({ kind: 'hole', hole: h })}>
                  Edit
                </Button>
                {h.isModified && <Badge variant="amber">edited</Badge>}
              </div>
            ),
          },
        ]}
      />
      <p className="text-sm font-medium">
        Total par {totalPar} · {totalYards ? `${totalYards.toLocaleString()} yards` : 'yardage incomplete'}
      </p>
      <Link to={`/rounds/new?courseId=${course.id}`}>
        <Button>Use this course in a new round →</Button>
      </Link>

      {/* Dialogs */}
      <Modal open={dialog?.kind === 'course'} onClose={close} title="Edit course" size="sm">
        <div className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          <Input label="Name" {...field('name')} />
          <Input label="City" {...field('city')} />
          <Input label="State" {...field('state')} />
          <Button loading={run.isPending} onClick={() => run.mutate(() => api.put(`/api/courses/${id}`, { name: form.name, city: form.city, state: form.state }))}>
            Save
          </Button>
        </div>
      </Modal>
      <Modal open={dialog?.kind === 'delete'} onClose={close} title="Delete course" size="sm">
        <div className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          <p className="text-sm">Delete {course.name} and all of its tees? This cannot be undone.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              loading={run.isPending}
              onClick={() =>
                run.mutate(async () => {
                  await api.delete(`/api/courses/${id}`)
                  navigate('/courses', { replace: true })
                })
              }
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>
      <Modal open={dialog?.kind === 'addTee'} onClose={close} title="Add tee box" size="sm">
        <div className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          <p className="text-xs text-brand-slate-500">Holes are copied from the {tee.name} tee. Edit each hole afterwards.</p>
          <Input label="Name" {...field('name')} />
          <Input label="Color" {...field('color')} />
          <Input label="Rating" type="number" step="0.1" {...field('rating')} />
          <Input label="Slope" type="number" {...field('slope')} />
          <Button
            loading={run.isPending}
            onClick={() =>
              run.mutate(async () => {
                const r = await api.post<{ tee: Tee }>(`/api/courses/${id}/tees`, {
                  name: form.name,
                  color: form.color || null,
                  courseRating: toInt(form.rating ?? '') === null ? null : Number(form.rating),
                  slopeRating: toInt(form.slope ?? ''),
                  holes: tee.holes.map((h) => ({ number: h.number, par: h.par, yards: h.yards, handicapIndex: h.handicapIndex })),
                })
                setTeeId(r.tee.id)
              })
            }
          >
            Add tee
          </Button>
        </div>
      </Modal>
      <Modal open={dialog?.kind === 'renameTee'} onClose={close} title="Rename tee" size="sm">
        <div className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          <Input label="Name" {...field('name')} />
          <Button loading={run.isPending} onClick={() => run.mutate(() => api.put(`/api/courses/${id}/tees/${tee.id}`, { name: form.name }))}>
            Save
          </Button>
        </div>
      </Modal>
      <Modal open={dialog?.kind === 'deleteTee'} onClose={close} title="Delete tee" size="sm">
        <div className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          <p className="text-sm">Delete the {tee.name} tee and its holes?</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button variant="danger" loading={run.isPending} onClick={() => run.mutate(() => api.delete(`/api/courses/${id}/tees/${tee.id}`))}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
      <Modal open={dialog?.kind === 'hole'} onClose={close} title={dialog?.kind === 'hole' ? `Edit hole ${dialog.hole.number}` : ''} size="sm">
        {dialog?.kind === 'hole' && (
          <div className="space-y-3">
            {error && <Alert variant="error">{error}</Alert>}
            <p className="text-xs text-brand-slate-500">Permanent change to this course. For one-off conditions, flag the hole when creating a round.</p>
            <Input label="Par" type="number" {...field('par')} />
            <Input label="Yards" type="number" {...field('yards')} />
            <Input label="Handicap" type="number" {...field('hcp')} />
            <Button
              loading={run.isPending}
              onClick={() =>
                run.mutate(() =>
                  api.put(`/api/courses/${id}/holes/${dialog.hole.id}`, {
                    par: Number(form.par),
                    yards: toInt(form.yards ?? ''),
                    handicapIndex: toInt(form.hcp ?? ''),
                  }),
                )
              }
            >
              Save
            </Button>
          </div>
        )}
      </Modal>
    </div>
  )
}
