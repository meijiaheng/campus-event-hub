import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const KEY = 'ceh.guest.gate'

export default function GuestGate() {
  const location = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (location.pathname.startsWith('/login') || sessionStorage.getItem(KEY) === '1') {
      setOpen(false)
      return
    }
    const timer = setTimeout(() => setOpen(true), 700)
    return () => clearTimeout(timer)
  }, [location.pathname])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function dismiss() {
    sessionStorage.setItem(KEY, '1')
    setOpen(false)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-md" onClick={dismiss} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="登录提示"
        className="relative w-full max-w-[392px] animate-pop overflow-hidden rounded-[26px] border border-white/15 bg-slate-950/60 shadow-[0_40px_90px_-30px_rgba(2,6,23,.85)] backdrop-blur-2xl"
      >
        <div className="pointer-events-none absolute -left-12 -top-16 h-44 w-44 rounded-full bg-brand-500/45 blur-3xl" />
        <div className="pointer-events-none absolute -right-14 -bottom-14 h-44 w-44 rounded-full bg-sky-400/25 blur-3xl" />

        <div className="relative p-6 text-white">
          <button
            onClick={dismiss}
            aria-label="关闭"
            className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-white/45 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>

          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/15 text-[13px] ring-1 ring-inset ring-white/15">🎪</span>
            <span className="text-[12px] font-medium tracking-wide text-white/70">校园活动汇</span>
          </div>

          <h2 className="mt-4 text-[20px] font-semibold leading-[1.3] tracking-tight text-white">先登录，还是随便逛逛？</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-white/65">
            报名领票、AI 兴趣推荐、志愿时长累计需要登录后使用；不登录也可以先看看有哪些活动。
          </p>

          <Link
            to="/login"
            onClick={dismiss}
            className="mt-5 flex h-11 items-center justify-center rounded-xl bg-white text-[13.5px] font-semibold text-ink shadow-[0_10px_24px_-14px_rgba(255,255,255,.8)] transition hover:bg-slate-100 active:translate-y-px"
          >
            登录 / 注册
          </Link>
          <button
            onClick={dismiss}
            className="mt-2.5 flex h-11 w-full items-center justify-center rounded-xl border border-white/20 bg-white/10 text-[13px] font-medium text-white transition hover:border-white/30 hover:bg-white/[.12]"
          >
            以游客身份继续浏览
          </button>

          <p className="mt-3 text-center text-[10.5px] text-white/40">演示账号 student@campus.edu.cn · 密码 123456</p>
        </div>
      </div>
    </div>
  )
}