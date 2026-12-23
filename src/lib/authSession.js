import { useEffect, useState, useSyncExternalStore } from 'react'
import { getCurrentMember, updateCurrentMember, withdrawCurrentMember } from '../api/roomit'
import { getMemberSession, setMemberSession, subscribeToMemberSession } from './memberSession'

export function useAuthSession() {
  const session = useSyncExternalStore(subscribeToMemberSession, getMemberSession)
  const [profile, setProfile] = useState(null)
  const [profileRequest, setProfileRequest] = useState(0)

  useEffect(() => {
    if (!session) return

    const controller = new AbortController()
    getCurrentMember(session.accessToken, controller.signal)
      .then(({ member, canManageProfile }) => {
        if (!controller.signal.aborted) setProfile({ session, member, canManageProfile, unavailable: !member })
      })
      .catch(() => {
        if (!controller.signal.aborted && getMemberSession() === session) setProfile({ session, unavailable: true })
      })
    return () => controller.abort()
  }, [session, profileRequest])

  function login(result) {
    const { accessToken, expiresIn, name, id } = result ?? {}
    if (!accessToken || !name || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw new Error('로그인 응답을 확인할 수 없어요. 다시 시도해 주세요.')
    }
    setMemberSession({ accessToken, name, memberId: id, expiresAt: Date.now() + expiresIn * 1000 })
  }

  function logout() {
    setMemberSession(null)
  }

  function retryMemberProfile() {
    setProfile(null)
    setProfileRequest((request) => request + 1)
  }

  async function updateMemberProfile(fields) {
    const member = await updateCurrentMember(fields, session.accessToken)
    setProfile((current) => current?.session === session ? { ...current, member } : current)
  }

  async function withdrawMember(currentPassword) {
    await withdrawCurrentMember({ currentPassword }, session.accessToken)
    if (getMemberSession() === session) setMemberSession(null)
  }

  const currentProfile = session && profile?.session === session ? profile : null
  const memberProfile = currentProfile?.member
  return {
    memberName: memberProfile?.name ?? session?.name,
    memberId: memberProfile?.id ?? session?.memberId,
    memberProfile,
    canManageProfile: Boolean(currentProfile?.canManageProfile),
    retryMemberProfile,
    updateMemberProfile,
    withdrawMember,
    accessToken: session?.accessToken,
    isAdmin: memberProfile?.role === 'ADMIN',
    checkingRole: Boolean(session && !currentProfile),
    roleUnavailable: Boolean(currentProfile?.unavailable),
    login,
    logout,
  }
}
