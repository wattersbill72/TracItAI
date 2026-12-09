import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Alert, Button, Card, Input } from '@/components/ui'
import { passwordSchema } from '@/lib/schemas'
import { ApiError, resetPassword } from '@/lib/authApi'
import { trackEvent } from '@/lib/telemetry'

const formSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
type FormValues = z.infer<typeof formSchema>

export default function ResetPasswordPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema) })

  async function onSubmit({ password }: FormValues) {
    setError(null)
    try {
      await resetPassword(token, password)
      void trackEvent('auth.password_reset')
      navigate('/login', { replace: true, state: { message: 'Password updated. Please log in.' } })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'TOKEN_INVALID') return setExpired(true)
      setError('Something went wrong. Try again.')
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card padding="lg">
        {expired ? (
          <div className="flex flex-col gap-3" role="alert">
            <h1 className="text-xl font-semibold">Link expired</h1>
            <p className="text-sm text-brand-slate-500">This reset link has expired or was already used.</p>
            <Link to="/forgot-password" className="text-sm text-brand-green-600 hover:underline">
              Request a new link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <h1 className="text-xl font-semibold">Choose a new password</h1>
            {error && <Alert variant="error">{error}</Alert>}
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              hint="8+ characters, 1 uppercase letter, 1 number"
              error={errors.password && 'Does not meet the requirements'}
              {...register('password')}
            />
            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              error={errors.confirm?.message}
              {...register('confirm')}
            />
            <Button type="submit" loading={isSubmitting}>
              Update password
            </Button>
          </form>
        )}
      </Card>
    </div>
  )
}
