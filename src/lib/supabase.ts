import { createClient } from '@supabase/supabase-js'

// 优先读取环境变量（本地 .env / Vercel Environment Variables）；
// 未配置时回退到已部署的公共项目地址与 anon key（anon key 本就随前端下发，数据安全由 RLS 保证）
const FALLBACK_URL = 'https://rgncklmxxrcdvncjqypk.supabase.co'
const FALLBACK_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJnbmNrbG14eHJjZHZuY2pxeXBrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMTg4NjksImV4cCI6MjExMjg5NDg2OX0.93Os617NqMd-7hXWPLOJSxDpCXAzIDJhBPPCtNvx7WY'

const url = (import.meta.env.VITE_SUPABASE_URL || FALLBACK_URL).trim()
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY).trim()

export const isConfigured = Boolean(url && anonKey)

export const supabase = createClient(
  isConfigured ? url : 'https://placeholder.supabase.co',
  isConfigured ? anonKey : 'placeholder-anon-key',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
)

/** 统一把 supabase 的错误对象转成中文可读文案 */
export function readError(err: unknown): string {
  const msg = (err as any)?.message || (err as any)?.error_description || String(err ?? '')
  const map: Record<string, string> = {
    'Invalid login credentials': '邮箱或密码不正确',
    'Email not confirmed': '邮箱还未验证，请联系管理员确认',
    'User already registered': '该邮箱已注册，请直接登录',
    'Password should be at least 6 characters': '密码至少需要 6 位',
    'duplicate key value violates unique constraint "registrations_event_id_user_id_key"': '你已报名该活动',
  }
  if (map[msg]) return map[msg]
  if (msg.includes('JWT')) return '登录状态已过期，请重新登录'
  if (msg.includes('Failed to fetch')) return '网络连接失败，请检查网络后重试'
  return msg || '操作失败，请稍后重试'
}