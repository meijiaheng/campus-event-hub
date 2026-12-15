import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile, Role } from '../lib/types'

interface SignUpPayload {
  email: string
  password: string
  nickname: string
  student_no?: string
  college?: string
  grade?: string
  role: Role
  interests: string[]
}

interface AuthValue {
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (payload: SignUpPayload) => Promise<{ needConfirm: boolean }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  updateProfile: (patch: Partial<Profile>) => Promise<void>
  isManager: boolean
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (uid: string, email?: string) => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    if (error) throw error
    if (data) {
      setProfile(data as Profile)
      return
    }
    // 兜底：触发器未生成档案时，前端补建一条
    const fallback = {
      id: uid,
      nickname: email?.split('@')[0] || '新同学',
      role: 'student' as Role,
      interests: [],
    }
    const { data: created } = await supabase.from('profiles').insert(fallback).select().single()
    setProfile((created as Profile) ?? (fallback as Profile))
  }, [])

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      setSession(data.session)
      if (data.session?.user) {
        try {
          await loadProfile(data.session.user.id, data.session.user.email)
        } catch {
          /* 忽略首次加载异常，页面会提示 */
        }
      }
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next?.user) {
        void loadProfile(next.user.id, next.user.email)
      } else {
        setProfile(null)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data.user) await loadProfile(data.user.id, data.user.email)
  }, [loadProfile])

  const signUp = useCallback(async (payload: SignUpPayload) => {
    const { data, error } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: {
          nickname: payload.nickname,
          student_no: payload.student_no || null,
          college: payload.college || null,
          grade: payload.grade || null,
          role: payload.role,
          interests: payload.interests,
        },
      },
    })
    if (error) throw error
    const needConfirm = !data.session
    if (data.session && data.user) await loadProfile(data.user.id, data.user.email)
    return { needConfirm }
  }, [loadProfile])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setProfile(null)
    setSession(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (session?.user) await loadProfile(session.user.id, session.user.email)
  }, [session, loadProfile])

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    if (!session?.user) return
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', session.user.id)
      .select()
      .single()
    if (error) throw error
    setProfile(data as Profile)
  }, [session])

  const value = useMemo<AuthValue>(
    () => ({
      session,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      updateProfile,
      isManager: profile?.role === 'organizer' || profile?.role === 'admin',
    }),
    [session, profile, loading, signIn, signUp, signOut, refreshProfile, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}