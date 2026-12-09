import { BrowserRouter } from 'react-router-dom'
import AppRoutes from '@/router'
import ErrorBoundary from '@/components/ErrorBoundary'
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap'

export default function App() {
  useAuthBootstrap()
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <AppRoutes />
      </ErrorBoundary>
    </BrowserRouter>
  )
}
