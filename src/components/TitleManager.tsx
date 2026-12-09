import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router-dom'

const TITLES: [string, string][] = [
  ['/', 'TracItAI — Golf Performance Analytics'],
  ['/login', 'Log in'],
  ['/waitlist', 'Join the waitlist'],
  ['/invite/:token', 'Create your account'],
  ['/forgot-password', 'Reset password'],
  ['/reset-password/:token', 'Choose a new password'],
  ['/privacy', 'Privacy Policy'],
  ['/terms', 'Terms of Service'],
  ['/dashboard', 'Dashboard'],
  ['/rounds', 'My Rounds'],
  ['/rounds/new', 'New Round'],
  ['/rounds/:id', 'Round'],
  ['/rounds/:id/enter', 'Enter Shots'],
  ['/rounds/:id/holes/:n', 'Hole'],
  ['/shots/:id', 'Shot'],
  ['/import', 'Import Clips'],
  ['/courses', 'My Courses'],
  ['/courses/new', 'Add Course'],
  ['/courses/:id', 'Course'],
  ['/range', 'Range Sessions'],
  ['/range/:id', 'Range Session'],
  ['/short-game', 'Short Game'],
  ['/short-game/:id', 'Short Game Session'],
  ['/sessions', 'Session History'],
  ['/compare', 'Range vs Course'],
  ['/trends', 'Trends'],
  ['/settings', 'Settings'],
  ['/admin', 'Admin'],
  ['/admin/users', 'Admin · Users'],
  ['/admin/waitlist', 'Admin · Waitlist'],
  ['/admin/invites', 'Admin · Invites'],
  ['/admin/telemetry', 'Admin · Telemetry'],
  ['/dev/components', 'Components'],
]

function titleFor(pathname: string): string {
  const hit = TITLES.find(([pattern]) => matchPath({ path: pattern, end: true }, pathname))
  return hit ? hit[1] : 'Page not found'
}

export default function TitleManager() {
  const { pathname } = useLocation()
  useEffect(() => {
    const t = titleFor(pathname)
    document.title = pathname === '/' ? t : `${t} · TracItAI`
  }, [pathname])
  return null
}
