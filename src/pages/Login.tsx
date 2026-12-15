import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { INTEREST_OPTIONS, type Role } from '../lib/types'
import { cn } from '../lib/utils'
import { readError } from '../lib/supabase'
import { useToast } from '../components/ui'

const DEMO = [
  { label: '学生账号', email: 'student@campus.edu.cn', desc: '林小雨 · 计算机学院' },
  { label: '主办方账号', email: 'club@campus.edu.cn', desc: '张启明 · 学生会' },
  { label: '管理员账号', email: 'admin@campus.edu.cn', desc: '系统管理员' },
]

export default function Login() {
  const { signIn, signUp } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    email: '',
    password: '',
    nickname: '',
    student_no: '',
    college: '',
    grade: '2024级',
    role: 'student' as Role,
  })
  const [interests, setInterests] = useState<string[]>(['技术'])

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(form.email.trim(), form.password)
        toast('登录成功，欢迎回来', 'success')
        navigate('/')
      } else {
        const { needConfirm } = await signUp({
          email: form.email.trim(),
          password: form.password,
          nickname: form.nickname || form.email.split('@')[0],
          student_no: form.student_no,
          college: form.college,
          grade: form.grade,
          role: form.role,
          interests,
        })
        if (needConfirm) {
          toast('注册成功，请到邮箱完成验证后再登录', 'info')
          setMode('login')
        } else {
          toast('注册成功，已自动登录', 'success')
          navigate('/')
        }
      }
    } catch (err) {
      toast(readError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-10 h-80 w-80 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-3 text-lg font-bold">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-xl backdrop-blur">🎪</span>
          校园活动汇 EventHub
        </Link>

        <div className="relative mt-auto space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            一次发布
            <br />
            报名 · 出票 · 核销 全链路打通
          </h1>
          <p className="max-w-sm text-sm leading-relaxed text-white/80">
            面向校园场景的一体化活动平台：活动发布与名额控制、电子票二维码核销、志愿者岗位招募、AI 兴趣匹配推荐与实时数据看板。
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['🎫', '电子票 + 二维码'],
              ['📲', '现场扫码核销'],
              ['🤝', '志愿者岗位管理'],
              ['🧠', 'AI 智能匹配推荐'],
            ].map(([icon, text]) => (
              <div key={text} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur">
                <span>{icon}</span>
                {text}
              </div>
            ))}
          </div>
        </div>
        <p className="relative mt-10 text-xs text-white/50">郑州工商学院 ·《低代码开发实践》课程作品</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
            {(['login', 'register'] as const).map((key) => (
              <button
                key={key}
                onClick={() => setMode(key)}
                className={cn('flex-1 rounded-lg py-2 text-sm font-semibold transition', mode === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500')}
              >
                {key === 'login' ? '登录' : '注册新账号'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="card space-y-4 p-6">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">昵称 *</label>
                    <input className="input" required value={form.nickname} onChange={set('nickname')} placeholder="如：林小雨" />
                  </div>
                  <div>
                    <label className="label">学号</label>
                    <input className="input" value={form.student_no} onChange={set('student_no')} placeholder="2024010101" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">学院</label>
                    <input className="input" value={form.college} onChange={set('college')} placeholder="计算机学院" />
                  </div>
                  <div>
                    <label className="label">年级</label>
                    <input className="input" value={form.grade} onChange={set('grade')} />
                  </div>
                </div>
                <div>
                  <label className="label">身份</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ['student', '学生', '浏览活动 / 报名抢票'],
                      ['organizer', '主办方', '发布活动 / 核销 / 看板'],
                    ] as const).map(([value, label, desc]) => (
                      <button
                        type="button"
                        key={value}
                        onClick={() => setForm((p) => ({ ...p, role: value }))}
                        className={cn(
                          'rounded-xl border p-3 text-left transition',
                          form.role === value ? 'border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-100' : 'border-slate-200 hover:border-slate-300',
                        )}
                      >
                        <p className="text-sm font-semibold">{label}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label">兴趣标签（用于 AI 推荐）</label>
                  <div className="flex flex-wrap gap-1.5">
                    {INTEREST_OPTIONS.map((tag) => {
                      const active = interests.includes(tag)
                      return (
                        <button
                          type="button"
                          key={tag}
                          onClick={() => setInterests((prev) => (active ? prev.filter((t) => t !== tag) : [...prev, tag]))}
                          className={cn('chip border transition', active ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600')}
                        >
                          {tag}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="label">邮箱 *</label>
              <input className="input" type="email" required value={form.email} onChange={set('email')} placeholder="name@campus.edu.cn" />
            </div>
            <div>
              <label className="label">密码 *</label>
              <input className="input" type="password" required minLength={6} value={form.password} onChange={set('password')} placeholder="至少 6 位" />
            </div>

            <button className="btn-primary w-full" disabled={busy}>
              {busy ? '处理中…' : mode === 'login' ? '登录' : '注册并登录'}
            </button>

            {mode === 'login' && (
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="mb-2 text-[11px] font-medium text-slate-500">演示账号（密码均为 123456，点击自动填充）</p>
                <div className="grid gap-1.5">
                  {DEMO.map((d) => (
                    <button
                      type="button"
                      key={d.email}
                      onClick={() => setForm((p) => ({ ...p, email: d.email, password: '123456' }))}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-xs shadow-sm transition hover:ring-1 hover:ring-indigo-200"
                    >
                      <span className="font-semibold text-slate-700">{d.label}</span>
                      <span className="text-slate-400">{d.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>

          <p className="mt-4 text-center text-xs text-slate-400">
            继续即表示同意平台仅将数据用于课程教学演示
          </p>
        </div>
      </main>
    </div>
  )
}