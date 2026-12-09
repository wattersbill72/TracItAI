import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import LandingPage from '@/app/landing/LandingPage'
import TitleManager from '@/components/TitleManager'
import AppShell from '@/components/layout/AppShell'
import AdminShell from '@/components/layout/AdminShell'
import PublicShell from '@/components/layout/PublicShell'
import { AdminRoute, ProtectedRoute } from '@/components/auth/RouteGuards'
import PageSkeleton from '@/components/PageSkeleton'

// Every page except the landing page and login loads on demand, keeping the first download small.
const LoginPage = lazy(() => import('@/app/auth/LoginPage'))
const WaitlistPage = lazy(() => import('@/app/auth/WaitlistPage'))
const InvitePage = lazy(() => import('@/app/auth/InvitePage'))
const ForgotPasswordPage = lazy(() => import('@/app/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/app/auth/ResetPasswordPage'))
const DashboardPage = lazy(() => import('@/app/dashboard/DashboardPage'))
const SettingsPage = lazy(() => import('@/app/settings/SettingsPage'))
const AdminPage = lazy(() => import('@/app/admin/AdminPage'))
const AdminUsersPage = lazy(() => import('@/app/admin/AdminUsersPage'))
const AdminWaitlistPage = lazy(() => import('@/app/admin/AdminWaitlistPage'))
const AdminInvitesPage = lazy(() => import('@/app/admin/AdminInvitesPage'))
const AdminTelemetryPage = lazy(() => import('@/app/admin/AdminTelemetryPage'))
const ComponentsPage = lazy(() => import('@/app/dev/ComponentsPage'))
const NewRoundPage = lazy(() => import('@/app/rounds/NewRoundPage'))
const EnterShotsPage = lazy(() => import('@/app/rounds/EnterShotsPage'))
const RoundPage = lazy(() => import('@/app/rounds/RoundPage'))
const ImportPage = lazy(() => import('@/app/import/ImportPage'))
const HolePage = lazy(() => import('@/app/rounds/HolePage'))
const ShotPage = lazy(() => import('@/app/shots/ShotPage'))
const CourseLibraryPage = lazy(() => import('@/app/courses/CourseLibraryPage'))
const CourseDetailPage = lazy(() => import('@/app/courses/CourseDetailPage'))
const CourseSetupPage = lazy(() => import('@/app/courses/CourseSetupPage'))
const SessionsPage = lazy(() => import('@/app/sessions/SessionsPage'))
const PracticeListPage = lazy(() => import('@/app/practice/PracticeListPage'))
const PracticeSessionPage = lazy(() => import('@/app/practice/PracticeSessionPage'))
const NotFoundPage = lazy(() => import('@/app/NotFoundPage'))
const TrendsPage = lazy(() => import('@/app/trends/TrendsPage'))
const PrivacyPage = lazy(() => import('@/app/legal/PrivacyPage'))
const TermsPage = lazy(() => import('@/app/legal/TermsPage'))
const ComparePage = lazy(() => import('@/app/trends/ComparePage'))

export default function AppRoutes() {
  return (
    <>
      <TitleManager />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-6"><PageSkeleton /></div>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<PublicShell />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/waitlist" element={<WaitlistPage />} />
          <Route path="/invite/:token" element={<InvitePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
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
            <Route path="/sessions" element={<SessionsPage />} />
            <Route path="/rounds" element={<SessionsPage initialType="round" />} />
            <Route path="/range" element={<PracticeListPage type="range" />} />
            <Route path="/range/:id" element={<PracticeSessionPage />} />
            <Route path="/short-game" element={<PracticeListPage type="short_game" />} />
            <Route path="/short-game/:id" element={<PracticeSessionPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/trends" element={<TrendsPage />} />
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
      </Suspense>
    </>
  )
}
