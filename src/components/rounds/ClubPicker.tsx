import { CLUB_GROUPS, recentClubs } from '@/lib/clubs'
import { cn } from '@/lib/utils'

function Chip({ club, active, onPick }: { club: string; active: boolean; onPick: (c: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(club)}
      className={cn(
        'h-9 min-w-10 rounded-md border px-2 text-sm',
        active ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-200 hover:bg-brand-slate-100 dark:border-brand-slate-600 dark:hover:bg-brand-slate-700',
      )}
    >
      {club}
    </button>
  )
}

export default function ClubPicker({ value, onPick }: { value: string | null; onPick: (club: string) => void }) {
  const recents = recentClubs()
  return (
    <div className="space-y-2 rounded-lg border border-brand-slate-200 p-3 dark:border-brand-slate-600">
      {recents.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-16 text-xs text-brand-slate-500">Recent</span>
          {recents.map((c) => (
            <Chip key={c} club={c} active={c === value} onPick={onPick} />
          ))}
        </div>
      )}
      {CLUB_GROUPS.map((g) => (
        <div key={g.label} className="flex flex-wrap items-center gap-1.5">
          <span className="w-16 text-xs text-brand-slate-500">{g.label}</span>
          {g.clubs.map((c) => (
            <Chip key={c} club={c} active={c === value} onPick={onPick} />
          ))}
        </div>
      ))}
    </div>
  )
}
