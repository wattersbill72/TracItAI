import { Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui'
import { Logo } from '@/components/layout/AppShell'

// Below the fold: loads form validation code only when the page renders it.
const WaitlistForm = lazy(() => import('@/components/WaitlistForm'))

const PROBLEMS = [
  { title: 'You record your swing', body: 'Hours of GoPro footage. You watch it once. It goes nowhere.' },
  {
    title: 'Arccos tracks your shots',
    body: 'GPS data, strokes gained, club distances. Rich data, no visual context.',
  },
  {
    title: 'Your coach sees you once a month',
    body: 'Pattern recognition takes a season. Feedback is delayed by weeks.',
  },
]

const STEPS = [
  { title: 'Upload your clips', body: 'Drop GoPro footage, app matches clips to shot timeline automatically' },
  { title: 'CV does the analysis', body: 'Ball flight traced, swing mechanics analyzed across both camera angles' },
  { title: 'Review and tag', body: 'Auto-detected attributes confirmed, app learns with every correction' },
  { title: "Spot what's actually happening", body: 'Root causes surfaced, not just symptoms' },
]

const FEATURES = [
  ['🎥', 'Dual-camera analysis'],
  ['⛳', 'Arccos integration'],
  ['🏌️', 'Ball flight tracing'],
  ['🎤', 'Voice-to-metadata'],
  ['📈', 'Multi-round trends'],
  ['🏟️', 'Range + short game'],
]

function JoinCta({ className }: { className?: string }) {
  return (
    <a href="#waitlist" className={className}>
      <Button size="lg">Join the waitlist →</Button>
    </a>
  )
}

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-brand-slate-100 bg-white/90 backdrop-blur dark:border-brand-slate-700 dark:bg-brand-slate-900/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link to="/" aria-label="TracItAI home" className="focus-visible:outline-2 focus-visible:outline-brand-green-500">
            <Logo />
          </Link>
          <Link to="/login">
            <Button variant="ghost" size="sm">
              Log in
            </Button>
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:py-24">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Your game generates data. Most of it disappears.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-brand-slate-500">
            TracItAI combines your GoPro footage with Arccos shot data to give you real swing analysis and coaching
            insights — from your own rounds, on your own course, with your own clubs.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <JoinCta />
            <a href="#features">
              <Button variant="ghost" size="lg">
                Learn how it works ↓
              </Button>
            </a>
          </div>
        </section>

        <section className="bg-brand-slate-50 py-16 dark:bg-brand-slate-700/30">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-3">
            {PROBLEMS.map((p) => (
              <div key={p.title} className="rounded-xl border border-brand-slate-100 bg-white p-6 dark:border-brand-slate-700 dark:bg-brand-slate-900">
                <h2 className="text-lg font-semibold">{p.title}</h2>
                <p className="mt-2 text-sm text-brand-slate-500">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="features" className="mx-auto max-w-4xl scroll-mt-16 px-4 py-16">
          <h2 className="text-3xl font-bold">How it works</h2>
          <ol className="mt-8 space-y-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-green-500 font-semibold text-white">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-brand-slate-500">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([icon, label]) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-xl border border-brand-slate-100 p-5 dark:border-brand-slate-700"
              >
                <span className="text-2xl" aria-hidden>
                  {icon}
                </span>
                <span className="font-medium">{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-brand-slate-900 py-16 text-brand-slate-50">
          <div className="mx-auto max-w-3xl space-y-6 px-4">
            <h2 className="text-3xl font-bold">What TracItAI is and isn&apos;t</h2>
            <blockquote className="border-l-4 border-brand-gold-400 pl-5 text-lg">
              <strong>This is not Trackman.</strong> TracItAI uses your GoPro cameras and computer vision. Less precise
              than a $30,000 launch monitor — and it travels with you, costs a fraction, and works on your actual
              course.
            </blockquote>
            <blockquote className="border-l-4 border-brand-gold-400 pl-5 text-lg">
              <strong>This is a builder&apos;s tool.</strong> TracItAI is in early access. The core pipeline works. Rough
              edges exist. If you want a finished product, wait. If you want a serious self-coaching tool that improves
              every round, you&apos;re in the right place.
            </blockquote>
          </div>
        </section>

        <section id="waitlist" className="mx-auto max-w-xl scroll-mt-16 px-4 py-16">
          <h2 className="text-3xl font-bold">Get early access</h2>
          <p className="mt-3 text-brand-slate-500">
            We&apos;re opening TracItAI to a small group of golfers. Join the waitlist and we&apos;ll reach out when
            your spot is ready.
          </p>
          <div className="mt-6">
            <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-brand-slate-100" />}>
              <WaitlistForm messageLabel="What are you hoping to improve? (optional)" />
            </Suspense>
          </div>
        </section>
      </main>

      <footer className="border-t border-brand-slate-100 py-8 text-center text-sm text-brand-slate-500 dark:border-brand-slate-700">
        <p>
          TracItAI © 2026 ·{' '}
          <Link to="/privacy" className="hover:underline">
            Privacy Policy
          </Link>{' '}
          ·{' '}
          <Link to="/terms" className="hover:underline">
            Terms of Service
          </Link>
        </p>
        <p className="mt-1">Built by a golfer, for golfers.</p>
      </footer>
    </div>
  )
}
