import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, readError } from '../lib/supabase'
import type { EventItem, EventStat, Feedback, Registration, VolunteerPost, VolunteerSignup } from '../lib/types'
import { useAuth } from '../context/Auth'
import { Avatar, EmptyState, Progress, Spinner, Tag, useToast } from '../components/ui'
import { cn, countdown, fmtDateTime, fmtRange, pct, statusMeta, themeClass } from '../lib/utils'

export default function EventDetail() {
  const { id = '' } = useParams()
  const { profile } = useAuth()
  const toast = useToast()
  const [event, setEvent] = useState<EventItem | null>(null)
  const [stat, setStat] = useState<EventStat | null>(null)
  const [myReg, setMyReg] = useState<Registration | null>(null)
  const [posts, setPosts] = useState<VolunteerPost[]>([])
  const [postStats, setPostStats] = useState<Record<string, number>>({})
  const [mySignups, setMySignups] = useState<VolunteerSignup[]>([])
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const load = useCallback(async () => {
    const { data: ev } = await supabase
      .from('events')
      .select('*, categories(*), organizer:profiles!events_organizer_id_fkey(nickname, college)')
      .eq('id', id)
      .maybeSingle()
    if (!ev) {
      setLoading(false)
      return
    }
    setEvent(ev as EventItem)

    const [{ data: st }, { data: ps }, { data: fb }] = await Promise.all([
      supabase.rpc('event_stats', { p_event_ids: [id] }),
      supabase.from('volunteer_posts').select('*').eq('event_id', id).order('created_at'),
      supabase.from('feedback').select('*, profiles(nickname)').eq('event_id', id).order('created_at', { ascending: false }),
    ])
    setStat(((st as EventStat[]) || [])[0] || null)
    setPosts((ps as VolunteerPost[]) || [])
    setFeedbacks((fb as Feedback[]) || [])

    if (ps && ps.length) {
      const { data: vs } = await supabase.rpc('volunteer_stats', { p_event_id: id })
      const map: Record<string, number> = {}
      ;((vs as any[]) || []).forEach((row) => (map[row.post_id] = row.taken))
      setPostStats(map)
    }

    if (profile) {
      const [{ data: reg }, { data: mine }] = await Promise.all([
        supabase.from('registrations').select('*').eq('event_id', id).eq('user_id', profile.id).maybeSingle(),
        supabase.from('volunteer_signups').select('*').eq('user_id', profile.id),
      ])
      setMyReg((reg as Registration) || null)
      setMySignups((mine as VolunteerSignup[]) || [])
    }
    setLoading(false)
  }, [id, profile])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  async function register() {
    if (!profile) return
    setBusy(true)
    const { data, error } = await supabase.rpc('register_event', { p_event_id: id })
    setBusy(false)
    if (error) {
      toast(readError(error), 'error')
      return
    }
    toast(`报名成功，票号 ${data?.ticket_no}`, 'success')
    await load()
  }

  async function cancelReg() {
    if (!myReg) return
    setBusy(true)
    const { error } = await supabase.rpc('cancel_registration', { p_registration_id: myReg.id })
    setBusy(false)
    if (error) return toast(readError(error), 'error')
    toast('已取消报名，名额已释放', 'info')
    await load()
  }

  async function enrollVolunteer(post: VolunteerPost) {
    if (!profile) return
    const { error } = await supabase.from('volunteer_signups').insert({ post_id: post.id, user_id: profile.id })
    if (error) return toast(readError(error), 'error')
    toast('志愿者岗位报名已提交，等待主办方录用', 'success')
    await load()
  }

  async function quitVolunteer(signupId: string) {
    const { error } = await supabase.from('volunteer_signups').delete().eq('id', signupId)
    if (error) return toast(readError(error), 'error')
    toast('已退出该志愿岗位', 'info')
    await load()
  }

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault()
    if (!profile) return
    const { error } = await supabase.from('feedback').upsert(
      { event_id: id, user_id: profile.id, rating, content: comment || null },
      { onConflict: 'event_id,user_id' },
    )
    if (error) return toast(readError(error), 'error')
    toast('评价已提交，感谢反馈', 'success')
    setComment('')
    await load()
  }

  const signupCount = stat?.signup_count || 0
  const full = event ? signupCount >= event.capacity : false
  const meta = event ? statusMeta(event.status, event.signup_deadline, full) : null
  const isOrganizer = profile?.id === event?.organizer_id || profile?.role === 'admin'
  const avgRating = useMemo(
    () => (feedbacks.length ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1) : '—'),
    [feedbacks],
  )

  if (loading) return <Spinner label="正在加载活动详情…" />
  if (!event) return <EmptyState icon="🕳️" title="活动不存在或已下架" action={<Link to="/" className="btn-ghost">返回活动列表</Link>} />

  const joined = myReg && myReg.status !== 'cancelled'

  return (
    <div className="animate-floatUp space-y-6">
      <Link to="/" className="text-sm text-slate-500 hover:text-brand-600">← 返回活动列表</Link>

      <div className={cn('relative overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-white sm:p-9', themeClass(event.cover_theme))}>
        <span className="absolute -right-6 -top-8 select-none text-[160px] leading-none opacity-20">{event.cover_emoji}</span>
        <div className="relative flex flex-wrap items-center gap-2">
          <span className="chip bg-white/20 backdrop-blur">{event.categories?.emoji} {event.categories?.name}</span>
          <span className="chip bg-white text-slate-800">{meta?.text}</span>
          {event.need_volunteer && <span className="chip bg-amber-300/90 text-amber-900">招募志愿者</span>}
        </div>
        <h1 className="relative mt-4 max-w-3xl text-[22px] font-semibold tracking-tight leading-snug sm:text-3xl">{event.title}</h1>
        {event.subtitle && <p className="relative mt-2 max-w-2xl text-sm text-white/85">{event.subtitle}</p>}
        <div className="relative mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">
          <span>🕒 {fmtRange(event.start_at, event.end_at)}</span>
          <span>📍 {event.venue}</span>
          <span>🎟️ {event.fee > 0 ? `¥${event.fee}` : '免费'}</span>
          <span>👥 {signupCount}/{event.capacity} 人</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="mb-3 text-base font-bold">活动介绍</h2>
            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">{event.description || '主办方暂未填写活动介绍。'}</p>
            {!!event.tags?.length && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {event.tags.map((t) => <Tag key={t} tone="indigo">#{t}</Tag>)}
              </div>
            )}
            <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <Avatar name={event.organizer?.nickname} tone="amber" />
              <div className="text-sm">
                <p className="font-semibold">{event.organizer?.nickname || '主办方'}</p>
                <p className="text-xs text-slate-500">{event.organizer?.college || '校园组织'} · 主办方</p>
              </div>
              {isOrganizer && (
                <div className="ml-auto flex gap-2">
                  <Link to={`/manage/${event.id}`} className="btn-ghost !py-1.5 !text-xs">编辑活动</Link>
                  <Link to={`/checkin?event=${event.id}`} className="btn-soft !py-1.5 !text-xs">核销台</Link>
                </div>
              )}
            </div>
          </section>

          {posts.length > 0 && (
            <section className="card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">🤝 志愿者招募</h2>
                <span className="text-xs text-slate-400">{posts.length} 个岗位</span>
              </div>
              <div className="space-y-3">
                {posts.map((post) => {
                  const taken = postStats[post.id] || 0
                  const mine = mySignups.find((s) => s.post_id === post.id)
                  const closed = taken >= post.quota
                  return (
                    <div key={post.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{post.title}</p>
                          <p className="mt-1 text-xs text-slate-500">{post.duty || '协助活动现场执行'}</p>
                        </div>
                        <div className="text-right text-xs text-slate-500">
                          <p>志愿时长 {post.work_hours} 小时</p>
                          <p className="mt-0.5">已录用 {taken}/{post.quota}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex-1"><Progress value={taken} total={post.quota} tone="emerald" /></div>
                        {mine && mine.status !== 'cancelled' ? (
                          <button className="btn-ghost !py-1.5 !text-xs" onClick={() => quitVolunteer(mine.id)}>
                            {mine.status === 'approved' ? '已录用 · 退出' : '已申请 · 取消'}
                          </button>
                        ) : (
                          <button className="btn-soft !py-1.5 !text-xs" disabled={closed || !profile} onClick={() => enrollVolunteer(post)}>
                            {closed ? '已招满' : '报名岗位'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          <section className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold">💬 活动评价</h2>
              <span className="text-xs text-slate-500">平均 {avgRating} 分 · {feedbacks.length} 条</span>
            </div>

            {profile && joined && (
              <form onSubmit={submitFeedback} className="mb-5 rounded-xl bg-slate-50 p-4">
                <div className="mb-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      onClick={() => setRating(n)}
                      className={cn('text-xl transition', n <= rating ? 'text-amber-400' : 'text-slate-300')}
                    >
                      ★
                    </button>
                  ))}
                  <span className="ml-2 text-xs text-slate-500">{rating} 分</span>
                </div>
                <textarea className="input h-20 resize-none" placeholder="说说你的参与感受…" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button className="btn-primary mt-2 !py-2 !text-xs">提交评价</button>
              </form>
            )}

            {feedbacks.length ? (
              <div className="space-y-3">
                {feedbacks.map((f) => (
                  <div key={f.id} className="flex gap-3 border-b border-slate-100 pb-3 last:border-0">
                    <Avatar name={f.profiles?.nickname} size={32} tone="emerald" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {f.profiles?.nickname || '同学'}
                        <span className="ml-2 text-xs text-amber-500">{'★'.repeat(f.rating)}</span>
                      </p>
                      <p className="mt-0.5 text-sm text-slate-600">{f.content || '（未填写内容）'}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{fmtDateTime(f.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-slate-400">还没有评价，来写下第一条吧</p>
            )}
          </section>
        </div>

        {/* 右侧报名卡片 */}
        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/60 p-5">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs text-slate-500">报名进度</p>
                  <p className="mt-1 text-[22px] font-semibold tracking-tight">
                    {signupCount}
                    <span className="ml-1 text-sm font-medium text-slate-400">/ {event.capacity} 人</span>
                  </p>
                </div>
                <span className={cn('chip', meta?.tone)}>{meta?.text}</span>
              </div>
              <div className="mt-3"><Progress value={signupCount} total={event.capacity} tone={pct(signupCount, event.capacity) > 85 ? 'amber' : 'indigo'} /></div>
              <p className="mt-2 text-xs text-slate-500">⏳ {countdown(event.signup_deadline)}</p>
            </div>

            <div className="space-y-3 p-5">
              <Row label="活动时间" value={fmtRange(event.start_at, event.end_at)} />
              <Row label="活动地点" value={event.venue} />
              <Row label="报名截止" value={fmtDateTime(event.signup_deadline)} />
              <Row label="参与费用" value={event.fee > 0 ? `¥${event.fee}` : '免费'} />

              {!profile ? (
                <Link to="/login" className="btn-primary mt-2 w-full">登录后报名</Link>
              ) : joined ? (
                <>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center">
                    <p className="text-xs text-emerald-700">我的电子票</p>
                    <p className="mt-1 font-mono text-sm font-bold tracking-wider text-emerald-800">{myReg!.ticket_no}</p>
                    <p className="mt-1 text-[11px] text-emerald-600">
                      {myReg!.status === 'checked_in' ? `已于 ${fmtDateTime(myReg!.checked_in_at!)} 核销` : '未核销'}
                    </p>
                  </div>
                  <Link to={`/tickets/${myReg!.id}`} className="btn-primary w-full">查看电子票</Link>
                  {myReg!.status === 'registered' && (
                    <button className="btn-ghost w-full" disabled={busy} onClick={cancelReg}>取消报名</button>
                  )}
                </>
              ) : (
                <button className="btn-primary w-full" disabled={busy || full || event.status !== 'published'} onClick={register}>
                  {busy ? '处理中…' : full ? '名额已满' : event.status !== 'published' ? '暂不可报名' : '立即报名抢票'}
                </button>
              )}
              <p className="text-center text-[11px] text-slate-400">报名成功后凭电子票二维码现场核销</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-800">{value}</span>
    </div>
  )
}