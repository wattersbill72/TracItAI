import { Outlet } from 'react-router-dom'

/** Admin routes share the app sidebar (ADMIN section); this layout is a pass-through. */
export default function AdminShell() {
  return <Outlet />
}
