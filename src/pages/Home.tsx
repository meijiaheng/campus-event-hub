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
    <div className="space-y-10">
      {/* Hero */}
      <section className="aurora relative overflow-hidden rounded-[26px] px-6 py-11 text-white shadow-[0_30px_70px_-40px_rgba(11,18,32,.65)] sm:px-11 sm:py-14">
        <div className="pointer-events-none absolute inset-0 aurora-grid opacity-70" />
        <div className="relative grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-[11.5px] font-medium text-white/85 backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              校园活动 · 发布 / 报名 / 核销 一体化
            </span>
            <h1 className="mt-5 text-[26px] font-semibold leading-[1.18] tracking-tightest sm:text-[42px] sm:leading-[1.15]">
              发现校园里的
              <br className="hidden sm:block" />
              每一场好活动
            </h1>
            <p className="mt-4 max-w-[32rem] text-[13px] leading-relaxed text-white/60 sm:text-[13.5px]">
              线上报名领票、扫码核销、志愿者招募，AI 按你的兴趣实时推荐。当前在线{' '}
              <span className="whitespace-nowrap font-medium text-white">{totals.events} 场活动</span>。
            </p>

            <form
              onSubmit={(e) => e.preventDefault()}
              className="mt-7 flex max-w-[31rem] items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[.06] p-1.5 backdrop-blur-xl transition focus-within:border-white/25 focus-within:bg-white/[.09]"
            >
              <svg viewBox="0 0 20 20" className="ml-2 h-4 w-4 shrink-0 text-white/45" aria-hidden>
                <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.6" fill="none" />
                <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索活动名称、场地或标签…"
                className="h-9 min-w-0 flex-1 bg-transparent px-1 text-[13.5px] text-white outline-none placeholder:text-white/40"
              />
              <button className="h-9 shrink-0 rounded-xl bg-white px-4 text-[13px] font-semibold text-ink transition hover:bg-slate-100 active:translate-y-px">
                搜索
              </button>
            </form>
          </div>

          {profile ? (
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/[.06] backdrop-blur-xl">
              {[
                ['本周场次', totals.week, '场'],
                ['累计报名', totals.signup, '人次'],
                ['平均核销率', totals.rate, '%'],
                ['在线活动', totals.events, '个'],
              ].map(([label, value, unit], i) => (
                <div
                  key={label as string}
                  className={cn(
                    'px-5 py-5 transition-colors hover:bg-white/[.05]',
                    i % 2 === 0 && 'border-r border-white/[.08]',
                    i < 2 && 'border-b border-white/[.08]',
                  )}
                >
                  <p className="text-[11.5px] font-medium tracking-wide text-white/50">{label}</p>
                  <p className="num mt-2 text-[26px] font-semibold leading-none text-white">
                    {value as number}
                    <span className="ml-1 text-[11.5px] font-medium text-white/45">{unit}</span>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[.07] p-6 backdrop-blur-xl">
              <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-brand-400/25 blur-3xl" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/70 ring-1 ring-inset ring-white/10">
                  <span className="h-1 w-1 rounded-full bg-amber-400" /> 游客模式
                </span>
                <h2 className="mt-3.5 text-[17px] font-semibold tracking-tight text-white">登录后，才算真正开始</h2>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/45">
                  现在可以自由浏览活动；报名、领票与个性化推荐需要先登录。
                </p>

                <ul className="mt-4 space-y-2">
                  {['一键报名，生成电子票与二维码', '按兴趣推荐，AI 帮你挑活动', '志愿岗位报名与时长累计'].map((text) => (
                    <li key={text} className="flex items-center gap-2 text-[12px] text-white/70">
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 text-brand-300" aria-hidden>
                        <path d="M3.2 8.4l3.1 3.1 6.5-6.9" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {text}
                    </li>
                  ))}
                </ul>

                <Link
                  to="/login"
                  className="mt-5 flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white text-[13px] font-semibold text-ink transition hover:bg-slate-100 active:translate-y-px"
                >
                  立即登录 / 注册
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
                    <path d="M3.5 8h9M9 4.5L12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
                <p className="mt-2.5 text-center text-[10.5px] text-white/30">演示账号 student@campus.edu.cn · 密码 123456</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* AI 推荐 */}
      {profile && suggestions.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="kicker">✦ AI Match</span>
                <h2 className="section-title">为你推荐</h2>
              </div>
              <p className="muted mt-1.5">
                基于你的兴趣「{(profile.interests || []).slice(0, 4).join('、') || '未设置'}」与历史报名，按匹配度排序
              </p>
            </div>
            <Link
              to="/me"
              className="shrink-0 text-[12.5px] font-medium text-slate-500 transition hover:text-brand-700"
            >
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
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="section-title">全部活动</h2>
            <p className="muted mt-1">按状态、分类浏览，或直接搜索关键词</p>
          </div>
          <span className="num text-[12px] text-slate-400">{filtered.length} 场结果</span>
        </div>

        <div className="card mb-4 p-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-slate-100/90 p-1">
              {([
                ['upcoming', '即将开始'],
                ['ongoing', '进行中'],
                ['ended', '已结束'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={cn(
                    'rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-200',
                    tab === key ? 'bg-white text-ink shadow-soft' : 'text-slate-500 hover:text-slate-700',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'time' | 'hot')}
                className="h-9 cursor-pointer appearance-none rounded-xl border border-line bg-white pl-3 pr-8 text-[12.5px] font-medium text-slate-600 outline-none transition hover:border-slate-300 focus:border-brand-400"
              >
                <option value="time">按时间排序</option>
                <option value="hot">按热度排序</option>
              </select>
              <svg viewBox="0 0 12 12" className="pointer-events-none absolute right-2.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 text-slate-400" aria-hidden>
                <path d="M2 4.5L6 8.5l4-4" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
              </svg>
            </div>

            
          </div>

          <div className="mt-2 flex gap-1.5 overflow-x-auto border-t border-line/70 pt-2 scroll-hide">
            <button
              onClick={() => setCatId('all')}
              className={cn(
                'chip shrink-0 border px-3 transition-colors',
                catId === 'all'
                  ? 'border-transparent bg-ink text-white'
                  : 'border-line bg-white text-slate-600 hover:border-slate-300 hover:text-ink',
              )}
            >
              全部
            </button>
            {cats.map((c) => (
              <button
                key={c.id}
                onClick={() => setCatId(c.id)}
                className={cn(
                  'chip shrink-0 border px-3 transition-colors',
                  catId === c.id
                    ? 'border-transparent bg-ink text-white'
                    : 'border-line bg-white text-slate-600 hover:border-slate-300 hover:text-ink',
                )}
              >
                <span className="text-[12px]">{c.emoji}</span> {c.name}
              </button>
            ))}
          </div>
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