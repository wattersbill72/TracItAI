import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Input } from '@/components/ui'
import { waitlistSchema, type WaitlistInput } from '@/lib/schemas'
import { ApiError, joinWaitlist } from '@/lib/authApi'
import { trackEvent } from '@/lib/telemetry'

export interface WaitlistFormProps {
  messageLabel?: string
  heading?: string
}

export default function WaitlistForm({
  messageLabel = 'Message (optional)',
  heading,
}: WaitlistFormProps) {
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<WaitlistInput>({ resolver: zodResolver(waitlistSchema) })
  const messageLength = watch('message')?.length ?? 0

  async function onSubmit(values: WaitlistInput) {
    setError(null)
    try {
      await joinWaitlist(values)
      void trackEvent('waitlist.signup')
      setDone(true)
    } catch (e) {
      setError(
        e instanceof ApiError && (e.status === 400 || e.status === 429)
          ? e.message
          : 'Something went wrong. Try again.',
      )
    }
  }

  if (done)
    return (
      <div className="flex flex-col gap-3" role="status">
        <h2 className="text-xl font-semibold">You&apos;re on the list</h2>
        <p className="text-sm text-brand-slate-500">
          Check your email for a confirmation. We&apos;ll send your invite to that address when your spot opens up.
        </p>
        <Link to="/" className="text-sm text-brand-green-600 hover:underline">
          Back to home
        </Link>
      </div>
    )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      {heading && <h1 className="text-xl font-semibold">{heading}</h1>}
      {error && <Alert variant="error">{error}</Alert>}
      <Input label="Name" autoComplete="name" error={errors.name && 'Enter your name'} {...register('name')} />
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email && 'Enter a valid email'}
        {...register('email')}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="waitlist-message" className="text-sm font-medium">
          {messageLabel}
        </label>
        <textarea
          id="waitlist-message"
          rows={3}
          maxLength={280}
          className="rounded-lg border border-brand-slate-100 bg-white p-3 text-sm focus-visible:outline-2 focus-visible:outline-brand-green-500 dark:border-brand-slate-500 dark:bg-brand-slate-700"
          {...register('message')}
        />
        <p className="text-right text-xs text-brand-slate-500">{messageLength}/280</p>
      </div>
      <Button type="submit" loading={isSubmitting}>
        Join the waitlist
      </Button>
    </form>
  )
}
