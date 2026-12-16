import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, readError } from '../lib/supabase'
import type { EventItem, EventStat } from '../lib/types'
import { useAuth } from '../context/Auth'
import { EmptyState, Kpi, Progress, Spinner, useToast } from '../components/ui'
import { cn, fmtDate, fmtTime, statusMeta } from '../lib/utils'

export default function Manage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [events, setEvents] = useState<EventItem[]>([])
  const [stats, setStats] = useState<Record<string, EventStat>>({})
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!profile) return
    let query = supabase
      .from('events')
      .select('*, categories(*), organizer:profiles!events_organizer_id_fkey(nickname)')
      .order('created_at', { ascending: false })
    if (profile.role !== 'admin') query = query.eq('organizer_id', profile.id)
    const { data, error } = await query
    if (error) {
      toast(readError(error), 'error')
      setLoading(false)
      return
    }
    const list = (data as EventItem[]) || []
    setEvents(list)
    if (list.length) {
      const { data: st } = await supabase.rpc('event_stats', { p_event_ids: list.map((e) => e.id) })
      const map: Record<string, EventStat> = {}
      ;((st as EventStat[]) || []).forEach((s) => (map[s.event_id] = s))
      setStats(map)
    }
    setLoading(false)
  }, [profile, toast])

  useEffect(() => {
    void load()
  }, [load])

  async function setStatus(event: EventItem, status: 'published' | 'closed' | 'cancelled') {
    const { error } = await supabase.from('events').update({ status }).eq('id', event.id)
    if (error) return toast(readError(error), 'error')
    toast(status === 'published' ? '活动已上线，学生现在可以报名' : '活动状态已更新', 'success')
    await load()
  }

  const totals = useMemo(() => {
    const ids = events.map((e) => e.id)
    const signup = ids.reduce((s, id) => s + (stats[id]?.signup_count || 0), 0)
    const checkin = ids.reduce((s, id) => s + (stats[id]?.checkin_count || 0), 0)
    return {
      count: events.length,
      published: events.filter((e) => e.status === 'published').length,
      signup,
      checkin,
      rate: signup ? Math.round((checkin / signup) * 100) : 0,
    }
  }, [events, stats])

  if (loading) return <Spinner label="正在加载活动管理数据…" />

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end gap-3">
        <div>
          <span className="kicker">Backoffice</span>
          <h1 className="mt-2.5 text-[22px] font-semibold tracking-tight">活动管理后台</h1>
          <p className="muted mt-1.5">
            {profile?.role === 'admin' ? '管理员视角：可见全部活动' : '主办方视角：管理自己发布的活动、核销与数据'}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Link to="/checkin" className="btn-ghost !h-9">📲 核销台</Link>
          <Link to="/manage/analytics" className="btn-ghost !h-9">📊 数据看板</Link>
          <Link to="/manage/new" className="btn-primary !h-9">＋ 新建活动</Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-4">
        <Kpi label="活动总数" value={totals.count} suffix="场" hint={`已上线 ${totals.published} 场`} />
        <Kpi label="累计报名" value={totals.signup} suffix="人次" tone="emerald" />
        <Kpi label="累计核销" value={totals.checkin} suffix="人次" tone="amber" />
        <Kpi label="整体核销率" value={totals.rate} suffix="%" tone="rose" hint="核销数 / 报名数" />
      </div>

      {events.length ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-line bg-mist/70">
                <tr>
                  <th className="table-th">活动</th>
                  <th className="table-th">状态</th>
                  <th className="table-th">时间</th>
                  <th className="table-th">报名进度</th>
                  <th className="table-th">核销率</th>
                  <th className="table-th text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {events.map((e) => {
                  const st = stats[e.id]
                  const meta = statusMeta(e.status, e.signup_deadline, (st?.signup_count || 0) >= e.capacity)
                  return (
                    <tr key={e.id} className="group transition-colors hover:bg-mist/60">
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-mist/60 text-[16px]">{e.cover_emoji}</span>
                          <div className="min-w-0">
                            <Link to={`/events/${e.id}`} className="block max-w-[220px] truncate text-[13px] font-semibold text-ink hover:text-brand-700">{e.title}</Link>
                            <p className="mt-0.5 truncate text-[11px] text-slate-400">{e.categories?.emoji} {e.categories?.name} · {e.venue}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td"><span className={cn('chip', meta.tone)}>{meta.text}</span></td>
                      <td className="table-td whitespace-nowrap text-[11.5px] text-slate-500">
                        {fmtDate(e.start_at)}<br />{fmtTime(e.start_at)} 开始
                      </td>
                      <td className="table-td w-40">
                        <p className="num mb-1.5 text-[11px] text-slate-500">{st?.signup_count || 0} / {e.capacity}</p>
                        <Progress value={st?.signup_count || 0} total={e.capacity} />
                      </td>
                      <td className="table-td">
                        <span className={cn('num font-semibold', (st?.checkin_rate || 0) >= 60 ? 'text-emerald-600' : 'text-slate-600')}>
                          {st?.checkin_rate || 0}%
                        </span>
                        <span className="num ml-1 text-[11px] text-slate-400">({st?.checkin_count || 0})</span>
                      </td>
                      <td className="table-td">
                        <div className="flex justify-end gap-1.5">
                          {e.status === 'draft' && (
                            <button className="btn-soft !h-7 !px-2.5 !text-[11.5px]" onClick={() => setStatus(e, 'published')}>发布</button>
                          )}
                          {e.status === 'published' && (
                            <button className="btn-ghost !h-7 !px-2.5 !text-[11.5px]" onClick={() => setStatus(e, 'closed')}>结束</button>
                          )}
                          <Link to={`/checkin?event=${e.id}`} className="btn-ghost !h-7 !px-2.5 !text-[11.5px]">核销</Link>
                          <Link to={`/manage/${e.id}`} className="btn-ghost !h-7 !px-2.5 !text-[11.5px]">编辑</Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          icon="📣"
          title="还没有发布过活动"
          desc="新建一场活动，填写时间地点与名额，发布后学生即可在线报名领票。"
          action={<Link to="/manage/new" className="btn-primary">创建第一场活动</Link>}
        />
      )}
    </div>
  )
}