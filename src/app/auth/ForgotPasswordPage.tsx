import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Card, Input } from '@/components/ui'
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/lib/schemas'
import { ApiError, forgotPassword } from '@/lib/authApi'

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) })

  async function onSubmit({ email }: ForgotPasswordInput) {
    setError(null)
    try {
      await forgotPassword(email)
      setSent(true)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? e.message : 'Something went wrong. Try again.')
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card padding="lg">
        {sent ? (
          <div className="flex flex-col gap-3" role="status">
            <h1 className="text-xl font-semibold">Check your email</h1>
            <p className="text-sm text-brand-slate-500">
              If that email is registered, you will receive a reset link. It expires in 1 hour.
            </p>
            <Link to="/login" className="text-sm text-brand-green-600 hover:underline">
              Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <h1 className="text-xl font-semibold">Reset your password</h1>
            {error && <Alert variant="error">{error}</Alert>}
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              error={errors.email && 'Enter a valid email'}
              {...register('email')}
            />
            <Button type="submit" loading={isSubmitting}>
              Send reset link
            </Button>
            <Link to="/login" className="text-center text-sm text-brand-green-600 hover:underline">
              Back to login
            </Link>
          </form>
        )}
      </Card>
    </div>
  )
}
