import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { cn } from '../lib/utils'

/* ---------------- Toast ---------------- */
type ToastKind = 'success' | 'error' | 'info'
interface ToastItem { id: number; text: string; kind: ToastKind }
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const push = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random()
    setItems((prev) => [...prev, { id, text, kind }])
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 3600)
  }, [])

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-[80] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex animate-pop items-start gap-2.5 rounded-2xl border border-line bg-white/95 px-4 py-3 text-[13px] font-medium text-ink shadow-[0_18px_50px_-20px_rgba(11,18,32,.45)] backdrop-blur-xl"
          >
            <span
              className={cn(
                'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                item.kind === 'success' && 'bg-emerald-500',
                item.kind === 'error' && 'bg-rose-500',
                item.kind === 'info' && 'bg-brand-500',
              )}
            />
            <span className="leading-relaxed">{item.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)

/* ---------------- 基础展示组件 ---------------- */
export function Spinner({ label = '加载中…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-[12.5px] text-slate-500">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-brand-600" />
      {label}
    </div>
  )
}

export function EmptyState({ icon = '🗂️', title, desc, action }: { icon?: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 px-6 py-14 text-center">
      <div className="mb-1 grid h-12 w-12 place-items-center rounded-2xl border border-line bg-white text-[22px] shadow-soft">{icon}</div>
      <p className="text-[14.5px] font-semibold tracking-tight text-ink">{title}</p>
      {desc && <p className="max-w-md text-[12.5px] leading-relaxed text-slate-500">{desc}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Progress({ value, total, tone = 'indigo' }: { value: number; total: number; tone?: 'indigo' | 'amber' | 'emerald' }) {
  const percent = total ? Math.min(100, Math.round((value / total) * 100)) : 0
  return (
    <div className="w-full">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/[.06]">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            tone === 'indigo' && 'bg-brand-600',
            tone === 'amber' && 'bg-amber-500',
            tone === 'emerald' && 'bg-emerald-500',
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

export function Modal({ open, title, onClose, children, width = 'max-w-lg' }: { open: boolean; title: string; onClose: () => void; children: ReactNode; width?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    if (open) document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]" onClick={onClose} />
      <div className={cn('relative z-10 w-full animate-pop overflow-hidden rounded-3xl border border-white/60 bg-white shadow-[0_40px_90px_-30px_rgba(11,18,32,.55)]', width)}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
          <button
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-900/[.05] hover:text-ink"
            onClick={onClose}
            aria-label="关闭"
          >
            ✕
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  )
}

export function Avatar({ name, size = 36, tone = 'indigo' }: { name?: string; size?: number; tone?: string }) {
  const initial = (name || '同').trim().slice(0, 1).toUpperCase()
  const palette: Record<string, string> = {
    indigo: 'bg-gradient-to-br from-brand-500 to-brand-700',
    emerald: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    amber: 'bg-gradient-to-br from-amber-400 to-orange-500',
    rose: 'bg-gradient-to-br from-rose-400 to-pink-500',
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-inset ring-white/25',
        palette[tone] || palette.indigo,
      )}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  )
}

export function Tag({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' }) {
  const tones: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-brand-50 text-brand-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-600',
  }
  return <span className={cn('chip', tones[tone])}>{children}</span>
}

export function Kpi({ label, value, suffix, hint, tone = 'indigo' }: { label: string; value: string | number; suffix?: string; hint?: string; tone?: string }) {
  const dots: Record<string, string> = {
    indigo: 'bg-brand-500',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
  }
  return (
    <div className="card group relative overflow-hidden p-5 transition-colors hover:border-brand-200">
      <div className="flex items-center gap-2">
        <span className={cn('h-1.5 w-1.5 rounded-full', dots[tone] || dots.indigo)} />
        <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-slate-400">{label}</p>
      </div>
      <p className="num mt-2.5 text-[26px] font-semibold leading-none tracking-tight text-ink">
        {value}
        {suffix && <span className="ml-1 text-[12px] font-medium text-slate-400">{suffix}</span>}
      </p>
      {hint && <p className="mt-1.5 text-[11.5px] text-slate-400">{hint}</p>}
    </div>
  )
}