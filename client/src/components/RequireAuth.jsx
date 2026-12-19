import { LoaderCircle } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider.jsx'

export function RequireAuth({ adminOnly = false }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div className="grid min-h-screen place-items-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300"><div className="flex items-center gap-3 text-sm font-medium"><LoaderCircle className="animate-spin" size={19} /> Restoring your secure sessionâ€¦</div></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (adminOnly && user.role !== 'admin') return <Navigate to="/student" replace />
  if (!adminOnly && user.role === 'admin' && location.pathname === '/student') return <Navigate to="/admin" replace />
  return <Outlet />
}
