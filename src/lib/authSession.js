import { useEffect, useState } from 'react'
import { getCurrentMember, updateCurrentMember, withdrawCurrentMember } from '../api/roomit'

const storageKey = 'roomit-auth-v1'

function readSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(storageKey))
    if (session?.accessToken && session.name && session.expiresAt > Date.now()) return session
  } catch {
    return null
  }
  return null
}

export function useAuthSession() {
  const [session, setSession] = useState(readSession)
  const [profile, setProfile] = useState(null)
  const [profileRequest, setProfileRequest] = useState(0)

  useEffect(() => {
    if (!session) {
      sessionStorage.removeItem(storageKey)
      return
    }

    const controller = new AbortController()
    const endSession = () => setSession((current) => current === session ? null : current)
    const timeout = window.setTimeout(endSession, session.expiresAt - Date.now())
    getCurrentMember(session.accessToken, controller.signal)
      .then(({ member, canManageProfile }) => {
        if (!controller.signal.aborted) setProfile({ session, member, canManageProfile, unavailable: !member })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 401 || error.status === 403) endSession()
        else setProfile({ session, unavailable: true })
      })
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [session, profileRequest])

  function login(result) {
    const { accessToken, expiresIn, name, id } = result ?? {}
    if (!accessToken || !name || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw new Error('로그인 응답을 확인할 수 없어요. 다시 시도해 주세요.')
    }
    const next = { accessToken, name, memberId: id, expiresAt: Date.now() + expiresIn * 1000 }
    sessionStorage.setItem(storageKey, JSON.stringify(next))
    setSession(next)
  }

  function logout() {
    sessionStorage.removeItem(storageKey)
    setSession(null)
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
    setSession((current) => current === session ? null : current)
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
