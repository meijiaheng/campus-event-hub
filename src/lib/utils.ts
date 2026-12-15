import { EVENT_THEMES } from './types'

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

const WEEK = ['日', '一', '二', '三', '四', '五', '六']

export function parseDate(v: string | Date) {
  return v instanceof Date ? v : new Date(v)
}

export function fmtDate(v: string | Date) {
  const d = parseDate(v)
  return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}`
}

export function fmtTime(v: string | Date) {
  const d = parseDate(v)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function fmtRange(start: string, end: string) {
  const s = parseDate(start)
  const e = parseDate(end)
  const sameDay = s.toDateString() === e.toDateString()
  return sameDay
    ? `${fmtDate(s)} ${fmtTime(s)} - ${fmtTime(e)}`
    : `${fmtDate(s)} ${fmtTime(s)} → ${fmtDate(e)} ${fmtTime(e)}`
}

export function fmtDateTime(v: string | Date) {
  const d = parseDate(v)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${fmtTime(d)}`
}

/** 距离截止还有多久，用于报名卡片倒计时 */
export function countdown(deadline: string) {
  const diff = parseDate(deadline).getTime() - Date.now()
  if (diff <= 0) return '已截止'
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `还剩 ${mins} 分钟`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `还剩 ${hours} 小时`
  const days = Math.floor(hours / 24)
  if (days <= 7) return `还剩 ${days} 天`
  return `${fmtDate(deadline)} 截止`
}

export function themeClass(theme: string | null | undefined) {
  return EVENT_THEMES[theme || 'indigo'] || EVENT_THEMES.indigo
}

/** datetime-local 控件需要本地时区的 yyyy-MM-ddTHH:mm */
export function toLocalInput(v?: string | null) {
  if (!v) return ''
  const d = parseDate(v)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInput(v: string) {
  if (!v) return new Date().toISOString()
  return new Date(v).toISOString()
}

export function pct(a: number, b: number) {
  if (!b) return 0
  return Math.min(100, Math.round((a / b) * 100))
}

export function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const escape = (val: unknown) => {
    const s = val === null || val === undefined ? '' : String(val)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}

export function statusMeta(status: string, deadline?: string, full?: boolean) {
  if (status === 'draft') return { text: '草稿', tone: 'bg-slate-100 text-slate-600' }
  if (status === 'cancelled') return { text: '已取消', tone: 'bg-rose-50 text-rose-600' }
  if (status === 'closed') return { text: '已结束', tone: 'bg-slate-100 text-slate-500' }
  if (full) return { text: '名额已满', tone: 'bg-amber-50 text-amber-700' }
  if (deadline && parseDate(deadline).getTime() < Date.now()) return { text: '报名截止', tone: 'bg-slate-100 text-slate-500' }
  return { text: '报名中', tone: 'bg-emerald-50 text-emerald-700' }
}