import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Category, EventItem, EventStat, Registration } from '../lib/types'
import { useAuth } from '../context/Auth'
import EventCard from '../components/EventCard'
import { EmptyState, Spinner } from '../components/ui'
import { recommend, type Suggestion } from '../lib/recommend'
import { cn } from '../lib/utils'

type Tab = 'upcoming' | 'ongoing' | 'ended'

export default function Home() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventItem[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [stats, setStats] = useState<Record<string, EventStat>>({})
  const [myRegs, setMyRegs] = useState<Registration[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [catId, setCatId] = useState<number | 'all'>('all')
  const [tab, setTab] = useState<Tab>('upcoming')
  const [sort, setSort] = useState<'time' | 'hot'>('time')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [{ data: catData }, { data: eventData }] = await Promise.all([
        supabase.from('categories').select('*').order('id'),
        supabase
          .from('events')
          .select('*, categories(*), organizer:profiles!events_organizer_id_fkey(nickname, college)')
          .eq('status', 'published')
          .order('start_at', { ascending: true }),
      ])
      if (!alive) return
      const list = (eventData as EventItem[]) || []
      setCats((catData as Category[]) || [])
      setEvents(list)
      if (list.length) {
        const { data } = await supabase.rpc('event_stats', { p_event_ids: list.map((e) => e.id) })
        const map: Record<string, EventStat> = {}
        ;((data as EventStat[]) || []).forEach((s) => (map[s.event_id] = s))
        if (alive) setStats(map)
      }
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!profile) {
      setMyRegs([])
      return
    }
    supabase
      .from('registrations')
      .select('*, events(*, categories(*))')
      .eq('user_id', profile.id)
      .then(({ data }) => setMyRegs((data as Registration[]) || []))
  }, [profile])

  const joinedIds = useMemo(
    () => new Set(myRegs.filter((r) => r.status !== 'cancelled').map((r) => r.event_id)),
    [myRegs],
  )

  const suggestions: Suggestion[] = useMemo(() => {
    if (!profile) return []
    return recommend(events, myRegs, profile.interests || [], stats, 3)
  }, [events, myRegs, profile, stats])

  const filtered = useMemo(() => {
    const now = Date.now()
    let list = events.filter((e) => {
      if (catId !== 'all' && e.category_id !== catId) return false
      const start = new Date(e.start_at).getTime()
      const end = new Date(e.end_at).getTime()
      if (tab === 'upcoming' && start < now) return false
      if (tab === 'ongoing' && !(start <= now && end >= now)) return false
      if (tab === 'ended' && end > now) return false
      if (keyword) {
        const text = `${e.title} ${e.venue} ${e.subtitle || ''} ${(e.tags || []).join(' ')}`.toLowerCase()
        if (!text.includes(keyword.toLowerCase())) return false
      }
      return true
    })
    if (sort === 'hot') list = [...list].sort((a, b) => (stats[b.id]?.signup_count || 0) - (stats[a.id]?.signup_count || 0))
    else list = [...list].sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())
    return list
  }, [events, catId, tab, keyword, sort, stats])

  const totals = useMemo(() => {
    const totalSignup = Object.values(stats).reduce((sum, s) => sum + (s.signup_count || 0), 0)
    const totalCheckin = Object.values(stats).reduce((sum, s) => sum + (s.checkin_count || 0), 0)
    const week = events.filter((e) => {
      const diff = new Date(e.start_at).getTime() - Date.now()
      return diff > 0 && diff < 7 * 86400000
    }).length
    return {
      events: events.length,
      week,
      signup: totalSignup,
      rate: totalSignup ? Math.round((totalCheckin / totalSignup) * 100) : 0,
    }
  }, [events, stats])

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 px-6 py-10 text-white sm:px-10 sm:py-12">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-fuchsia-300/20 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <span className="chip bg-white/15 text-white backdrop-blur">🎯 校园活动 · 一站式发布与核销</span>
            <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">
              发现校园里的每一场好活动
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80">
              线上报名领票、现场扫码核销、志愿者岗位招募，AI 根据你的兴趣为你推荐。当前有 {totals.events} 场活动在进行中。
            </p>
            <div className="mt-6 flex max-w-lg items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lg">
              <span className="pl-3 text-slate-400">🔍</span>
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索活动名称、场地或标签…"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-slate-400"
              />
              <button className="btn-primary !rounded-xl !px-4 !py-2">搜索</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ['本周场次', totals.week, '场'],
              ['累计报名', totals.signup, '人次'],
              ['平均核销率', totals.rate, '%'],
              ['在线活动', totals.events, '个'],
            ].map(([label, value, unit]) => (
              <div key={label as string} className="rounded-2xl bg-white/10 p-4 backdrop-blur">
                <p className="text-xs text-white/70">{label}</p>
                <p className="mt-1 text-2xl font-bold">
                  {value as number}
                  <span className="ml-0.5 text-xs font-medium text-white/70">{unit}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI 推荐 */}
      {profile && suggestions.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-lg font-bold">🧠 为你推荐</h2>
              <p className="text-xs text-slate-500">
                基于你的兴趣标签「{(profile.interests || []).slice(0, 4).join('、') || '未设置'}」与历史报名，AI 实时计算匹配度
              </p>
            </div>
            <Link to="/me" className="text-xs font-medium text-indigo-600 hover:underline">
              调整兴趣 →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((s) => (
              <EventCard key={s.event.id} event={s.event} stat={stats[s.event.id]} suggestion={s} joined={joinedIds.has(s.event.id)} />
            ))}
          </div>
        </section>
      )}

      {/* 筛选 */}
      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1">
            {([
              ['upcoming', '即将开始'],
              ['ongoing', '进行中'],
              ['ended', '已结束'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn('rounded-lg px-3.5 py-1.5 text-sm font-medium transition', tab === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500')}
              >
                {label}
              </button>
            ))}
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as 'time' | 'hot')} className="input !w-auto !py-2">
            <option value="time">按时间排序</option>
            <option value="hot">按热度排序</option>
          </select>
          <span className="ml-auto text-xs text-slate-400">共 {filtered.length} 场</span>
        </div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1 scroll-hide">
          <button
            onClick={() => setCatId('all')}
            className={cn('chip shrink-0 border px-3 py-1.5', catId === 'all' ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600')}
          >
            全部活动
          </button>
          {cats.map((c) => (
            <button
              key={c.id}
              onClick={() => setCatId(c.id)}
              className={cn('chip shrink-0 border px-3 py-1.5', catId === c.id ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600')}
            >
              {c.emoji} {c.name}
            </button>
          ))}
        </div>

        {loading ? (
          <Spinner label="正在加载活动…" />
        ) : filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((e) => (
              <EventCard key={e.id} event={e} stat={stats[e.id]} joined={joinedIds.has(e.id)} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon="🔍"
            title="没有找到符合条件的活动"
            desc="换个关键词或分类试试，也可以稍后再来看看新活动。"
          />
        )}
      </section>
    </div>
  )
}