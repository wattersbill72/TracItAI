import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface Point {
  date: string
  count: number
}

const GREEN = '#1D9E75'
const RED = '#DC2626'
const short = (d: string) => d.slice(5)

export function DauChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
        <XAxis dataKey="date" tickFormatter={short} fontSize={12} />
        <YAxis allowDecimals={false} fontSize={12} width={32} />
        <Tooltip />
        <Line type="monotone" dataKey="count" name="Active users" stroke={GREEN} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function RoundsChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
        <XAxis dataKey="date" tickFormatter={short} fontSize={12} />
        <YAxis allowDecimals={false} fontSize={12} width={32} />
        <Tooltip />
        <Bar dataKey="count" name="Rounds" fill={GREEN} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function CvDonut({ completed, failed }: { completed: number; failed: number }) {
  const total = completed + failed
  if (total === 0) return <p className="py-16 text-center text-sm text-brand-slate-500">No CV jobs in the last 30 days</p>
  const data = [
    { name: 'Completed', value: completed, color: GREEN },
    { name: 'Failed', value: failed, color: RED },
  ]
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={60} outerRadius={85} stroke="none">
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-2xl font-bold">
        {Math.round((completed / total) * 100)}%
      </div>
    </div>
  )
}
