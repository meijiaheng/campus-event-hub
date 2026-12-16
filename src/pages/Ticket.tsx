import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'
import type { Registration } from '../lib/types'
import { EmptyState, Spinner } from '../components/ui'
import { cn, fmtDateTime, fmtRange, themeClass } from '../lib/utils'
import { useAuth } from '../context/Auth'

export default function Ticket() {
  const { regId = '' } = useParams()
  const { profile } = useAuth()
  const [reg, setReg] = useState<Registration | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ;(async () => {
      const { data } = await supabase
        .from('registrations')
        .select('*, events(*, categories(*), organizer:profiles!events_organizer_id_fkey(nickname))')
        .eq('id', regId)
        .maybeSingle()
      setReg(data as Registration)
      setLoading(false)
    })()
  }, [regId])

  if (loading) return <Spinner label="正在生成电子票…" />
  if (!reg || !reg.events) return <EmptyState icon="🎫" title="未找到该电子票" action={<Link to="/me" className="btn-ghost">回到我的票夹</Link>} />

  const event = reg.events
  const checked = reg.status === 'checked_in'
  const cancelled = reg.status === 'cancelled'

  return (
    <div className="mx-auto max-w-md animate-floatUp">
      <Link to="/me" className="no-print mb-4 inline-block text-sm text-slate-500 hover:text-brand-600">← 返回我的票夹</Link>

      <div className="overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200">
        <div className={cn('relative bg-gradient-to-br p-6 text-white', themeClass(event.cover_theme))}>
          <span className="absolute -right-2 -top-4 text-7xl opacity-25">{event.cover_emoji}</span>
          <p className="text-xs uppercase tracking-[0.2em] text-white/70">Campus Event Ticket</p>
          <h1 className="mt-2 text-xl font-bold leading-snug">{event.title}</h1>
          <p className="mt-1 text-xs text-white/80">{event.categories?.emoji} {event.categories?.name} · {event.organizer?.nickname}</p>
        </div>

        <div className="relative px-6 py-5">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[11px] text-slate-400">活动时间</p>
              <p className="mt-1 font-medium">{fmtRange(event.start_at, event.end_at)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">活动地点</p>
              <p className="mt-1 font-medium">{event.venue}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">持票人</p>
              <p className="mt-1 font-medium">{profile?.nickname || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">报名时间</p>
              <p className="mt-1 font-medium">{fmtDateTime(reg.created_at)}</p>
            </div>
          </div>

          <div className="relative my-5 border-t border-dashed border-slate-200">
            <span className="absolute -left-8 -top-2.5 h-5 w-5 rounded-full bg-mist ring-1 ring-slate-200" />
            <span className="absolute -right-8 -top-2.5 h-5 w-5 rounded-full bg-mist ring-1 ring-slate-200" />
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className={cn('rounded-2xl border-4 p-3', checked ? 'border-emerald-300' : cancelled ? 'border-slate-200 opacity-40' : 'border-brand-200')}>
              <QRCodeSVG value={`CEH|${reg.ticket_no}|${reg.event_id}`} size={168} level="M" includeMargin={false} />
            </div>
            <p className="font-mono text-[16px] font-semibold tracking-tight tracking-[0.18em] text-slate-800">{reg.ticket_no}</p>
            <p className="text-center text-xs text-slate-500">入场时请向工作人员出示此二维码，或口述上方票号核销</p>
            <span
              className={cn(
                'chip',
                checked ? 'bg-emerald-50 text-emerald-700' : cancelled ? 'bg-slate-100 text-slate-500' : 'bg-brand-50 text-brand-700',
              )}
            >
              {checked ? `已核销 · ${fmtDateTime(reg.checked_in_at!)}` : cancelled ? '已取消' : '待核销 · 有效'}
            </span>
          </div>
        </div>
      </div>

      <div className="no-print mt-4 flex gap-2">
        <button className="btn-ghost flex-1" onClick={() => window.print()}>保存 / 打印票据</button>
        <Link to={`/events/${event.id}`} className="btn-soft flex-1">活动详情</Link>
      </div>
    </div>
  )
}