import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button } from '@/components/ui'
import { arcColor, arcPath, usableArc } from '@/lib/arc'
import { dispatchCv, getCvStatus, type ShotClipDto } from '@/lib/shotApi'
import { cn } from '@/lib/utils'

const ANGLE_LABEL = { dtl: 'DTL', face_on: 'Face-on', unknown: 'Clip' } as const
const SPEEDS = [1, 0.5, 0.25]

export default function ShotVideo({ shotId, clips, label, shortGame = false }: { shotId: string; clips: ShotClipDto[]; label: string; shortGame?: boolean }) {
  const qc = useQueryClient()
  const [pick, setPick] = useState<string | null>(null)
  const [speed, setSpeed] = useState(1)
  const [arc, setArc] = useState(true)
  const [ratio, setRatio] = useState(16 / 9)
  const [dispatchError, setDispatchError] = useState<string | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const clip = clips.find((c) => c.id === pick) ?? clips.find((c) => c.cameraAngle === 'dtl') ?? clips[0]

  useEffect(() => { if (video.current) video.current.playbackRate = speed }, [speed, clip?.id])

  // Poll CV status every 10 s while a job is running; refresh the shot when it finishes.
  const active = clip && (clip.cvProcessingStatus === 'queued' || clip.cvProcessingStatus === 'processing')
  useQuery({
    queryKey: ['cv-status', clip?.id],
    enabled: !!active,
    refetchInterval: 10_000,
    queryFn: async () => {
      const s = await getCvStatus((clip as ShotClipDto).id)
      if (s.status === 'complete' || s.status === 'failed') void qc.invalidateQueries({ queryKey: ['shot', shotId] })
      return s
    },
  })

  if (!clip) return <div className="rounded-xl border border-dashed border-brand-slate-300 p-8 text-center text-sm text-brand-slate-500">No video is matched to this shot yet.</div>

  const pts = usableArc(clip.ballFlightData)
  const apex = pts.find((p) => p.is_apex)
  const land = pts[pts.length - 1]
  const retry = async () => {
    setDispatchError(null)
    try {
      await dispatchCv(clip.id)
      void qc.invalidateQueries({ queryKey: ['shot', shotId] })
    } catch (e) {
      setDispatchError(e instanceof Error ? e.message : 'Could not start analysis')
    }
  }

  return (
    <div className="space-y-2">
      <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: ratio }}>
        <video
          ref={video}
          key={clip.id}
          src={clip.trimmedBlobUrl ?? clip.blobUrl}
          controls
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-contain"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight)
            v.playbackRate = speed
          }}
        />
        {arc && pts.length >= 2 && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" aria-label="Ball flight arc">
            <path d={arcPath(pts)} fill="none" stroke={arcColor(pts)} strokeWidth={0.006} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} strokeLinecap="round" />
            <circle cx={pts[0].x} cy={pts[0].y} r={0.008} fill="#fff" />
            {apex && <circle cx={apex.x} cy={apex.y} r={0.008} fill="none" stroke="#fff" strokeWidth={0.003} />}
            <circle cx={land.x} cy={land.y} r={0.008} fill={arcColor(pts)} />
          </svg>
        )}
        {(clip.cvProcessingStatus === 'queued' || clip.cvProcessingStatus === 'processing') && (
          <div className="absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-xs text-white">Analyzing video…</div>
        )}
        {arc && pts.length >= 2 && <div className="pointer-events-none absolute bottom-12 left-2 rounded bg-black/60 px-2 py-1 text-xs text-white">{label}</div>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {clips.length > 1 &&
          clips.map((c) => (
            <Button key={c.id} size="sm" variant={c.id === clip.id ? 'primary' : 'secondary'} onClick={() => setPick(c.id)}>{ANGLE_LABEL[c.cameraAngle ?? 'unknown']}</Button>
          ))}
        <span className="mx-1 hidden h-5 w-px bg-brand-slate-200 sm:block" />
        {SPEEDS.map((s) => (
          <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)} className={cn('h-8 rounded-md border px-2 text-sm', speed === s ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-200 dark:border-brand-slate-600')}>{s}x</button>
        ))}
        {pts.length >= 2 && <Button size="sm" variant="ghost" onClick={() => setArc((v) => !v)}>Arc overlay: {arc ? 'on' : 'off'}</Button>}
      </div>

      {clip.cvProcessingStatus === 'pending' && clip.cameraAngle !== 'unknown' && (
        <Button size="sm" variant="secondary" onClick={retry}>Analyze swing</Button>
      )}
      {clip.cvProcessingStatus === 'failed' && (
        <Alert variant="warning">Analysis unavailable{clip.cvError ? `: ${clip.cvError}` : ''}. <button type="button" className="underline" onClick={retry}>Retry</button></Alert>
      )}
      {clip.cvProcessingStatus === 'complete' && pts.length < 2 && shortGame && <p className="text-xs text-brand-slate-500">Short-game shots travel too little to draw a ball flight arc; the swing analysis below still applies.</p>}
      {clip.cvProcessingStatus === 'complete' && pts.length < 2 && !shortGame && clip.cameraAngle === 'dtl' && <p className="text-xs text-brand-slate-500">The ball was not tracked in this clip, so there is no arc.</p>}
      {dispatchError && <Alert variant="error">{dispatchError}</Alert>}
    </div>
  )
}
