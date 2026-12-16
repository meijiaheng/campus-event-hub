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
  const day = new Date(event.start_at).getDate()
  const month = new Date(event.start_at).getMonth() + 1

  return (
    <Link
      to={`/events/${event.id}`}
      className="group card card-hover flex flex-col overflow-hidden"
    >
      <div className={cn('relative h-[108px] bg-gradient-to-br px-4 py-3.5 text-white', themeClass(event.cover_theme))}>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,18,32,.18),rgba(11,18,32,.42))]" />
        <span className="absolute -right-2 -top-3 select-none text-[84px] leading-none opacity-[.18] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-3">
          {event.cover_emoji}
        </span>

        <div className="relative flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[11px] font-medium backdrop-blur">
            {event.categories?.emoji} {event.categories?.name || '综合'}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold backdrop-blur',
              joined ? 'bg-white text-brand-700' : 'bg-black/25 text-white',
            )}
          >
            {joined ? '✓ 已报名' : meta.text}
          </span>
        </div>

        <div className="relative mt-3 inline-flex items-baseline gap-1.5 rounded-xl bg-white/95 px-2.5 py-1 text-ink shadow-[0_6px_16px_-8px_rgba(11,18,32,.45)]">
          <span className="num text-[19px] font-semibold leading-none">{day}</span>
          <span className="text-[11px] font-medium text-slate-500">
            {month}月 · {fmtDate(event.start_at).replace(/^\d+月\d+日\s*/, '')} {fmtTime(event.start_at)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="line-clamp-2 text-[14.5px] font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-brand-700">
            {event.title}
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-slate-500">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden>
              <path d="M8 14s5-4.2 5-8A5 5 0 003 6c0 3.8 5 8 5 8z" stroke="currentColor" strokeWidth="1.3" fill="none" />
              <circle cx="8" cy="6" r="1.6" stroke="currentColor" strokeWidth="1.3" fill="none" />
            </svg>
            <span className="truncate">{event.venue}</span>
          </p>
        </div>

        {suggestion && (
          <div className="rounded-xl border border-brand-100 bg-brand-50/70 px-3 py-2">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-brand-700">AI 匹配 {suggestion.score}%</span>
              <span className="text-brand-500/80">为你推荐</span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-brand-600/80">{suggestion.reason}</p>
          </div>
        )}

        {!!event.tags?.length && (
          <div className="flex flex-wrap gap-1">
            {event.tags.slice(0, 3).map((t) => (
              <span
                key={t}
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[11px] font-medium',
                  suggestion?.matchedTags.includes(t) ? 'bg-brand-100 text-brand-700' : 'bg-slate-100/80 text-slate-500',
                )}
              >
                #{t}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-1">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="num text-slate-500">
              {signup}
              <span className="text-slate-300"> / </span>
              {event.capacity}
            </span>
            <span className={cn('font-medium', full ? 'text-amber-600' : 'text-slate-400')}>
              {ended ? '已结束' : full ? '名额已满' : countdown(event.signup_deadline)}
            </span>
          </div>
          <Progress value={signup} total={event.capacity} tone={pct(signup, event.capacity) > 85 ? 'amber' : 'indigo'} />
        </div>
      </div>
    </Link>
  )
}