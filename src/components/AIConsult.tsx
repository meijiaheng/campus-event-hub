import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/Auth'
import { recommend } from '../lib/recommend'
import { ROLE_LABEL, type EventItem, type EventStat } from '../lib/types'
import { cn, fmtRange } from '../lib/utils'

/**
 * AI 咨询面板（右侧抽屉）
 *
 * 数据流：前端收集「当前用户画像 + 在售活动 + 智能匹配 Top3」拼成上下文，
 * 与最近若干轮对话一起 POST 到 /api/ai-consult；服务端拼装系统提示词后
 * 调用硅基流动流式接口，并把增量文本原样透传回来，前端边收边渲染。
 * 密钥只存在于 Vercel 环境变量，浏览器侧拿不到。
 */
interface Msg {
  role: 'user' | 'assistant'
  content: string
  error?: boolean
}

const QUICK_ASKS = ['这周有哪些值得参加的活动？', '电子票怎么核销？', '怎么取消报名？', '志愿者岗位怎么报名？']

const GREETING =
  '你好，我是校园活动汇的 AI 助手 🤖\n可以问我：有什么活动值得参加、电子票怎么核销、志愿者怎么报名、活动怎么办得更好。'

async function buildContext(profile: ReturnType<typeof useAuth>['profile']) {
  const { data } = await supabase
    .from('events')
    .select('id,title,tags,venue,start_at,end_at,capacity,category_id,status,categories(name)')
    .eq('status', 'published')
    .order('start_at')
    .limit(12)

  const list = (data ?? []) as unknown as EventItem[]
  const stats: Record<string, EventStat> = {}
  if (list.length) {
    const { data: rows } = await supabase.rpc('event_stats', { p_event_ids: list.map((e) => e.id) })
    for (const row of (rows ?? []) as EventStat[]) stats[row.event_id] = row
  }

  const parts: string[] = []
  if (profile) {
    parts.push(
      `当前用户：${profile.nickname}（${ROLE_LABEL[profile.role]}${
        profile.college ? '，' + profile.college : ''
      }）；兴趣标签：${(profile.interests || []).join('、') || '未填写'}`,
    )
  } else {
    parts.push('当前用户：未登录访客')
  }
  parts.push(
    `在售活动（${list.length} 场）：\n` +
      (list
        .map(
          (e, i) =>
            `${i + 1}. ${e.title}｜${(e as any).categories?.name || '综合'}｜${fmtRange(e.start_at, e.end_at)}｜${
              e.venue
            }｜报名 ${stats[e.id]?.signup_count ?? 0}/${e.capacity}｜标签 ${(e.tags || []).join('/') || '无'}`,
        )
        .join('\n') || '暂无在售活动'),
  )

  if (profile?.interests?.length && list.length) {
    const top = recommend(list, [], profile.interests, stats, 3)
    if (top.length) {
      parts.push(`系统智能匹配 Top3：${top.map((t) => `${t.event.title}（${t.score} 分：${t.reason}）`).join('；')}`)
    }
  }
  return parts.join('\n\n')
}

export default function AIConsult({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile } = useAuth()
  const [messages, setMessages] = useState<Msg[]>([{ role: 'assistant', content: GREETING }])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [context, setContext] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  // 抽屉首次打开时抓取一次平台数据，作为大模型的事实依据，避免它瞎编活动
  useEffect(() => {
    if (!open || context) return
    buildContext(profile)
      .then(setContext)
      .catch(() => setContext(''))
  }, [open, context, profile])

  useEffect(() => {
    if (!open) return
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open, pending])

  useEffect(() => () => abortRef.current?.abort(), [])

  const ask = useCallback(
    async (text: string) => {
      const question = text.trim()
      if (!question || pending) return
      setInput('')
      const history = [...messages.filter((m) => !m.error), { role: 'user' as const, content: question }]
      setMessages([...history, { role: 'assistant', content: '' }])
      setPending(true)

      const controller = new AbortController()
      abortRef.current = controller
      try {
        const res = await fetch('/api/ai-consult', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: history.slice(-8), context }),
          signal: controller.signal,
        })

        if (!res.ok || !res.body) {
          const detail = await res.json().catch(() => ({}) as { error?: string })
          throw new Error(detail?.error || `AI 服务返回 ${res.status}`)
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let answer = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          answer += decoder.decode(value, { stream: true })
          setMessages((prev) => {
            const next = [...prev]
            next[next.length - 1] = { role: 'assistant', content: answer }
            return next
          })
        }
        if (!answer.trim()) throw new Error('AI 未返回内容，请重试')
      } catch (err) {
        const msg = err instanceof DOMException && err.name === 'AbortError' ? '已停止生成' : (err as Error).message
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          next[next.length - 1] = last?.content
            ? { ...last, content: last.content + `\n\n（${msg}）` }
            : { role: 'assistant', content: `⚠️ ${msg}`, error: true }
          return next
        })
      } finally {
        abortRef.current = null
        setPending(false)
      }
    },
    [context, messages, pending],
  )

  if (!open) return null

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-slate-900/25 backdrop-blur-[2px]" onClick={onClose} />

      <aside className="fixed inset-y-0 right-0 z-[61] flex w-full max-w-[26rem] animate-slideIn flex-col border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-sky-500 text-lg shadow-lift">
            🤖
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">AI 咨询</p>
            <p className="truncate text-[11px] text-slate-500">硅基流动 · 校园活动助手</p>
          </div>
          {pending && (
            <button onClick={() => abortRef.current?.abort()} className="chip bg-slate-100 text-slate-600 hover:bg-slate-200">
              停止
            </button>
          )}
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            ✕
          </button>
        </header>

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((m, i) => (
            <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed',
                  m.role === 'user'
                    ? 'rounded-br-md bg-indigo-600 text-white'
                    : m.error
                      ? 'rounded-bl-md bg-rose-50 text-rose-700'
                      : 'rounded-bl-md bg-slate-100 text-slate-800',
                )}
              >
                {m.content || (pending && i === messages.length - 1 ? '思考中…' : '')}
              </div>
            </div>
          ))}

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_ASKS.map((q) => (
                <button key={q} onClick={() => ask(q)} className="chip border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700">
                  {q}
                </button>
              ))}
            </div>
          )}

        </div>

        <footer className="border-t border-slate-100 px-3 py-3">
          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void ask(input)
                }
              }}
              rows={1}
              placeholder="问活动、问票务、问玩法… Enter 发送"
              className="max-h-28 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-[13px] outline-none placeholder:text-slate-400"
            />
            <button
              onClick={() => void ask(input)}
              disabled={pending || !input.trim()}
              className="btn-primary !rounded-xl !px-3 !py-2 text-[13px]"
            >
              发送
            </button>
          </div>
          <p className="mt-1.5 text-center text-[10px] text-slate-400">回答由 AI 生成，仅作参考；票务与名额以系统数据为准</p>
        </footer>
      </aside>
    </>
  )
}