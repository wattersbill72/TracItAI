import { useEffect } from 'react'
import { ArrowLeft, RefreshCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { classifyError } from '@/lib/errorKind'
import { trackEvent } from '@/lib/telemetry'


interface Props {
  error: unknown
  onRetry?: () => void
  /** What was being looked for, for the 404 message: "Round", "Shot"... */
  subject?: string
  back?: { label: string; onClick: () => void }
}

/** The one error state for a failed query: connection, not found, server fault, or an API message. Server faults are logged. */
export default function QueryError({ error, onRetry, subject = 'This page', back }: Props) {
  const kind = classifyError(error)
  const status = error instanceof ApiError ? error.status : 0
  const code = error instanceof ApiError ? error.code : ''
  useEffect(() => {
    if (kind === 'server') void trackEvent('client.api_error', { status, code })
  }, [kind, status, code])

  const copy = {
    network: { title: 'Check your connection', body: 'We could not reach the server. Your data is safe; try again in a moment.' },
    not_found: { title: `${subject} not found`, body: 'It may have been removed, or it belongs to another account.' },
    server: { title: 'Something went wrong', body: 'The server hit a problem. It has been logged; try again.' },
    other: { title: 'Could not load this', body: error instanceof ApiError ? error.message : 'Try again.' },
  }[kind]

  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {kind === 'network' && <WifiOff className="h-10 w-10 text-brand-slate-500" aria-hidden />}
      <h2 className="text-lg font-semibold">{copy.title}</h2>
      <p className="max-w-sm text-sm text-brand-slate-500">{copy.body}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {kind !== 'not_found' && onRetry && (
          <Button onClick={onRetry}><RefreshCw className="mr-1 h-4 w-4" aria-hidden /> Retry</Button>
        )}
        {back && (
          <Button variant="secondary" onClick={back.onClick}><ArrowLeft className="mr-1 h-4 w-4" aria-hidden /> {back.label}</Button>
        )}
      </div>
    </div>
  )
}
