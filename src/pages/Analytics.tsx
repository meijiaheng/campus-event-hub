import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { EventItem, EventStat } from '../lib/types'
import { useAuth } from '../context/Auth'
import { EmptyState, Kpi, Spinner } from '../components/ui'
import { cn, fmtDate } from '../lib/utils'

export default function Analytics() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventItem[]>([])
  const [stats, setStats] = useState<Record<string, EventStat>>({})
  const [regs, setRegs] = useState<Array<{ created_at: string; status: string; event_id: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    ;(async () => {
      let q = supabase.from('events').select('*, categories(*)').order('start_at')
      if (profile.role !== 'admin') q = q.eq('organizer_id', profile.id)
      const { data: ev } = await q
      const list = (ev as EventItem[]) || []
      setEvents(list)
      if (!list.length) {
        setLoading(false)
        return
      }
      const ids = list.map((e) => e.id)
      const [{ data: st }, { data: rs }] = await Promise.all([
        supabase.rpc('event_stats', { p_event_ids: ids }),
        supabase.from('registrations').select('created_at,status,event_id').in('event_id', ids).neq('status', 'cancelled'),
      ])
      const map: Record<string, EventStat> = {}
      ;((st as EventStat[]) || []).forEach((s) => (map[s.event_id] = s))
      setStats(map)
      setRegs((rs as any[]) || [])
      setLoading(false)
    })()
  }, [profile])

  const totals = useMemo(() => {
    const signup = events.reduce((s, e) => s + (stats[e.id]?.signup_count || 0), 0)
    const checkin = events.reduce((s, e) => s + (stats[e.id]?.checkin_count || 0), 0)
    const capacity = events.reduce((s, e) => s + e.capacity, 0)
    return { signup, checkin, capacity, rate: signup ? Math.round((checkin / signup) * 100) : 0 }
  }, [events, stats])

  const byCategory = useMemo(() => {
    const map = new Map<string, { name: string; emoji: string; value: number }>()
    events.forEach((e) => {
      const key = e.categories?.name || '其他'
      const prev = map.get(key)
      const value = (prev?.value || 0) + (stats[e.id]?.signup_count || 0)
      map.set(key, { name: key, emoji: e.categories?.emoji || '🎪', value })
    })
    return [...map.values()].sort((a, b) => b.value - a.value)
  }, [events, stats])

  const topEvents = useMemo(
    () =>
      [...events]
        .sort((a, b) => (stats[b.id]?.signup_count || 0) - (stats[a.id]?.signup_count || 0))
        .slice(0, 5)
        .map((e) => ({ event: e, stat: stats[e.id] })),
    [events, stats],
  )

  const trend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - (6 - i))
      return d
    })
    return days.map((d) => {
      const next = new Date(d)
      next.setDate(d.getDate() + 1)
      const count = regs.filter((r) => {
        const t = new Date(r.created_at).getTime()
        return t >= d.getTime() && t < next.getTime()
      }).length
      return { label: `${d.getMonth() + 1}/${d.getDate()}`, count }
    })
  }, [regs])

  if (loading) return <Spinner label="正在汇总统计数据…" />
  if (!events.length)
    return <EmptyState icon="📊" title="还没有数据" desc="发布活动并收到报名后，这里会实时呈现报名、核销与分类分布。" action={<Link to="/manage/new" className="btn-primary">去发布活动</Link>} />

  const maxCat = Math.max(1, ...byCategory.map((c) => c.value))
  const maxTrend = Math.max(1, ...trend.map((t) => t.count))

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold">数据看板</h1>
          <p className="mt-1 text-sm text-slate-500">报名、核销、分类偏好与近 7 天趋势实时汇总</p>
        </div>
        <Link to="/manage" className="btn-ghost ml-auto">← 返回活动管理</Link>
      </section>

      <div className="grid gap-4 sm:grid-cols-4">
        <Kpi label="活动总数" value={events.length} suffix="场" hint={`总名额 ${totals.capacity}`} />
        <Kpi label="报名人次" value={totals.signup} suffix="人" tone="emerald" />
        <Kpi label="实到核销" value={totals.checkin} suffix="人" tone="amber" />
        <Kpi label="平均核销率" value={totals.rate} suffix="%" tone="rose" hint="实到 / 报名" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-sm font-bold text-slate-700">分类报名分布</h2>
          <div className="mt-4 space-y-3">
            {byCategory.map((c) => (
              <div key={c.name}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-600">{c.emoji} {c.name}</span>
                  <span className="font-semibold text-slate-700">{c.value}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-700"
                    style={{ width: `${(c.value / maxCat) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-sm font-bold text-slate-700">近 7 天报名趋势</h2>
          <div className="mt-6 flex h-40 items-end gap-2">
            {trend.map((t) => (
              <div key={t.label} className="group flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[11px] font-medium text-slate-500 opacity-0 transition group-hover:opacity-100">{t.count}</span>
                <div
                  className={cn('w-full rounded-t-lg bg-gradient-to-t transition-all duration-500', t.count ? 'from-indigo-200 to-indigo-500' : 'from-slate-100 to-slate-200')}
                  style={{ height: `${Math.max(4, (t.count / maxTrend) * 130)}px` }}
                />
                <span className="text-[11px] text-slate-400">{t.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card p-6">
        <h2 className="text-sm font-bold text-slate-700">活动热度 TOP 5</h2>
        <div className="mt-4 space-y-4">
          {topEvents.map(({ event, stat }) => {
            const signup = stat?.signup_count || 0
            const checkin = stat?.checkin_count || 0
            const max = Math.max(1, ...topEvents.map((t) => t.stat?.signup_count || 0))
            return (
              <div key={event.id}>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700">{event.cover_emoji} {event.title}</span>
                  <span className="text-slate-500">报名 {signup} · 核销 {checkin} · {fmtDate(event.start_at)}</span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-indigo-600" style={{ width: `${(signup / max) * 100}%` }} />
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500" style={{ width: `${(checkin / max) * 100}%` }} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex gap-4 text-[11px] text-slate-400">
          <span className="flex items-center gap-1"><i className="h-2 w-4 rounded-full bg-indigo-500" /> 报名人数</span>
          <span className="flex items-center gap-1"><i className="h-2 w-4 rounded-full bg-emerald-500" /> 实际核销</span>
        </div>
      </section>
    </div>
  )
}