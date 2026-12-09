import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Alert, Badge, Button, Card, Input, Modal } from '@/components/ui'
import { passwordStrength } from '@/lib/passwordStrength'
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
        <Input
          label="Email"
          value={user?.email ?? ''}
          readOnly
          disabled
          hint="Your email is your login and cannot be changed here. Contact an admin if it needs to change."
        />
        <Button type="submit" loading={isSubmitting} className="self-start">
          Save
        </Button>
      </form>
    </Card>
  )
}

const STRENGTH = {
  weak: { label: 'Weak', width: 'w-1/3', color: 'bg-red-500' },
  fair: { label: 'Fair', width: 'w-2/3', color: 'bg-brand-gold-400' },
  strong: { label: 'Strong', width: 'w-full', color: 'bg-brand-green-500' },
} as const

function StrengthBar({ strength }: { strength: keyof typeof STRENGTH }) {
  const s = STRENGTH[strength]
  return (
    <div aria-live="polite" className="-mt-2">
      <div className="h-1.5 rounded-full bg-brand-slate-100 dark:bg-brand-slate-700">
        <div className={`h-full rounded-full transition-all ${s.width} ${s.color}`} />
      </div>
      <p className="mt-1 text-xs text-brand-slate-500">Password strength: {s.label}</p>
    </div>
  )
}

function PasswordSection() {
  const setSession = useAuthStore((s) => s.setSession)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordFormSchema) })
  const newPassword = watch('newPassword') ?? ''
  const strength = passwordStrength(newPassword)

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
        {newPassword && <StrengthBar strength={strength} />}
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

function ServicesSection() {
  return (
    <Card padding="lg">
      <h2 className="mb-4 text-lg font-semibold">Connected services</h2>
      <ul className="divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
        <li className="flex items-center justify-between py-3">
          <span>Golf Intelligence API</span>
          <Badge variant="green">Active ✓</Badge>
        </li>
        <li className="py-3">
          <div className="flex items-center justify-between">
            <span>Arccos</span>
            <Badge>Coming soon</Badge>
          </div>
          <p className="mt-1 text-sm text-brand-slate-500">
            Coming soon: API access pending. Arccos has not opened its API to apps yet. Until it does, strokes gained comes from the built-in
            calculation, and you can enter Arccos figures by hand on a shot.
          </p>
        </li>
      </ul>
    </Card>
  )
}

function DangerZone() {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  async function request() {
    setState('sending')
    try {
      await api.post('/api/users/me/deletion-request')
      setState('sent')
      setOpen(false)
    } catch (e) {
      // A repeat request inside the rate-limit window means one is already with the admins.
      if (e instanceof ApiError && e.status === 429) {
        setState('sent')
        setOpen(false)
      } else {
        setState('error')
      }
    }
  }

  return (
    <Card padding="lg" className="border-red-200 dark:border-red-900">
      <h2 className="mb-2 text-lg font-semibold text-red-700 dark:text-red-300">Danger zone</h2>
      {state === 'sent' ? (
        <Alert variant="success">Request sent. An admin will review it and contact you. Nothing has been deleted.</Alert>
      ) : (
        <>
          <p className="mb-4 text-sm text-brand-slate-500">
            Accounts are not deleted automatically. Your request goes to an admin for review.
          </p>
          <Button variant="danger" onClick={() => setOpen(true)}>
            Request account deletion
          </Button>
        </>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Request account deletion" size="sm">
        <div className="space-y-4">
          <p className="text-sm">An admin will be notified and will review your request. Your data stays in place until then.</p>
          {state === 'error' && <Alert variant="error">Could not send the request. Try again.</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={state === 'sending'}
              onClick={() => void request()}
            >
              Send request
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  )
}

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <ProfileSection />
      <PasswordSection />
      <ServicesSection />
      <p className="text-center text-sm text-brand-slate-500">
        <Link to="/privacy" className="hover:underline">Privacy Policy</Link> · <Link to="/terms" className="hover:underline">Terms of Service</Link>
      </p>
      <DangerZone />
    </div>
  )
}
