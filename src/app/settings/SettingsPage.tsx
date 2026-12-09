import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Alert, Button, Card, Input } from '@/components/ui'
import { passwordSchema } from '@/lib/schemas'
import { ApiError, api } from '@/lib/api'
import { useAuthStore, type AuthUser } from '@/stores/authStore'

type Feedback = { kind: 'success' | 'error'; text: string } | null

const profileSchema = z.object({ name: z.string().trim().min(1, 'Enter your name').max(100) })
type ProfileValues = z.infer<typeof profileSchema>

const passwordFormSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: passwordSchema, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
type PasswordValues = z.infer<typeof passwordFormSchema>

function ProfileSection() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { name: user?.name ?? '' } })

  async function onSubmit({ name }: ProfileValues) {
    setFeedback(null)
    try {
      const r = await api.put<{ user: AuthUser }>('/api/users/me', { name })
      setUser(r.user)
      setFeedback({ kind: 'success', text: 'Profile saved.' })
    } catch {
      setFeedback({ kind: 'error', text: 'Could not save your profile. Try again.' })
    }
  }

  return (
    <Card padding="lg">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Profile</h2>
        {feedback && <Alert variant={feedback.kind}>{feedback.text}</Alert>}
        <Input label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input label="Email" value={user?.email ?? ''} readOnly disabled />
        <Button type="submit" loading={isSubmitting} className="self-start">
          Save
        </Button>
      </form>
    </Card>
  )
}

function PasswordSection() {
  const setSession = useAuthStore((s) => s.setSession)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordFormSchema) })

  async function onSubmit({ currentPassword, newPassword }: PasswordValues) {
    setFeedback(null)
    try {
      const r = await api.put<{ success: true; accessToken: string }>('/api/users/me/password', {
        currentPassword,
        newPassword,
      })
      setSession(r.accessToken) // this device keeps its session; all others were signed out
      reset()
      setFeedback({ kind: 'success', text: 'Password updated. Other devices were signed out.' })
    } catch (e) {
      setFeedback({
        kind: 'error',
        text:
          e instanceof ApiError && ['INVALID_PASSWORD', 'RATE_LIMITED', 'VALIDATION_ERROR'].includes(e.code)
            ? e.message
            : 'Could not update your password. Try again.',
      })
    }
  }

  return (
    <Card padding="lg">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Change password</h2>
        {feedback && <Alert variant={feedback.kind}>{feedback.text}</Alert>}
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="8+ characters, 1 uppercase letter, 1 number"
          error={errors.newPassword && 'Does not meet the requirements'}
          {...register('newPassword')}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <Button type="submit" loading={isSubmitting} className="self-start">
          Update password
        </Button>
      </form>
    </Card>
  )
}

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <ProfileSection />
      <PasswordSection />
    </div>
  )
}
