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

const FEATURES = [
  ['电子票与二维码核销', '报名即出票，现场扫码秒核销'],
  ['名额与截止时间控制', '满员自动锁定，杜绝超发'],
  ['AI 兴趣匹配推荐', '按画像与历史报名实时排序'],
  ['实时数据看板', '报名、核销、转化一屏掌握'],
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
    <div className="grid min-h-screen lg:grid-cols-[1.02fr_1fr]">
      <aside className="aurora relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 aurora-grid opacity-80" />
        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-white/10 text-[17px] ring-1 ring-inset ring-white/15 backdrop-blur">
            🎪
          </span>
          <span className="flex items-baseline gap-2">
            <span className="text-[15.5px] font-semibold tracking-tight">校园活动汇</span>
            <span className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-white/40">EventHub</span>
          </span>
        </Link>

        <div className="relative flex flex-1 flex-col justify-center py-10">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-white/70">
            Campus · 2026
          </span>
          <h1 className="mt-6 text-[34px] font-semibold leading-[1.2] tracking-tightest">
            从一个想法
            <br />
            到一场满座的活动
          </h1>
          <p className="mt-4 max-w-[24rem] text-[13px] leading-relaxed text-white/55">
            面向校园场景的一体化活动平台：发布与名额控制、电子票核销、志愿者招募、AI 匹配推荐与实时看板。
          </p>

          <div className="mt-9 divide-y divide-white/[.08] border-y border-white/[.08]">
            {FEATURES.map(([title, desc]) => (
              <div key={title} className="flex items-start gap-3 py-3.5">
                <svg viewBox="0 0 16 16" className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" aria-hidden>
                  <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.1" opacity=".45" fill="none" />
                  <path d="M4.8 8.2l2.1 2.1 4.2-4.4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <div>
                  <p className="text-[13px] font-medium text-white/90">{title}</p>
                  <p className="mt-0.5 text-[11.5px] text-white/40">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative mt-10 text-[11px] text-white/30">郑州工商学院 ·《低代码开发实践》课程作品</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-7">
            <h2 className="text-[22px] font-semibold tracking-tight text-ink">
              {mode === 'login' ? '登录你的账号' : '创建新账号'}
            </h2>
            <p className="mt-1.5 text-[12.5px] text-slate-500">
              {mode === 'login' ? '使用校园邮箱继续，或选择下方演示账号快速体验。' : '填写基本信息，注册后即可报名或发布活动。'}
            </p>
          </div>

          <div className="mb-5 flex rounded-xl border border-line bg-white p-1">
            {(['login', 'register'] as const).map((key) => (
              <button
                key={key}
                onClick={() => setMode(key)}
                className={cn(
                  'flex-1 rounded-lg py-1.5 text-[12.5px] font-semibold transition-all duration-200',
                  mode === key ? 'bg-ink text-white shadow-soft' : 'text-slate-500 hover:text-slate-700',
                )}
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
                          form.role === value
                            ? 'border-brand-400 bg-brand-50/60 ring-4 ring-brand-100/70'
                            : 'border-line hover:border-slate-300',
                        )}
                      >
                        <p className="text-[13px] font-semibold">{label}</p>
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
                          className={cn(
                            'chip border transition-colors',
                            active ? 'border-transparent bg-ink text-white' : 'border-line bg-white text-slate-600 hover:border-slate-300',
                          )}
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

            <button className="btn-primary !h-11 w-full" disabled={busy}>
              {busy ? '处理中…' : mode === 'login' ? '登录' : '注册并登录'}
            </button>

            {mode === 'login' && (
              <div className="rounded-2xl border border-line bg-mist/70 p-3">
                <p className="mb-2 px-1 text-[11px] font-medium tracking-wide text-slate-400">演示账号 · 密码均为 123456，点击填充</p>
                <div className="grid gap-1">
                  {DEMO.map((d) => (
                    <button
                      type="button"
                      key={d.email}
                      onClick={() => setForm((p) => ({ ...p, email: d.email, password: '123456' }))}
                      className="group flex items-center justify-between rounded-xl bg-white px-3 py-2 text-left transition hover:shadow-soft"
                    >
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-300 transition-colors group-hover:bg-brand-500" />
                        <span className="text-[12px] font-semibold text-slate-700">{d.label}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">{d.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>

          <p className="mt-4 text-center text-[11px] text-slate-400">继续即表示同意平台仅将数据用于课程教学演示</p>
        </div>
      </main>
    </div>
  )
}