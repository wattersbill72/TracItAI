import { BrowserRouter } from 'react-router-dom'
import AppRoutes from '@/router'
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap'

export default function App() {
  useAuthBootstrap()
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
