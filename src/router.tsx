import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import LandingPage from '@/app/landing/LandingPage'
import LoginPage from '@/app/auth/LoginPage'
import WaitlistPage from '@/app/auth/WaitlistPage'
import InvitePage from '@/app/auth/InvitePage'
import ForgotPasswordPage from '@/app/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/app/auth/ResetPasswordPage'
import DashboardPage from '@/app/dashboard/DashboardPage'
import SettingsPage from '@/app/settings/SettingsPage'
import AdminPage from '@/app/admin/AdminPage'
import AdminUsersPage from '@/app/admin/AdminUsersPage'
import AdminWaitlistPage from '@/app/admin/AdminWaitlistPage'
import AdminInvitesPage from '@/app/admin/AdminInvitesPage'
import AdminTelemetryPage from '@/app/admin/AdminTelemetryPage'
import ComponentsPage from '@/app/dev/ComponentsPage'
import NewRoundPage from '@/app/rounds/NewRoundPage'
import EnterShotsPage from '@/app/rounds/EnterShotsPage'
import RoundPage from '@/app/rounds/RoundPage'
import ImportPage from '@/app/import/ImportPage'
import HolePage from '@/app/rounds/HolePage'
import ShotPage from '@/app/shots/ShotPage'
import CourseLibraryPage from '@/app/courses/CourseLibraryPage'
import CourseDetailPage from '@/app/courses/CourseDetailPage'
import CourseSetupPage from '@/app/courses/CourseSetupPage'
import PracticeListPage from '@/app/practice/PracticeListPage'
import PracticeSessionPage from '@/app/practice/PracticeSessionPage'
import NotFoundPage from '@/app/NotFoundPage'
import ComingSoon from '@/components/ComingSoon'
import TitleManager from '@/components/TitleManager'
import AppShell from '@/components/layout/AppShell'
import AdminShell from '@/components/layout/AdminShell'
import PublicShell from '@/components/layout/PublicShell'
import { AdminRoute, ProtectedRoute } from '@/components/auth/RouteGuards'
import { Skeleton } from '@/components/ui'

const TrendsPage = lazy(() => import('@/app/trends/TrendsPage'))
const ComparePage = lazy(() => import('@/app/trends/ComparePage'))

// Routes owned by later issues render a placeholder until built.
const PLACEHOLDERS: [string, string][] = [
  ['/rounds', 'My Rounds'],
]

export default function AppRoutes() {
  return (
    <>
      <TitleManager />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<PublicShell />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/waitlist" element={<WaitlistPage />} />
          <Route path="/invite/:token" element={<InvitePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<ComingSoon title="Privacy Policy" />} />
          <Route path="/terms" element={<ComingSoon title="Terms of Service" />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/rounds/new" element={<NewRoundPage />} />
            <Route path="/rounds/:id/enter" element={<EnterShotsPage />} />
            <Route path="/rounds/:id" element={<RoundPage />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/rounds/:id/holes/:n" element={<HolePage />} />
            <Route path="/shots/:id" element={<ShotPage />} />
            <Route path="/courses" element={<CourseLibraryPage />} />
            <Route path="/courses/new" element={<CourseSetupPage />} />
            <Route path="/courses/:id" element={<CourseDetailPage />} />
            <Route path="/range" element={<PracticeListPage type="range" />} />
            <Route path="/range/:id" element={<PracticeSessionPage />} />
            <Route path="/short-game" element={<PracticeListPage type="short_game" />} />
            <Route path="/short-game/:id" element={<PracticeSessionPage />} />
            <Route path="/compare" element={<Suspense fallback={<Skeleton className="h-64" />}><ComparePage /></Suspense>} />
            <Route path="/trends" element={<Suspense fallback={<Skeleton className="h-64" />}><TrendsPage /></Suspense>} />
            {PLACEHOLDERS.map(([path, title]) => (
              <Route key={path} path={path} element={<ComingSoon title={title} />} />
            ))}
            <Route element={<AdminRoute />}>
              <Route element={<AdminShell />}>
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/admin/waitlist" element={<AdminWaitlistPage />} />
                <Route path="/admin/invites" element={<AdminInvitesPage />} />
                <Route path="/admin/telemetry" element={<AdminTelemetryPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="/dev/components" element={<ComponentsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
