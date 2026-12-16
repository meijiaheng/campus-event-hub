import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../context/Auth'
import { ROLE_LABEL } from '../lib/types'
import { cn } from '../lib/utils'
import { Avatar } from './ui'
import AIConsult from './AIConsult'
import GuestGate from './GuestGate'

const NAV = [
  { to: '/', label: '发现活动', icon: '🧭' },
  { to: '/me', label: '我的票夹', icon: '🎫' },
  { to: '/manage', label: '管理后台', icon: '📊', managerOnly: true },
]

function Spark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9L12 3.5z"
        fill="currentColor"
        opacity=".95"
      />
      <path d="M18.6 15.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4z" fill="currentColor" opacity=".55" />
    </svg>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)

  const links = NAV.filter((n) => !n.managerOnly || profile?.role === 'organizer' || profile?.role === 'admin')

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-50 border-b border-line/80 bg-white/75 backdrop-blur-2xl">
        <div className="mx-auto flex h-[60px] w-full max-w-[1180px] items-center gap-5 px-4 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ink text-[15px] shadow-[0_1px_2px_rgba(11,18,32,.25),inset_0_1px_0_rgba(255,255,255,.14)] transition-transform duration-300 group-hover:-rotate-6">
              🎪
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="text-[15.5px] font-semibold tracking-tight text-ink">校园活动汇</span>
              <span className="hidden text-[10.5px] font-medium uppercase tracking-[0.16em] text-slate-400 sm:block">
                EventHub
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors duration-200',
                    isActive
                      ? 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100'
                      : 'text-slate-500 hover:bg-slate-900/[.04] hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}

            <button
              onClick={() => setAiOpen(true)}
              className="ml-1.5 flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(11,18,32,.2),0_10px_20px_-12px_rgba(79,70,229,.7)] transition hover:bg-deep active:translate-y-px"
            >
              <Spark className="h-3.5 w-3.5 text-brand-300" /> AI 咨询
            </button>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {profile && profile.role !== 'student' && (
              <Link to="/manage/new" className="btn-primary hidden !h-9 !px-3.5 sm:inline-flex">
                <span className="text-[15px] leading-none">＋</span> 发布活动
              </Link>
            )}

            {profile ? (
              <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-line bg-white py-1 pl-1 pr-2.5 text-[13px] transition hover:border-slate-300 hover:shadow-soft"
              >
                <Avatar name={profile?.nickname} size={26} />
                <span className="hidden max-w-[7rem] truncate font-medium sm:block">{profile?.nickname || '未登录'}</span>
                <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-slate-400" aria-hidden>
                  <path d="M2 4.5L6 8.5l4-4" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                </svg>
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-56 animate-pop overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(11,18,32,.4)]">
                    <div className="px-3 py-2.5">
                      <p className="truncate text-[13.5px] font-semibold">{profile?.nickname}</p>
                      <p className="mt-0.5 text-[11.5px] text-slate-500">
                        {profile ? ROLE_LABEL[profile.role] : ''}
                        {profile?.college ? ` · ${profile.college}` : ''}
                      </p>
                    </div>
                    <div className="my-1 h-px bg-line" />
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-[13px] text-slate-700 transition hover:bg-slate-900/[.04]"
                      onClick={() => {
                        setMenuOpen(false)
                        navigate('/me')
                      }}
                    >
                      我的票夹与档案
                    </button>
                    <button
                      className="w-full rounded-lg px-3 py-2 text-left text-[13px] text-rose-600 transition hover:bg-rose-50"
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
            ) : (
              <Link to="/login" className="btn-primary !h-9 !px-4">
                登录 / 注册
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-28 pt-7 sm:px-6 md:pb-14">{children}</main>

      <footer className="no-print border-t border-line/80 bg-white/50">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col items-center justify-between gap-2 px-4 py-5 text-[11.5px] text-slate-400 sm:flex-row sm:px-6">
          <p>校园活动汇 · 郑州工商学院《低代码开发实践》课程作品</p>
          <p className="flex items-center gap-2">
            <span>React</span>
            <span className="text-slate-300">/</span>
            <span>Supabase</span>
            <span className="text-slate-300">/</span>
            <span>Vercel</span>
          </p>
        </div>
      </footer>

      <nav className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white/90 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-around px-2 pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium transition-colors',
                  isActive ? 'text-brand-700' : 'text-slate-400',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn('absolute -top-1.5 h-0.5 w-6 rounded-full transition-all', isActive ? 'bg-brand-600' : 'bg-transparent')} />
                  <span className="text-[17px] leading-none">{item.icon}</span>
                  {item.label}
                </>
              )}
            </NavLink>
          ))}

          <button
            onClick={() => setAiOpen(true)}
            className="flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium text-brand-700"
          >
            <Spark className="h-[17px] w-[17px] text-brand-600" />
            AI 咨询
          </button>
        </div>
      </nav>

      <AIConsult open={aiOpen} onClose={() => setAiOpen(false)} />

      {!profile && <GuestGate />}
    </div>
  )
}