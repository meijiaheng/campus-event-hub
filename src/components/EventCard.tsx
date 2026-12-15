import { Link } from 'react-router-dom'
import type { EventItem, EventStat } from '../lib/types'
import { cn, countdown, fmtDate, fmtTime, pct, statusMeta, themeClass } from '../lib/utils'
import { Progress } from './ui'
import type { Suggestion } from '../lib/recommend'

export default function EventCard({
  event,
  stat,
  suggestion,
  joined,
}: {
  event: EventItem
  stat?: EventStat
  suggestion?: Suggestion
  joined?: boolean
}) {
  const signup = stat?.signup_count ?? 0
  const full = signup >= event.capacity
  const meta = statusMeta(event.status, event.signup_deadline, full)
  const ended = new Date(event.end_at).getTime() < Date.now()

  return (
    <Link
      to={`/events/${event.id}`}
      className="group card flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lift"
    >
      <div className={cn('relative h-32 bg-gradient-to-br p-4 text-white', themeClass(event.cover_theme))}>
        <span className="absolute -right-3 -top-4 select-none text-[92px] leading-none opacity-25 transition-transform duration-500 group-hover:scale-110">
          {event.cover_emoji}
        </span>
        <div className="relative flex items-start justify-between gap-2">
          <span className="chip bg-white/25 text-white backdrop-blur">{event.categories?.emoji} {event.categories?.name || '综合'}</span>
          <span className={cn('chip', joined ? 'bg-white text-indigo-700' : 'bg-black/25 text-white backdrop-blur')}>
            {joined ? '已报名' : meta.text}
          </span>
        </div>
        <div className="relative mt-6 flex items-end gap-2">
          <span className="text-3xl font-bold leading-none">{new Date(event.start_at).getDate()}</span>
          <span className="pb-0.5 text-xs font-medium opacity-90">
            {fmtDate(event.start_at).replace(/\d+月\d+日\s*/, '')} · {fmtTime(event.start_at)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink transition group-hover:text-indigo-700">{event.title}</h3>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
            <span>📍</span>
            <span className="truncate">{event.venue}</span>
          </p>
        </div>

        {suggestion && (
          <div className="rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 px-3 py-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-indigo-700">AI 匹配度 {suggestion.score}%</span>
              <span className="text-indigo-400">为你推荐</span>
            </div>
            <p className="mt-1 line-clamp-1 text-[11px] text-indigo-600/80">{suggestion.reason}</p>
          </div>
        )}

        {!!event.tags?.length && (
          <div className="flex flex-wrap gap-1">
            {event.tags.slice(0, 3).map((t) => (
              <span key={t} className={cn('chip bg-slate-100 text-[11px] text-slate-600', suggestion?.matchedTags.includes(t) && 'bg-indigo-100 text-indigo-700')}>
                #{t}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
            <span>已报名 {signup}/{event.capacity}</span>
            <span className={cn(full && 'text-amber-600')}>{ended ? '已结束' : full ? '名额已满' : countdown(event.signup_deadline)}</span>
          </div>
          <Progress value={signup} total={event.capacity} tone={pct(signup, event.capacity) > 85 ? 'amber' : 'indigo'} />
        </div>
      </div>
    </Link>
  )
}