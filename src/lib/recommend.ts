import type { EventItem, EventStat, Registration } from './types'

/**
 * 智能匹配推荐引擎（可解释的多因子加权模型）
 *
 * score = 45 * 兴趣标签相似度(Jaccard) + 25 * 历史分类偏好
 *       + 20 * 活动热度(报名率)            + 10 * 时间新鲜度
 *
 * 之所以放在前端打分：单次只需对几十条候选活动计算，向量维度低，
 * 浏览器端即可毫秒级完成，也便于把每一项权重可视化给用户看。
 * 数据量增长后可整体迁移到数据库函数或向量检索服务，接口保持不变。
 */
export interface Suggestion {
  event: EventItem
  score: number
  reason: string
  matchedTags: string[]
}

const WEIGHT = { tag: 45, category: 25, heat: 20, freshness: 10 }

export function matchScore(
  event: EventItem,
  interests: string[],
  categoryAffinity: Record<number, number>,
  stat: EventStat | undefined,
): { score: number; matchedTags: string[]; breakdown: Record<string, number> } {
  const eventTags = (event.tags || []).map((t) => t.trim()).filter(Boolean)
  const myTags = interests.map((t) => t.trim()).filter(Boolean)

  const matchedTags = eventTags.filter((t) => myTags.includes(t))
  const union = new Set([...eventTags, ...myTags]).size || 1
  const tagScore = (matchedTags.length / union) * WEIGHT.tag

  const affinity = event.category_id ? categoryAffinity[event.category_id] || 0 : 0
  const maxAffinity = Math.max(1, ...Object.values(categoryAffinity))
  const categoryScore = (affinity / maxAffinity) * WEIGHT.category

  const signup = stat?.signup_count || 0
  const heat = event.capacity ? Math.min(1, signup / event.capacity) : 0
  const heatScore = heat * WEIGHT.heat

  const days = Math.max(0, (new Date(event.start_at).getTime() - Date.now()) / 86400000)
  const freshness = Math.max(0, 1 - Math.min(days, 30) / 30)
  const freshScore = freshness * WEIGHT.freshness

  const score = Math.round(tagScore + categoryScore + heatScore + freshScore)
  return {
    score: Math.max(score, 1),
    matchedTags,
    breakdown: {
      兴趣标签: Math.round(tagScore),
      历史偏好: Math.round(categoryScore),
      活动热度: Math.round(heatScore),
      时间新鲜度: Math.round(freshScore),
    },
  }
}

/** 依据用户已报名记录统计分类偏好权重 */
export function buildAffinity(myRegs: Registration[]) {
  const affinity: Record<number, number> = {}
  for (const r of myRegs) {
    if (r.status === 'cancelled') continue
    const cid = r.events?.category_id
    if (!cid) continue
    affinity[cid] = (affinity[cid] || 0) + 1
  }
  return affinity
}

export function recommend(
  events: EventItem[],
  myRegs: Registration[],
  interests: string[],
  stats: Record<string, EventStat>,
  limit = 6,
): Suggestion[] {
  const affinity = buildAffinity(myRegs)
  const joined = new Set(myRegs.filter((r) => r.status !== 'cancelled').map((r) => r.event_id))
  const now = Date.now()
  const candidates = events.filter(
    (e) => e.status === 'published' && new Date(e.start_at).getTime() > now - 3600_000 && !joined.has(e.id),
  )

  return candidates
    .map((event) => {
      const { score, matchedTags } = matchScore(event, interests, affinity, stats[event.id])
      const catName = event.categories?.name
      let reason = '同类活动最近热度很高'
      if (matchedTags.length) reason = `你关注「${matchedTags.slice(0, 2).join('、')}」，与活动标签高度契合`
      else if (catName && affinity[event.category_id || 0]) reason = `你常参加「${catName}」类活动`
      else if ((stats[event.id]?.signup_count || 0) > 0) reason = '同学报名踊跃，名额有限'
      return { event, score, reason, matchedTags }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}