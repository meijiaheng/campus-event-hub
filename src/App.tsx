import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider, useAuth } from './context/Auth'
import { Spinner, ToastProvider } from './components/ui'
import { isConfigured } from './lib/supabase'
import Home from './pages/Home'
import Login from './pages/Login'
import EventDetail from './pages/EventDetail'
import Ticket from './pages/Ticket'
import MySpace from './pages/MySpace'
import Manage from './pages/Manage'
import EventForm from './pages/EventForm'
import Checkin from './pages/Checkin'
import Analytics from './pages/Analytics'

function Shell() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  )
}

function Guard({ managerOnly = false }: { managerOnly?: boolean }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner label="正在验证登录状态…" />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (managerOnly && profile && profile.role === 'student') return <Navigate to="/" replace />
  return <Outlet />
}

function EnvNotice() {
  if (isConfigured) return null
  return (
    <div className="bg-amber-500 px-4 py-2 text-center text-xs font-medium text-white">
      未检测到 Supabase 环境变量，请在 .env 中配置 VITE_SUPABASE_URL 与 VITE_SUPABASE_ANON_KEY 后重新构建
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <EnvNotice />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Shell />}>
            <Route path="/" element={<Home />} />
            <Route path="/events/:id" element={<EventDetail />} />
            <Route element={<Guard />}>
              <Route path="/me" element={<MySpace />} />
              <Route path="/tickets/:regId" element={<Ticket />} />
              <Route element={<Guard managerOnly />}>
                <Route path="/manage" element={<Manage />} />
                <Route path="/manage/new" element={<EventForm />} />
                <Route path="/manage/analytics" element={<Analytics />} />
                <Route path="/manage/:id" element={<EventForm />} />
                <Route path="/checkin" element={<Checkin />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ToastProvider>
    </AuthProvider>
  )
}