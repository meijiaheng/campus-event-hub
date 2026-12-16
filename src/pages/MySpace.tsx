import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, readError } from '../lib/supabase'
import type { Feedback, Registration, VolunteerSignup } from '../lib/types'
import { useAuth } from '../context/Auth'
import { Avatar, EmptyState, Spinner, Tag, useToast } from '../components/ui'
import { INTEREST_OPTIONS, ROLE_LABEL } from '../lib/types'
import { cn, fmtDateTime, fmtRange, statusMeta, themeClass } from '../lib/utils'

type Tab = 'tickets' | 'volunteer' | 'feedback' | 'profile'

export default function MySpace() {
  const { profile, updateProfile } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('tickets')
  const [regs, setRegs] = useState<Registration[]>([])
  const [signups, setSignups] = useState<VolunteerSignup[]>([])
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(true)
  const [interests, setInterests] = useState<string[]>(profile?.interests || [])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!profile) return
    setInterests(profile.interests || [])
    ;(async () => {
      const [{ data: r }, { data: v }, { data: f }] = await Promise.all([
        supabase
          .from('registrations')
          .select('*, events(*, categories(*), organizer:profiles!events_organizer_id_fkey(nickname))')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('volunteer_signups')
          .select('*, volunteer_posts(*, events(*))')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('feedback')
          .select('*, events(title), profiles(nickname)')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false }),
      ])
      setRegs((r as Registration[]) || [])
      setSignups((v as VolunteerSignup[]) || [])
      setFeedbacks((f as any[]) || [])
      setLoading(false)
    })()
  }, [profile])

  async function cancel(reg: Registration) {
    const { error } = await supabase.rpc('cancel_registration', { p_registration_id: reg.id })
    if (error) return toast(readError(error), 'error')
    toast('已取消报名', 'info')
    setRegs((prev) => prev.map((r) => (r.id === reg.id ? { ...r, status: 'cancelled' } : r)))
  }

  async function saveInterests() {
    setSaving(true)
    try {
      await updateProfile({ interests })
      toast('兴趣标签已更新，推荐结果会立即变化', 'success')
    } catch (err) {
      toast(readError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  if (!profile) return <Spinner label="正在读取档案…" />

  const activeCount = regs.filter((r) => r.status === 'registered').length
  const checkinCount = regs.filter((r) => r.status === 'checked_in').length
  const hours = signups
    .filter((s) => s.status === 'approved' || s.status === 'finished')
    .reduce((sum, s) => sum + (s.volunteer_posts?.work_hours || 0), 0)

  const TABS: Array<[Tab, string, number?]> = [
    ['tickets', '我的票夹', regs.length],
    ['volunteer', '志愿记录', signups.length],
    ['feedback', '我的评价', feedbacks.length],
    ['profile', '个人档案'],
  ]

  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar name={profile.nickname} size={60} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[19px] font-semibold tracking-tight">{profile.nickname}</h1>
            <Tag tone="indigo">{ROLE_LABEL[profile.role]}</Tag>
          </div>
          <p className="muted mt-1">
            {[profile.college, profile.grade, profile.student_no && `学号 ${profile.student_no}`].filter(Boolean).join(' · ') || '完善档案信息，让推荐更准确'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(profile.interests || []).map((t) => <Tag key={t}>#{t}</Tag>)}
            {!(profile.interests || []).length && <span className="text-[11.5px] text-slate-400">还没有选择兴趣标签</span>}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:ml-auto">
          {[
            ['待核销', activeCount],
            ['已核销', checkinCount],
            ['志愿时长', hours],
          ].map(([label, value]) => (
            <div key={label as string} className="min-w-[84px] rounded-xl border border-line bg-white px-3 py-2.5 text-center">
              <p className="num text-[18px] font-semibold leading-none tracking-tight text-ink">{value as number}</p>
              <p className="mt-1.5 text-[11px] text-slate-400">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1 scroll-hide">
        {TABS.map(([key, label, count]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'shrink-0 rounded-lg px-4 py-1.5 text-[12.5px] font-medium transition-all duration-200',
              tab === key ? 'bg-ink text-white shadow-soft' : 'text-slate-500 hover:text-ink',
            )}
          >
            {label}
            {typeof count === 'number' && count > 0 && (
              <span className={cn('num ml-1 text-[11px]', tab === key ? 'text-white/50' : 'text-slate-400')}>{count}</span>
            )}
          </button>
        ))}
      </div>

      {loading && tab !== 'profile' ? (
        <Spinner />
      ) : tab === 'tickets' ? (
        regs.length ? (
          <div className="space-y-3">
            {regs.map((r) => {
              const e = r.events
              if (!e) return null
              const meta = statusMeta(e.status, e.signup_deadline)
              return (
                <div key={r.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className={cn('grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-2xl text-white', themeClass(e.cover_theme))}>
                    {e.cover_emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/events/${e.id}`} className="truncate text-sm font-semibold hover:text-brand-700">{e.title}</Link>
                      <span className={cn('chip', meta.tone)}>{meta.text}</span>
                      {r.status === 'checked_in' && <Tag tone="emerald">已核销</Tag>}
                      {r.status === 'cancelled' && <Tag tone="rose">已取消</Tag>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{fmtRange(e.start_at, e.end_at)} · {e.venue}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">票号 {r.ticket_no}</p>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/tickets/${r.id}`} className="btn-soft !py-1.5 !text-xs">电子票</Link>
                    {r.status === 'registered' && (
                      <button className="btn-ghost !py-1.5 !text-xs" onClick={() => cancel(r)}>取消报名</button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyState icon="🎫" title="票夹还是空的" desc="去活动列表挑一场感兴趣的活动报名吧" action={<Link to="/" className="btn-primary">发现活动</Link>} />
        )
      ) : tab === 'volunteer' ? (
        signups.length ? (
          <div className="space-y-3">
            {signups.map((s) => (
              <div key={s.id} className="card flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold">{s.volunteer_posts?.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {s.volunteer_posts?.events?.title} · {s.volunteer_posts?.work_hours} 小时
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">申请于 {fmtDateTime(s.created_at)}</p>
                </div>
                <Tag tone={s.status === 'approved' ? 'emerald' : s.status === 'finished' ? 'indigo' : s.status === 'cancelled' ? 'rose' : 'amber'}>
                  {{ applied: '待录用', approved: '已录用', finished: '已完成', cancelled: '已取消' }[s.status]}
                </Tag>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="🤝" title="还没有志愿记录" desc="在活动详情页报名志愿者岗位，通过后即可累计志愿时长" />
        )
      ) : tab === 'feedback' ? (
        feedbacks.length ? (
          <div className="space-y-3">
            {feedbacks.map((f) => (
              <div key={f.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{(f as any).events?.title}</p>
                  <span className="text-xs text-amber-500">{'★'.repeat(f.rating)}</span>
                </div>
                <p className="mt-1.5 text-sm text-slate-600">{f.content || '（未填写内容）'}</p>
                <p className="mt-1 text-[11px] text-slate-400">{fmtDateTime(f.created_at)}</p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="💬" title="还没有评价" desc="参加过活动后可以在活动详情页留下评价" />
        )
      ) : (
        <section className="card p-6">
          <h2 className="text-base font-bold">兴趣标签</h2>
          <p className="mt-1 text-xs text-slate-500">AI 推荐会依据这些标签与你的历史报名计算匹配度，修改后立即生效</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((t) => {
              const active = interests.includes(t)
              return (
                <button
                  key={t}
                  onClick={() => setInterests((prev) => (active ? prev.filter((x) => x !== t) : [...prev, t]))}
                  className={cn('chip border px-3 py-1.5 transition', active ? 'border-brand-500 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-600')}
                >
                  {t}
                </button>
              )
            })}
          </div>
          <button className="btn-primary mt-5" disabled={saving} onClick={saveInterests}>
            {saving ? '保存中…' : '保存兴趣设置'}
          </button>
        </section>
      )}
    </div>
  )
}