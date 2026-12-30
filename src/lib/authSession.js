import { useEffect, useState, useSyncExternalStore } from 'react'
import { getCurrentMember, logoutMember, restoreMemberSession, updateCurrentMember, withdrawCurrentMember } from '../api/roomit'
import { navigate } from './navigation'
import { toast } from './toast'
import { getMemberSession, setMemberSession, subscribeToMemberSession } from './memberSession'

export function useAuthSession() {
  const session = useSyncExternalStore(subscribeToMemberSession, getMemberSession)
  const [profile, setProfile] = useState(null)
  const [restoring, setRestoring] = useState(() => !getMemberSession())
  const [loggingOut, setLoggingOut] = useState(false)
  const currentProfile = session && profile?.session === session ? profile : null

  useEffect(() => {
    if (!restoring) return

    let active = true
    restoreMemberSession().then((restored) => {
      if (!active) return
      if (restored && !getMemberSession()) {
        setProfile({ ...restored.profile, session: restored.session })
        setMemberSession(restored.session)
      }
      setRestoring(false)
    })
    return () => { active = false }
  }, [restoring])

  useEffect(() => {
    if (!session || currentProfile) return

    const controller = new AbortController()
    getCurrentMember(session.accessToken, controller.signal)
      .then(({ member, canManageProfile }) => {
        if (!controller.signal.aborted) setProfile({ session, member, canManageProfile, unavailable: !member })
      })
      .catch(() => {
        if (!controller.signal.aborted && getMemberSession() === session) setProfile({ session, unavailable: true })
      })
    return () => controller.abort()
  }, [session, currentProfile])

  function login(result) {
    const { accessToken, expiresIn, name, id } = result ?? {}
    if (!accessToken || !name || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw new Error('로그인 응답을 확인할 수 없어요. 다시 시도해 주세요.')
    }
    setMemberSession({ accessToken, name, memberId: id, expiresAt: Date.now() + expiresIn * 1000 })
  }

  async function logout() {
    setLoggingOut(true)
    try {
      // 로그인이 필요한 화면이 다시 로그인을 요구하지 않도록 세션을 지우기 직전에 홈으로 이동한다.
      await logoutMember(() => navigate('/'))
      toast('로그아웃했어요.')
    } catch (error) {
      // 연결 오류는 공통 토스트가 이미 알렸다.
      if (!(error instanceof TypeError)) toast('로그아웃할 수 없어요. 다시 시도해 주세요.', { error: true })
    } finally {
      setLoggingOut(false)
    }
  }

  function retryMemberProfile() {
    setProfile(null)
  }

  async function updateMemberProfile(fields) {
    const member = await updateCurrentMember(fields, session.accessToken)
    setProfile((current) => current?.session === session ? { ...current, member } : current)
  }

  async function withdrawMember(currentPassword) {
    await withdrawCurrentMember({ currentPassword }, session.accessToken)
    if (getMemberSession() === session) setMemberSession(null)
  }

  const memberProfile = currentProfile?.member
  return {
    restoring,
    loggingOut,
    memberName: memberProfile?.name ?? session?.name,
    memberId: memberProfile?.id ?? session?.memberId,
    memberProfile,
    canManageProfile: Boolean(currentProfile?.canManageProfile),
    retryMemberProfile,
    updateMemberProfile,
    withdrawMember,
    accessToken: session?.accessToken,
    isAdmin: memberProfile?.role === 'ADMIN',
    canManageBranches: ['ADMIN', 'BRANCH_ADMIN'].includes(memberProfile?.role),
    checkingRole: Boolean(session && !currentProfile),
    roleUnavailable: Boolean(currentProfile?.unavailable),
    login,
    logout,
  }
}
