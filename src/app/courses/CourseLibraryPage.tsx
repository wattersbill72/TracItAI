import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Map as MapIcon } from 'lucide-react'
import { Button, Card, EmptyState, Input, Spinner } from '@/components/ui'
import QueryError from '@/components/QueryError'
import { api } from '@/lib/api'
import { TTL } from '@/lib/queryTtl'

interface CourseRow {
  id: string
  name: string
  city: string | null
  state: string | null
  teeCount: number
  createdAt: string
}

export default function CourseLibraryPage() {
  const [search, setSearch] = useState('')
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['courses'],
    queryFn: () => api.get<{ courses: CourseRow[] }>('/api/courses'),
    staleTime: TTL.sessionList,
  })
  const q = search.trim().toLowerCase()
  const rows = (data?.courses ?? []).filter(
    (c) => !q || [c.name, c.city, c.state].some((v) => v?.toLowerCase().includes(q)),
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My Courses</h1>
        <Link to="/courses/new">
          <Button>+ Add course</Button>
        </Link>
      </div>
      <Input label="Search" placeholder="Name, city or state" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
      {error && <Card><QueryError error={error} onRetry={() => void refetch()} /></Card>}
      {isLoading && <Spinner className="mx-auto" />}
      {!isLoading && !error && (data?.courses.length ?? 0) === 0 && (
        <Card>
          <EmptyState icon={<MapIcon />} title="No courses saved" description="Add the courses you play to start tracking rounds." />
          <div className="flex justify-center pb-6">
            <Link to="/courses/new">
              <Button>Search for your home course</Button>
            </Link>
          </div>
        </Card>
      )}
      {data && data.courses.length > 0 && rows.length === 0 && <p className="text-sm text-brand-slate-500">No courses match.</p>}
      <ul className="space-y-3">
        {rows.map((c) => (
          <li key={c.id}>
            <Card hover className="flex items-center justify-between gap-3">
              <Link to={`/courses/${c.id}`} className="min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-brand-green-500">
                <p className="truncate font-medium">{c.name}</p>
                <p className="text-sm text-brand-slate-500">
                  {[c.city, c.state].filter(Boolean).join(', ')} · {c.teeCount} {c.teeCount === 1 ? 'tee' : 'tees'} · Added{' '}
                  {format(new Date(c.createdAt), 'MMM yyyy')}
                </p>
              </Link>
              <Link to={`/rounds/new?courseId=${c.id}`}>
                <Button variant="secondary" size="sm">
                  Use in round →
                </Button>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
