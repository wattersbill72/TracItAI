import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Card, Input, Spinner } from '@/components/ui'
import { Logo } from '@/components/layout/AppShell'
import { loginSchema, type LoginInput } from '@/lib/schemas'
import { ApiError } from '@/lib/authApi'
import { useAuth } from '@/hooks/useAuth'

/** Only same-origin paths: a single leading slash, no protocol-relative or backslash tricks. */
function safeRedirect(value: string | null): string {
  return value && /^\/(?![/\\])/.test(value) ? value : '/dashboard'
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'))
  const notice = (useLocation().state as { message?: string } | null)?.message
  const { isAuthenticated, isLoading, login } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  if (isAuthenticated) return <Navigate to={redirect} replace />

  async function onSubmit({ email, password }: LoginInput) {
    setError(null)
    try {
      await login(email, password)
      navigate(redirect, { replace: true })
    } catch (e) {
      setError(
        e instanceof ApiError && (e.status === 401 || e.status === 429)
          ? e.message
          : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-12">
      <Logo className="text-3xl" />
      <Card className="w-full" padding="lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <h1 className="text-xl font-semibold">Log in</h1>
          {notice && !error && <Alert variant="success">{notice}</Alert>}
          {error && <Alert variant="error">{error}</Alert>}
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email && 'Enter a valid email'}
            {...register('email')}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password && 'Enter your password'}
            {...register('password')}
          />
          <Link
            to="/forgot-password"
            className="self-end text-sm text-brand-green-600 hover:underline dark:text-brand-green-500"
          >
            Forgot password?
          </Link>
          <Button type="submit" loading={isSubmitting}>
            Log in
          </Button>
        </form>
      </Card>
      <p className="text-sm text-brand-slate-500">
        Don&apos;t have an account?{' '}
        <Link to="/waitlist" className="text-brand-green-600 hover:underline dark:text-brand-green-500">
          Join the waitlist
        </Link>
      </p>
    </div>
  )
}
