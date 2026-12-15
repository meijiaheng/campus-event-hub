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
            className={cn(
              'animate-pop rounded-xl px-4 py-3 text-sm font-medium shadow-lg backdrop-blur',
              item.kind === 'success' && 'bg-emerald-600/95 text-white',
              item.kind === 'error' && 'bg-rose-600/95 text-white',
              item.kind === 'info' && 'bg-slate-900/95 text-white',
            )}
          >
            {item.text}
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
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-slate-500">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
      {label}
    </div>
  )
}

export function EmptyState({ icon = '🗂️', title, desc, action }: { icon?: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-14 text-center">
      <div className="text-4xl">{icon}</div>
      <p className="text-base font-semibold text-slate-700">{title}</p>
      {desc && <p className="max-w-md text-sm text-slate-500">{desc}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Progress({ value, total, tone = 'indigo' }: { value: number; total: number; tone?: 'indigo' | 'amber' | 'emerald' }) {
  const percent = total ? Math.min(100, Math.round((value / total) * 100)) : 0
  return (
    <div className="w-full">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            tone === 'indigo' && 'bg-gradient-to-r from-indigo-500 to-violet-500',
            tone === 'amber' && 'bg-gradient-to-r from-amber-400 to-orange-500',
            tone === 'emerald' && 'bg-gradient-to-r from-emerald-400 to-teal-500',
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
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className={cn('relative z-10 w-full animate-pop overflow-hidden rounded-2xl bg-white shadow-2xl', width)}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold">{title}</h3>
          <button className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function Avatar({ name, size = 36, tone = 'indigo' }: { name?: string; size?: number; tone?: string }) {
  const initial = (name || '同').trim().slice(0, 1).toUpperCase()
  const palette: Record<string, string> = {
    indigo: 'bg-gradient-to-br from-indigo-500 to-violet-500',
    emerald: 'bg-gradient-to-br from-emerald-500 to-teal-500',
    amber: 'bg-gradient-to-br from-amber-400 to-orange-500',
    rose: 'bg-gradient-to-br from-rose-400 to-pink-500',
  }
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', palette[tone] || palette.indigo)}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  )
}

export function Tag({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' }) {
  const tones: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-600',
  }
  return <span className={cn('chip', tones[tone])}>{children}</span>
}

export function Kpi({ label, value, suffix, hint, tone = 'indigo' }: { label: string; value: string | number; suffix?: string; hint?: string; tone?: string }) {
  const bars: Record<string, string> = {
    indigo: 'from-indigo-500 to-violet-500',
    emerald: 'from-emerald-500 to-teal-500',
    amber: 'from-amber-400 to-orange-500',
    rose: 'from-rose-400 to-pink-500',
  }
  return (
    <div className="card relative overflow-hidden p-5">
      <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', bars[tone] || bars.indigo)} />
      <p className="text-[13px] font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight">
        {value}
        {suffix && <span className="ml-1 text-sm font-medium text-slate-400">{suffix}</span>}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}