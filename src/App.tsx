import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LandingPage from '@/app/landing/LandingPage'
import LoginPage from '@/app/auth/LoginPage'
import WaitlistPage from '@/app/auth/WaitlistPage'
import InvitePage from '@/app/auth/InvitePage'
import ForgotPasswordPage from '@/app/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/app/auth/ResetPasswordPage'
import DashboardPage from '@/app/dashboard/DashboardPage'
import AdminPage from '@/app/admin/AdminPage'
import AdminUsersPage from '@/app/admin/AdminUsersPage'
import AdminWaitlistPage from '@/app/admin/AdminWaitlistPage'
import AdminInvitesPage from '@/app/admin/AdminInvitesPage'
import AdminTelemetryPage from '@/app/admin/AdminTelemetryPage'
import SettingsPage from '@/app/settings/SettingsPage'
import ComingSoon from '@/components/ComingSoon'
import ComponentsPage from '@/app/dev/ComponentsPage'
import AppShell from '@/components/layout/AppShell'
import AdminShell from '@/components/layout/AdminShell'
import PublicShell from '@/components/layout/PublicShell'
import { AdminRoute, ProtectedRoute } from '@/components/auth/RouteGuards'
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap'

export default function App() {
  useAuthBootstrap()
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<PublicShell />}>
          <Route path="/privacy" element={<ComingSoon title="Privacy Policy" />} />
          <Route path="/terms" element={<ComingSoon title="Terms of Service" />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/waitlist" element={<WaitlistPage />} />
          <Route path="/invite/:token" element={<InvitePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route element={<AdminRoute />}>
              <Route element={<AdminShell />}>
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/admin/telemetry" element={<AdminTelemetryPage />} />
                <Route path="/admin/waitlist" element={<AdminWaitlistPage />} />
                <Route path="/admin/invites" element={<AdminInvitesPage />} />
              </Route>
            </Route>
          </Route>
        </Route>
        <Route path="/dev/components" element={<ComponentsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
