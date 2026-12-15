import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase, readError } from '../lib/supabase'
import type { Category, EventItem, VolunteerPost } from '../lib/types'
import { COVER_EMOJIS, EVENT_THEMES } from '../lib/types'
import { useAuth } from '../context/Auth'
import { EmptyState, Spinner, useToast } from '../components/ui'
import { cn, fromLocalInput, themeClass, toLocalInput } from '../lib/utils'

const empty = {
  title: '',
  subtitle: '',
  description: '',
  category_id: '' as string | number,
  tags: '',
  venue: '',
  start_at: '',
  end_at: '',
  signup_deadline: '',
  capacity: 100,
  fee: 0,
  cover_emoji: '🎉',
  cover_theme: 'indigo',
  need_volunteer: false,
}

export default function EventForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { profile } = useAuth()
  const [cats, setCats] = useState<Category[]>([])
  const [form, setForm] = useState(empty)
  const [posts, setPosts] = useState<VolunteerPost[]>([])
  const [newPost, setNewPost] = useState({ title: '', duty: '', quota: 5, work_hours: 4 })
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void (async () => {
      const { data: c } = await supabase.from('categories').select('*').order('id')
      setCats((c as Category[]) || [])
      if (!editing) return
      const { data: ev } = await supabase.from('events').select('*').eq('id', id!).maybeSingle()
      if (ev) {
        const e = ev as EventItem
        setForm({
          title: e.title,
          subtitle: e.subtitle || '',
          description: e.description || '',
          category_id: e.category_id ?? '',
          tags: (e.tags || []).join(','),
          venue: e.venue,
          start_at: toLocalInput(e.start_at),
          end_at: toLocalInput(e.end_at),
          signup_deadline: toLocalInput(e.signup_deadline),
          capacity: e.capacity,
          fee: e.fee,
          cover_emoji: e.cover_emoji,
          cover_theme: e.cover_theme,
          need_volunteer: e.need_volunteer,
        })
      }
      const { data: ps } = await supabase.from('volunteer_posts').select('*').eq('event_id', id!).order('created_at')
      setPosts((ps as VolunteerPost[]) || [])
      setLoading(false)
    })()
  }, [editing, id])

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function save(status: 'draft' | 'published') {
    if (!profile) return
    if (!form.title.trim() || !form.venue.trim()) return toast('请填写活动标题和地点', 'error')
    if (!form.start_at || !form.end_at || !form.signup_deadline) return toast('请完整填写时间信息', 'error')
    if (new Date(form.end_at) <= new Date(form.start_at)) return toast('结束时间必须晚于开始时间', 'error')
    if (new Date(form.signup_deadline) > new Date(form.end_at)) return toast('报名截止时间不能晚于活动结束时间', 'error')

    setSaving(true)
    const payload = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null,
      category_id: form.category_id === '' ? null : Number(form.category_id),
      tags: form.tags.split(/[，,\s]+/).map((t) => t.trim()).filter(Boolean),
      venue: form.venue.trim(),
      start_at: fromLocalInput(form.start_at),
      end_at: fromLocalInput(form.end_at),
      signup_deadline: fromLocalInput(form.signup_deadline),
      capacity: Number(form.capacity) || 1,
      fee: Number(form.fee) || 0,
      cover_emoji: form.cover_emoji,
      cover_theme: form.cover_theme,
      need_volunteer: form.need_volunteer,
      status,
    }

    const { error } = editing
      ? await supabase.from('events').update(payload).eq('id', id!)
      : await supabase.from('events').insert({ ...payload, organizer_id: profile.id })

    setSaving(false)
    if (error) return toast(readError(error), 'error')
    toast(editing ? '活动已更新' : status === 'published' ? '活动已发布上线' : '活动已保存为草稿', 'success')
    navigate('/manage')
  }

  async function addPost() {
    if (!id || !newPost.title.trim()) return toast('请填写岗位名称', 'error')
    const { error } = await supabase.from('volunteer_posts').insert({
      event_id: id,
      title: newPost.title.trim(),
      duty: newPost.duty.trim() || null,
      quota: Number(newPost.quota) || 1,
      work_hours: Number(newPost.work_hours) || 0,
    })
    if (error) return toast(readError(error), 'error')
    toast('志愿岗位已添加', 'success')
    setNewPost({ title: '', duty: '', quota: 5, work_hours: 4 })
    const { data } = await supabase.from('volunteer_posts').select('*').eq('event_id', id)
    setPosts((data as VolunteerPost[]) || [])
    if (!form.need_volunteer) set('need_volunteer', true)
  }

  async function removePost(postId: string) {
    const { error } = await supabase.from('volunteer_posts').delete().eq('id', postId)
    if (error) return toast(readError(error), 'error')
    setPosts((prev) => prev.filter((p) => p.id !== postId))
    toast('岗位已删除', 'info')
  }

  if (loading) return <Spinner label="正在读取活动信息…" />
  if (!profile || (profile.role === 'student' && !editing)) {
    return <EmptyState icon="🔒" title="需要主办方身份" desc="学生账号无法发布活动，请在注册时选择主办方，或使用主办方演示账号。" />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="btn-ghost !px-3 !py-1.5">←</button>
        <div>
          <h1 className="text-xl font-bold">{editing ? '编辑活动' : '发布新活动'}</h1>
          <p className="text-sm text-slate-500">填写基本信息，发布后学生即可在线报名领票</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <section className="card space-y-4 p-6">
            <h2 className="text-sm font-bold text-slate-700">基础信息</h2>
            <div>
              <label className="label">活动标题 *</label>
              <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="如：第十届校园十佳歌手总决赛" />
            </div>
            <div>
              <label className="label">副标题 / 一句话亮点</label>
              <input className="input" value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder="如：12 位选手同台竞技，现场投票决定冠军" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">活动分类</label>
                <select className="input" value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
                  <option value="">未分类</option>
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">标签（逗号分隔，用于 AI 推荐）</label>
                <input className="input" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="音乐,文艺,比赛" />
              </div>
            </div>
            <div>
              <label className="label">活动地点 *</label>
              <input className="input" value={form.venue} onChange={(e) => set('venue', e.target.value)} placeholder="如：图书馆报告厅" />
            </div>
            <div>
              <label className="label">活动介绍</label>
              <textarea
                className="input h-32 resize-none"
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                placeholder="活动流程、参与须知、注意事项…"
              />
            </div>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="text-sm font-bold text-slate-700">时间与名额</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">开始时间 *</label>
                <input type="datetime-local" className="input" value={form.start_at} onChange={(e) => set('start_at', e.target.value)} />
              </div>
              <div>
                <label className="label">结束时间 *</label>
                <input type="datetime-local" className="input" value={form.end_at} onChange={(e) => set('end_at', e.target.value)} />
              </div>
              <div>
                <label className="label">报名截止 *</label>
                <input type="datetime-local" className="input" value={form.signup_deadline} onChange={(e) => set('signup_deadline', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">名额上限</label>
                  <input type="number" min={1} className="input" value={form.capacity} onChange={(e) => set('capacity', Number(e.target.value))} />
                </div>
                <div>
                  <label className="label">费用（元）</label>
                  <input type="number" min={0} className="input" value={form.fee} onChange={(e) => set('fee', Number(e.target.value))} />
                </div>
              </div>
            </div>
          </section>

          {editing && (
            <section className="card space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-700">志愿者岗位</h2>
                <span className="text-xs text-slate-400">共 {posts.length} 个</span>
              </div>
              {posts.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-slate-500">{p.duty || '—'} · {p.quota} 人 · {p.work_hours} 小时</p>
                  </div>
                  <button className="text-xs text-rose-600 hover:underline" onClick={() => removePost(p.id)}>删除</button>
                </div>
              ))}
              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <input className="input" placeholder="岗位名称，如 检票引导" value={newPost.title} onChange={(e) => setNewPost((p) => ({ ...p, title: e.target.value }))} />
                <input className="input" placeholder="岗位职责" value={newPost.duty} onChange={(e) => setNewPost((p) => ({ ...p, duty: e.target.value }))} />
                <input type="number" min={1} className="input" placeholder="招募人数" value={newPost.quota} onChange={(e) => setNewPost((p) => ({ ...p, quota: Number(e.target.value) }))} />
                <input type="number" min={0} step={0.5} className="input" placeholder="志愿时长" value={newPost.work_hours} onChange={(e) => setNewPost((p) => ({ ...p, work_hours: Number(e.target.value) }))} />
                <button className="btn-soft sm:col-span-2" onClick={addPost}>＋ 添加岗位</button>
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
          <section className="card p-5">
            <h3 className="text-sm font-bold text-slate-700">封面样式</h3>
            <div className={cn('mt-3 grid h-28 place-items-center rounded-xl bg-gradient-to-br text-5xl text-white', themeClass(form.cover_theme))}>
              {form.cover_emoji}
            </div>
            <div className="mt-4 grid grid-cols-6 gap-1.5">
              {COVER_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => set('cover_emoji', emoji)}
                  className={cn('grid h-8 place-items-center rounded-lg border text-lg', form.cover_emoji === emoji ? 'border-indigo-500 bg-indigo-50' : 'border-transparent hover:bg-slate-100')}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              {Object.keys(EVENT_THEMES).map((t) => (
                <button
                  key={t}
                  onClick={() => set('cover_theme', t)}
                  className={cn('h-7 flex-1 rounded-lg bg-gradient-to-br ring-offset-2', themeClass(t), form.cover_theme === t && 'ring-2 ring-indigo-500')}
                  aria-label={t}
                />
              ))}
            </div>
          </section>

          <section className="card space-y-3 p-5">
            <label className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">开启志愿者招募</span>
              <input
                type="checkbox"
                checked={form.need_volunteer}
                onChange={(e) => set('need_volunteer', e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
            <p className="text-[11px] leading-relaxed text-slate-400">
              开启后活动卡片会显示“招募志愿者”，保存活动后可在左侧添加具体岗位。
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button className="btn-primary" disabled={saving} onClick={() => save('published')}>
                {saving ? '保存中…' : editing ? '保存并保持上线' : '发布活动'}
              </button>
              <button className="btn-ghost" disabled={saving} onClick={() => save('draft')}>
                存为草稿
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}