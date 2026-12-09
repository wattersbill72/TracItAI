import type { HoleRow } from './holeRows'

const cell =
  'h-9 w-20 rounded-lg border border-brand-slate-100 bg-white px-2 text-sm dark:border-brand-slate-500 dark:bg-brand-slate-700 focus-visible:outline-2 focus-visible:outline-brand-green-500'

export default function HoleGrid({
  rows,
  onChange,
  label,
}: {
  rows: HoleRow[]
  onChange: (rows: HoleRow[]) => void
  label: string
}) {
  const set = (i: number, patch: Partial<HoleRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <thead className="text-left text-brand-slate-500">
          <tr>
            <th className="pr-3 pb-1 font-medium">Hole</th>
            <th className="pr-3 pb-1 font-medium">Par</th>
            <th className="pr-3 pb-1 font-medium">Yards</th>
            <th className="pb-1 font-medium">HCP</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.number}>
              <td className="py-1 pr-3 font-medium">{r.number}</td>
              <td className="py-1 pr-3">
                <input aria-label={`${label} hole ${r.number} par`} type="number" min={3} max={6} className={cell} value={r.par} onChange={(e) => set(i, { par: e.target.value })} />
              </td>
              <td className="py-1 pr-3">
                <input aria-label={`${label} hole ${r.number} yards`} type="number" min={1} max={1000} className={cell} value={r.yards} onChange={(e) => set(i, { yards: e.target.value })} />
              </td>
              <td className="py-1">
                <input aria-label={`${label} hole ${r.number} handicap`} type="number" min={1} max={18} className={cell} value={r.hcp} onChange={(e) => set(i, { hcp: e.target.value })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
