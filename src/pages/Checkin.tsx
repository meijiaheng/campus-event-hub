import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, readError } from '../lib/supabase'
import type { EventItem, Registration } from '../lib/types'
import { useAuth } from '../context/Auth'
import { EmptyState, Spinner, useToast } from '../components/ui'
import { cn, downloadCsv, fmtDateTime, fmtTime, statusMeta } from '../lib/utils'

interface CheckinResult {
  ok: boolean
  result: 'success' | 'duplicate' | 'invalid' | 'denied'
  ticket_no?: string
  nickname?: string
  event_title?: string
  checked_in_at?: string
  message?: string
}

export default function Checkin() {
  const { profile } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [events, setEvents] = useState<EventItem[]>([])
  const [eventId, setEventId] = useState(params.get('event') || '')
  const [regs, setRegs] = useState<Registration[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [code, setCode] = useState('')
  const [result, setResult] = useState<CheckinResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    ;(async () => {
      let q = supabase.from('events').select('*').order('start_at', { ascending: false })
      if (profile.role !== 'admin') q = q.eq('organizer_id', profile.id)
      const { data } = await q
      const list = (data as EventItem[]) || []
      setEvents(list)
      if (!eventId && list.length) setEventId(list[0].id)
      setLoading(false)
    })()
  }, [profile])

  const loadEvent = useCallback(async () => {
    if (!eventId) return
    const [{ data: r }, { data: l }] = await Promise.all([
      supabase
        .from('registrations')
        .select('*, profiles(nickname, student_no, college)')
        .eq('event_id', eventId)
        .neq('status', 'cancelled')
        .order('created_at'),
      supabase
        .from('checkin_logs')
        .select('*, profiles(nickname)')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false })
        .limit(12),
    ])
    setRegs((r as Registration[]) || [])
    setLogs(l || [])
  }, [eventId])

  useEffect(() => {
    void loadEvent()
  }, [loadEvent])

  const current = useMemo(() => events.find((e) => e.id === eventId), [events, eventId])
  const checked = regs.filter((r) => r.status === 'checked_in').length

  async function submitTicket(raw: string) {
    const value = raw.trim().toUpperCase()
    if (!value) return
    setBusy(true)
    const { data, error } = await supabase.rpc('checkin_ticket', { p_code: value })
    setBusy(false)
    if (error) {
      setResult({ ok: false, result: 'invalid', message: readError(error) })
      return
    }
    setResult(data as CheckinResult)
    if ((data as CheckinResult)?.result === 'success') {
      toast(`核销成功：${(data as CheckinResult).nickname}`, 'success')
      setCode('')
      await loadEvent()
    }
  }

  async function manualCheckin(reg: Registration) {
    await submitTicket(reg.ticket_no)
  }

  if (loading) return <Spinner label="正在加载核销台…" />

  if (!profile || profile.role === 'student') {
    return <EmptyState icon="🔒" title="仅主办方可用" desc="核销台只对主办方与管理员开放，请使用主办方演示账号登录体验。" />
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">现场核销台</h1>
          <p className="mt-1 text-sm text-slate-500">输入或扫描电子票二维码中的票号，系统实时校验并记录核销流水</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select
            className="input !w-auto !py-2"
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value)
              setParams({ event: e.target.value })
              setResult(null)
            }}
          >
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
          <button
            className="btn-ghost !py-2"
            onClick={() =>
              downloadCsv(
                `${current?.title || '报名'}名单.csv`,
                regs.map((r) => ({
                  票号: r.ticket_no,
                  姓名: r.profiles?.nickname || '',
                  学号: r.profiles?.student_no || '',
                  学院: r.profiles?.college || '',
                  状态: r.status === 'checked_in' ? '已核销' : '待核销',
                  报名时间: fmtDateTime(r.created_at),
                  核销时间: r.checked_in_at ? fmtDateTime(r.checked_in_at) : '',
                })),
              )
            }
          >
            ⬇ 导出名单
          </button>
        </div>
      </section>

      {!current ? (
        <EmptyState icon="📭" title="还没有可核销的活动" action={<Link to="/manage/new" className="btn-primary">去发布活动</Link>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ['应到人数', regs.length],
              ['已核销', checked],
              ['核销率', `${regs.length ? Math.round((checked / regs.length) * 100) : 0}%`],
            ].map(([label, value]) => (
              <div key={label as string} className="card p-5">
                <p className="text-[13px] text-slate-500">{label}</p>
                <p className="mt-1 text-[22px] font-semibold tracking-tight">{value}</p>
              </div>
            ))}
          </div>

          <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="card p-6">
              <h2 className="text-sm font-bold text-slate-700">扫描 / 输入票号</h2>
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  void submitTicket(code)
                }}
              >
                <input
                  autoFocus
                  className="input !py-3 font-mono text-lg tracking-widest"
                  placeholder="CEH241201ABCDEF"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <button className="btn-primary !px-6" disabled={busy}>{busy ? '校验中' : '核销'}</button>
              </form>
              <p className="mt-2 text-xs text-slate-400">支持扫码枪直接输入，回车即核销；同一张票重复核销会被拦截并提示首次核销时间。</p>

              {result && (
                <div
                  className={cn(
                    'mt-5 rounded-2xl border p-5 animate-pop',
                    result.result === 'success' && 'border-emerald-200 bg-emerald-50',
                    result.result === 'duplicate' && 'border-amber-200 bg-amber-50',
                    (result.result === 'invalid' || result.result === 'denied') && 'border-rose-200 bg-rose-50',
                  )}
                >
                  <p className={cn('text-sm font-bold', result.ok ? 'text-emerald-700' : 'text-rose-700')}>
                    {result.result === 'success' && '✅ 核销成功，允许入场'}
                    {result.result === 'duplicate' && '⚠️ 重复核销，请人工复核'}
                    {result.result === 'invalid' && '❌ 票号无效'}
                    {result.result === 'denied' && '❌ 无核销权限'}
                  </p>
                  {result.nickname && (
                    <div className="mt-2 space-y-1 text-sm text-slate-700">
                      <p>持票人：<b>{result.nickname}</b></p>
                      <p>活动：{result.event_title}</p>
                      <p>票号：<span className="font-mono">{result.ticket_no}</span></p>
                      {result.checked_in_at && <p>核销时间：{fmtDateTime(result.checked_in_at)}</p>}
                    </div>
                  )}
                  {result.message && <p className="mt-2 text-sm text-slate-600">{result.message}</p>}
                </div>
              )}
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-700">最近核销流水</h2>
                <span className="text-xs text-slate-400">{logs.length} 条</span>
              </div>
              <div className="mt-3 space-y-2">
                {logs.length ? (
                  logs.map((l) => (
                    <div key={l.id} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-700">{l.profiles?.nickname || '—'}</p>
                        <p className="text-[11px] text-slate-400">操作人 {l.operator_id === profile.id ? '本人' : '管理员'}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-500">{fmtTime(l.created_at)}</span>
                    </div>
                  ))
                ) : (
                  <p className="py-8 text-center text-xs text-slate-400">还没有核销记录</p>
                )}
              </div>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-700">报名名单（{regs.length}）</h2>
              <span className={cn('chip', statusMeta(current.status, current.signup_deadline).tone)}>
                {statusMeta(current.status, current.signup_deadline).text}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th">持票人</th>
                    <th className="table-th">票号</th>
                    <th className="table-th">报名时间</th>
                    <th className="table-th">状态</th>
                    <th className="table-th text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {regs.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="table-td">
                        <p className="font-medium">{r.profiles?.nickname || '—'}</p>
                        <p className="text-xs text-slate-400">{r.profiles?.college} {r.profiles?.student_no}</p>
                      </td>
                      <td className="table-td font-mono text-xs">{r.ticket_no}</td>
                      <td className="table-td text-xs text-slate-500">{fmtDateTime(r.created_at)}</td>
                      <td className="table-td">
                        {r.status === 'checked_in' ? (
                          <span className="chip bg-emerald-50 text-emerald-700">已核销</span>
                        ) : (
                          <span className="chip bg-slate-100 text-slate-600">待核销</span>
                        )}
                      </td>
                      <td className="table-td text-right">
                        {r.status === 'registered' ? (
                          <button className="btn-soft !px-2.5 !py-1 !text-xs" onClick={() => manualCheckin(r)}>核销</button>
                        ) : (
                          <span className="text-xs text-slate-400">{r.checked_in_at ? fmtTime(r.checked_in_at) : '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}