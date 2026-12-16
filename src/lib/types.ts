export type Role = 'student' | 'organizer' | 'admin'

export interface Profile {
  id: string
  nickname: string
  student_no: string | null
  college: string | null
  grade: string | null
  role: Role
  interests: string[]
  created_at: string
}

export interface Category {
  id: number
  name: string
  emoji: string
  color: string
}

export type EventStatus = 'draft' | 'published' | 'closed' | 'cancelled'

export interface EventItem {
  id: string
  title: string
  subtitle: string | null
  description: string | null
  category_id: number | null
  tags: string[]
  venue: string
  start_at: string
  end_at: string
  signup_deadline: string
  capacity: number
  fee: number
  cover_emoji: string
  cover_theme: string
  organizer_id: string
  status: EventStatus
  need_volunteer: boolean
  view_count: number
  created_at: string
  categories?: Category | null
  organizer?: { nickname: string; college: string | null } | null
}

export type RegStatus = 'registered' | 'checked_in' | 'cancelled'

export interface Registration {
  id: string
  event_id: string
  user_id: string
  ticket_no: string
  status: RegStatus
  remark: string | null
  created_at: string
  cancelled_at: string | null
  checked_in_at: string | null
  checked_in_by: string | null
  events?: EventItem | null
  profiles?: { nickname: string; student_no: string | null; college: string | null } | null
}

export interface VolunteerPost {
  id: string
  event_id: string
  title: string
  duty: string | null
  quota: number
  work_hours: number
  volunteer_signups?: { id: string; user_id: string; status: string }[]
}

export interface VolunteerSignup {
  id: string
  post_id: string
  user_id: string
  status: 'applied' | 'approved' | 'finished' | 'cancelled'
  created_at: string
  volunteer_posts?: VolunteerPost & { events?: EventItem | null }
}

export interface Feedback {
  id: string
  event_id: string
  user_id: string
  rating: number
  content: string | null
  created_at: string
  profiles?: { nickname: string } | null
}

export interface EventStat {
  event_id: string
  signup_count: number
  checkin_count: number
  checkin_rate: number
}

export const EVENT_THEMES: Record<string, string> = {
  indigo: 'from-indigo-600 via-indigo-700 to-violet-800',
  sunset: 'from-orange-600 via-rose-700 to-rose-900',
  ocean: 'from-sky-600 via-cyan-700 to-teal-800',
  forest: 'from-emerald-600 via-emerald-700 to-teal-900',
  night: 'from-slate-800 via-slate-900 to-indigo-950',
  candy: 'from-fuchsia-600 via-purple-700 to-indigo-900',
}

export const COVER_EMOJIS = ['🎉', '🎤', '🏀', '💻', '🎨', '📚', '🚀', '🎬', '🎸', '🧪', '🌱', '🏆']

export const INTEREST_OPTIONS = [
  '技术', '学术', '文艺', '体育', '公益', '创业',
  '音乐', '摄影', '电竞', '社交', '演讲', '志愿',
]

export const ROLE_LABEL: Record<Role, string> = {
  student: '学生',
  organizer: '主办方',
  admin: '管理员',
}