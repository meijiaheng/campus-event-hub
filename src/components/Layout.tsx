import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../context/Auth'
import { ROLE_LABEL } from '../lib/types'
import { cn } from '../lib/utils'
import { Avatar } from './ui'
import AIConsult from './AIConsult'

const NAV = [
  { to: '/', label: '发现活动', icon: '🧭' },
  { to: '/me', label: '我的票夹', icon: '🎫' },
  { to: '/manage', label: '管理后台', icon: '📊', managerOnly: true },
]

export default function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)

  const links = NAV.filter((n) => !n.managerOnly || profile?.role === 'organizer' || profile?.role === 'admin')

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-50 border-b border-slate-200/60 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-lg shadow-lift">
              🎪
            </span>
            <span className="hidden text-[17px] font-bold tracking-tight sm:block">
              校园活动汇<span className="ml-1 text-xs font-medium text-indigo-500">EventHub</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-xl px-3.5 py-2 text-sm font-medium transition',
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}

            <button
              onClick={() => setAiOpen(true)}
              className="ml-1 flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-sky-500 px-3.5 py-2 text-sm font-semibold text-white shadow-lift transition hover:brightness-110 active:scale-[.98]"
            >
              <span className="text-base leading-none">🤖</span> AI 咨询
            </button>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {profile?.role !== 'student' && (
              <Link to="/manage/new" className="btn-primary hidden !px-3.5 !py-2 sm:inline-flex">
                <span className="text-base leading-none">＋</span> 发布活动
              </Link>
            )}

            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-sm hover:border-indigo-300"
              >
                <Avatar name={profile?.nickname} size={28} />
                <span className="hidden max-w-[7rem] truncate font-medium sm:block">{profile?.nickname || '未登录'}</span>
                <span className="text-slate-400">▾</span>
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-52 animate-pop overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-semibold">{profile?.nickname}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {profile ? ROLE_LABEL[profile.role] : ''}
                        {profile?.college ? ` · ${profile.college}` : ''}
                      </p>
                    </div>
                    <div className="my-1 h-px bg-slate-100" />
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      onClick={() => {
                        setMenuOpen(false)
                        navigate('/me')
                      }}
                    >
                      我的票夹与档案
                    </button>
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"
                      onClick={async () => {
                        setMenuOpen(false)
                        await signOut()
                        navigate('/login')
                      }}
                    >
                      退出登录
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-12">{children}</main>

      <footer className="no-print border-t border-slate-200/70 bg-white/60 py-6 text-center text-xs text-slate-400">
        校园活动汇 · 郑州工商学院《低代码开发实践》课程作品 · React + Supabase + Vercel
      </footer>

      <nav className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around py-2">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn('flex flex-col items-center gap-0.5 rounded-lg px-4 py-1 text-[11px]', isActive ? 'text-indigo-600' : 'text-slate-500')
              }
            >
              <span className="text-lg leading-none">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}

          <button
            onClick={() => setAiOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-lg px-4 py-1 text-[11px] text-violet-600"
          >
            <span className="text-lg leading-none">🤖</span>
            AI 咨询
          </button>
        </div>
      </nav>

      <AIConsult open={aiOpen} onClose={() => setAiOpen(false)} />
    </div>
  )
}