import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AttributePoint, SgPoint } from '@/lib/trendsApi'

const RED = '#DC2626'
const AMBER = '#D4860F'
const GREEN = '#1D9E75'
const BLUE = '#2563EB'
const PURPLE = '#7C3AED'
const SLATE = '#374555'

const shortDate = (d: string) => d.slice(5)

/** Pull rate (solid red) against early-release rate (dashed amber), one point per round. */
export function PullReleaseChart({ pull, release, compact }: { pull: AttributePoint[]; release: AttributePoint[]; compact: boolean }) {
  const dates = [...new Set([...pull, ...release].map((p) => p.roundDate))].sort()
  const at = (list: AttributePoint[], d: string) => {
    const p = list.find((x) => x.roundDate === d)
    return p ? Math.round(p.rate * 100) : null
  }
  const data = dates.map((d) => ({ date: d, pull: at(pull, d), release: at(release, d) }))
  return (
    <ResponsiveContainer width="100%" height={compact ? 200 : 260}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
        <XAxis dataKey="date" tickFormatter={shortDate} fontSize={12} interval={compact ? 'preserveStartEnd' : 0} />
        <YAxis unit="%" fontSize={12} width={compact ? 36 : 44} domain={[0, 'auto']} />
        <Tooltip formatter={(v) => (v == null ? '—' : `${v}%`)} labelFormatter={(l) => String(l)} />
        <Legend />
        <Line type="monotone" dataKey="pull" name="Pull rate" stroke={RED} strokeWidth={2} dot={{ r: 3 }} connectNulls />
        <Line type="monotone" dataKey="release" name="Early release" stroke={AMBER} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  )
}

/** Strokes gained per round by category; the total is the heavy slate line. */
export function SgTrendChart({ data, compact }: { data: SgPoint[]; compact: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={compact ? 220 : 280}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
        <XAxis dataKey="roundDate" tickFormatter={shortDate} fontSize={12} interval={compact ? 'preserveStartEnd' : 0} />
        <YAxis fontSize={12} width={compact ? 36 : 44} />
        <Tooltip formatter={(v) => (typeof v === 'number' ? v.toFixed(2) : String(v))} />
        <Legend />
        <ReferenceLine y={0} stroke={SLATE} strokeOpacity={0.4} />
        <Line type="monotone" dataKey="sgTotal" name="Total" stroke={SLATE} strokeWidth={3} dot={false} />
        <Line type="monotone" dataKey="sgOffTee" name="Off the tee" stroke={GREEN} strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="sgApproach" name="Approach" stroke={BLUE} strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="sgAroundGreen" name="Around green" stroke={AMBER} strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="sgPutting" name="Putting" stroke={PURPLE} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
