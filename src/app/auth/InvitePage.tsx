import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Alert, Button, Card, Input, Spinner } from '@/components/ui'
import { passwordSchema } from '@/lib/schemas'
import { ApiError, registerAccount, validateInvite } from '@/lib/authApi'
import { trackEvent } from '@/lib/telemetry'
import { useAuthStore } from '@/stores/authStore'

const formSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter your name').max(100),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
type FormValues = z.infer<typeof formSchema>

export default function InvitePage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const setSession = useAuthStore((s) => s.setSession)
  const [state, setState] = useState<'loading' | 'valid' | 'invalid'>('loading')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema) })
  const password = watch('password') ?? ''

  useEffect(() => {
    validateInvite(token)
      .then((r) => {
        setEmail(r.email)
        reset({ name: r.name ?? '', password: '', confirm: '' })
        setState('valid')
      })
      .catch(() => setState('invalid'))
  }, [token, reset])

  async function onSubmit({ name, password }: FormValues) {
    setError(null)
    try {
      const r = await registerAccount({ token, name, password })
      void trackEvent('auth.register')
      setSession(r.accessToken, r.user)
      navigate('/dashboard', { replace: true })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'INVITE_INVALID') return setState('invalid')
      setError(e instanceof ApiError && e.status === 400 ? e.message : 'Something went wrong. Try again.')
    }
  }

  if (state === 'loading')
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )

  if (state === 'invalid')
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <Card padding="lg" className="flex flex-col gap-3">
          <h1 className="text-xl font-semibold">Invite not valid</h1>
          <p className="text-sm text-brand-slate-500">This invite has expired or was already used.</p>
          <Link to="/waitlist" className="text-sm text-brand-green-600 hover:underline">
            Join the waitlist
          </Link>
        </Card>
      </div>
    )

  const rules = [
    ['8+ characters', password.length >= 8],
    ['1 uppercase letter', /[A-Z]/.test(password)],
    ['1 number', /[0-9]/.test(password)],
  ] as const

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card padding="lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <h1 className="text-xl font-semibold">Create your account</h1>
          {error && <Alert variant="error">{error}</Alert>}
          <Input label="Email" value={email} readOnly disabled />
          <Input label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
          <div className="flex flex-col gap-1">
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              error={errors.password && 'Does not meet the requirements below'}
              {...register('password')}
            />
            <ul className="text-xs text-brand-slate-500" aria-label="Password requirements">
              {rules.map(([label, met]) => (
                <li key={label} className={met ? 'text-brand-green-600' : undefined}>
                  {met ? '✓' : '○'} {label}
                </li>
              ))}
            </ul>
          </div>
          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...register('confirm')}
          />
          <Button type="submit" loading={isSubmitting}>
            Create account
          </Button>
        </form>
      </Card>
    </div>
  )
}
