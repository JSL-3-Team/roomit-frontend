import { getMemberSession, getSessionCredentials, setMemberSession, updateSessionCredentials } from '../lib/memberSession.js'

async function request(path, { body, method = body === undefined ? 'GET' : 'POST', signal, accessToken, headers: extraHeaders } = {}) {
  const headers = new Headers(extraHeaders)
  const multipart = body instanceof FormData
  if (body !== undefined && !multipart) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await fetch('/api' + path, {
    method, signal, headers, credentials: 'same-origin',
    body: multipart ? body : body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload) {
    const error = new Error(payload?.message || '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.')
    error.status = response.status
    throw error
  }
  return payload.data
}

const refreshPath = '/member/refresh'
const refreshHeaders = { 'X-Requested-With': 'XMLHttpRequest' }
let refreshInFlight
let restoreAttempt
let logoutInFlight

async function requestSessionCredentials(signal) {
  const data = await request(refreshPath, { method: 'POST', headers: refreshHeaders, signal })
  const { accessToken, expiresIn } = data ?? {}
  if (typeof accessToken !== 'string' || !accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    throw new Error('토큰 갱신 응답을 확인할 수 없어요. 다시 시도해 주세요.')
  }
  return { accessToken, expiresAt: Date.now() + expiresIn * 1000 }
}

function refreshSession(session, rejectedToken) {
  const credentials = getSessionCredentials(session)
  if (!credentials || logoutInFlight) return null
  if (credentials.accessToken !== rejectedToken && credentials.expiresAt > Date.now()) return credentials
  if (refreshInFlight?.session === session) return refreshInFlight.promise

  const promise = requestSessionCredentials().then(({ accessToken, expiresAt }) => {
    return updateSessionCredentials(session, accessToken, expiresAt)
  }).catch((error) => {
    if (!logoutInFlight && (error.status === 401 || error.status === 403) && getMemberSession() === session) setMemberSession(null)
    throw error
  }).finally(() => {
    if (refreshInFlight?.promise === promise) refreshInFlight = undefined
  })
  refreshInFlight = { session, promise }
  return promise
}

export function restoreMemberSession() {
  if (!restoreAttempt) {
    const signal = AbortSignal.timeout(10_000)
    restoreAttempt = requestSessionCredentials(signal).then(async (credentials) => {
      const profile = await requestCurrentMember(request, credentials.accessToken, signal)
      if (!profile.member?.name || profile.member.id == null) return null
      const session = { ...credentials, name: profile.member.name, memberId: profile.member.id }
      return { session, profile }
    }).catch(() => null).finally(() => {
      restoreAttempt = undefined
    })
  }
  return restoreAttempt
}

export function logoutMember() {
  const session = getMemberSession()
  if (!session) return

  logoutInFlight ??= Promise.resolve(refreshInFlight?.promise).catch(() => undefined).then(async () => {
    const credentials = getSessionCredentials(session)
    if (!credentials) return
    await request(refreshPath, {
      method: 'DELETE',
      headers: refreshHeaders,
      accessToken: credentials.expiresAt > Date.now() ? credentials.accessToken : undefined,
    })
    if (getMemberSession() === session) setMemberSession(null)
  }).finally(() => {
    logoutInFlight = undefined
  })
  return logoutInFlight
}

export async function api(path, options = {}) {
  if (!options.accessToken) return request(path, options)

  const session = getMemberSession()
  if (options.accessToken !== session?.accessToken) {
    throw new DOMException('The member session changed.', 'AbortError')
  }

  const { signal } = options
  signal?.throwIfAborted()
  const credentials = getSessionCredentials(session)
  const renewAndRequest = async () => {
    const renewed = await refreshSession(session, credentials.accessToken)
    signal?.throwIfAborted()
    if (!renewed || logoutInFlight || getMemberSession() !== session) {
      throw new DOMException('The member session changed.', 'AbortError')
    }
    return request(path, { ...options, accessToken: renewed.accessToken })
  }

  if (credentials.expiresAt <= Date.now()) return renewAndRequest()
  try {
    return await request(path, { ...options, accessToken: credentials.accessToken })
  } catch (error) {
    if (error.status !== 401 || signal?.aborted || getMemberSession() !== session) throw error
    return renewAndRequest()
  }
}

export const listBranches = (signal) => api('/branches', { signal })
const branchPath = (id) => '/branches/' + encodeURIComponent(id)
const spacePath = (id) => '/spaces/' + encodeURIComponent(id)
export const getBranch = (id, signal) => api(branchPath(id), { signal })
export const createBranch = (body, accessToken) => api('/admin/branches', { body, accessToken })
export async function updateBranch(id, body, accessToken) {
  const path = '/admin' + branchPath(id)
  const saved = await api(path, { method: 'PUT', body, accessToken })
  if (saved.status === body.status) return saved
  const updated = await api(path + '/status', { method: 'PATCH', body: { status: body.status }, accessToken })
  return { ...saved, status: updated.status }
}
export const updateBranchAdmin = (id, branchAdminMemberId, accessToken) =>
  api('/admin' + branchPath(id) + '/admin-member', {
    method: 'PATCH', body: { branchAdminMemberId }, accessToken,
  })
export function uploadBranchImages(id, files, accessToken) {
  const body = new FormData()
  for (const file of files) body.append('files', file)
  return api('/admin' + branchPath(id) + '/images', { body, accessToken })
}
export const listSpaces = (id, signal) => api(branchPath(id) + '/spaces', { signal })
export const getSpace = (id, signal) => api(spacePath(id), { signal })
export const createSpace = (id, body, accessToken) => api('/admin' + branchPath(id) + '/spaces', { body, accessToken })
export const updateSpace = (id, body, accessToken) => api('/admin' + spacePath(id), { method: 'PUT', body, accessToken })
export const getOperatingHours = (id, signal) => api(branchPath(id) + '/operating-hours', { signal })
export const saveOperatingHours = (id, body, accessToken) => api('/branch-admin' + branchPath(id) + '/operating-hours', { method: 'PUT', body, accessToken })
export const getAvailability = (id, date, signal) => api('/space/availability/' + encodeURIComponent(id) + '?' + new URLSearchParams({ date }), { signal })
const reservationsPath = '/user/reservations'
export const createReservation = (body, accessToken) => api(reservationsPath, { body, accessToken })
export const listReservations = (accessToken, { page, size, sort }, signal) =>
  api(reservationsPath + '?' + new URLSearchParams({ page, size, sort }), { accessToken, signal })
export const getReservation = (id, accessToken, signal) =>
  api(reservationsPath + '/' + encodeURIComponent(id), { accessToken, signal })
export const cancelReservation = (id, accessToken) =>
  api(reservationsPath + '/' + encodeURIComponent(id) + '/cancel', { method: 'POST', accessToken })
const reviewsPath = '/user/reviews'
const branchReviewsPath = (id) => '/user' + branchPath(id) + '/reviews'
export const getBranchReviewSummary = (id, accessToken, signal) =>
  api(branchReviewsPath(id) + '/summary', { accessToken, signal })
export const listBranchReviews = (id, page, accessToken, signal) =>
  api(branchReviewsPath(id) + '?' + new URLSearchParams({ page, size: 5 }), { accessToken, signal })
export async function findReservationReview(reservationId, accessToken, signal) {
  for (let page = 0; ; page++) {
    const result = await api(reviewsPath + '?' + new URLSearchParams({ page, size: 50 }), { accessToken, signal })
    const review = result.content.find((item) => String(item.reservationId) === String(reservationId))
    if (review || !result.hasNext) return review ?? null
  }
}
export const createReview = (body, accessToken) => api(reviewsPath, { body, accessToken })
export const updateReview = (id, body, accessToken) =>
  api(reviewsPath + '/' + encodeURIComponent(id), { method: 'PATCH', body, accessToken })
export const deleteReview = (id, accessToken) =>
  api(reviewsPath + '/' + encodeURIComponent(id), { method: 'DELETE', accessToken })
const adminReservationsPath = '/admin/reservations'
export function listAdminReservations(accessToken, { page, size, sort, memberId }, signal) {
  const params = new URLSearchParams({ page, size, sort })
  if (memberId) params.set('memberId', memberId)
  return api(adminReservationsPath + '?' + params, { accessToken, signal })
}
export const cancelAdminReservation = (id, accessToken) =>
  api(adminReservationsPath + '/' + encodeURIComponent(id) + '/cancel', { method: 'POST', accessToken })
const paymentsPath = '/user/payments'
export const listPayments = (accessToken, signal) => api(paymentsPath, { accessToken, signal })
export const preparePayment = (body, accessToken) => api(paymentsPath + '/prepare', { body, accessToken })
export const confirmPayment = (body, accessToken) => api(paymentsPath + '/confirm', { body, accessToken })
export const failPayment = (body, accessToken) => api(paymentsPath + '/fail', { body, accessToken })
export const cancelPayment = (body, accessToken) => api(paymentsPath + '/cancel', { body, accessToken })
const adminPaymentsPath = '/admin/payments'
export const listAdminPayments = (reservationIds, accessToken, signal) =>
  api(adminPaymentsPath + '?' + new URLSearchParams({ reservationIds: reservationIds.join(',') }), { accessToken, signal })
export const cancelAdminPayment = (body, accessToken) => api(adminPaymentsPath + '/cancel', { body, accessToken })
const adminMembersPath = '/admin/members'
export const searchAdminMembersByEmail = (keyword, page, accessToken) =>
  api(adminMembersPath + '?' + new URLSearchParams({ field: 'EMAIL', keyword, page }), { accessToken })
export const getAdminMember = (id, accessToken, signal) =>
  api(adminMembersPath + '/' + encodeURIComponent(id), { accessToken, signal })
export const sendEmailCode = (email) => api('/member/email/send', { body: { email } })
export const verifyEmailCode = (email, code) => api('/member/email/verify', { body: { email, code } })
export const signUp = (body) => api('/member/signup', { body })
export const login = (body) => api('/member/login', { body })
const profilePath = '/user/member/profile'
async function requestCurrentMember(send, accessToken, signal) {
  try {
    return { member: await send(profilePath, { accessToken, signal }), canManageProfile: true }
  } catch (error) {
    if (error.status !== 404 && error.status !== 405) throw error
    return { member: await send('/member/me', { accessToken, signal }), canManageProfile: false }
  }
}
export const getCurrentMember = (accessToken, signal) => requestCurrentMember(api, accessToken, signal)
export const updateCurrentMember = (body, accessToken) => api(profilePath, { method: 'PATCH', body, accessToken })
export const withdrawCurrentMember = (body, accessToken) => api(profilePath, { method: 'DELETE', body, accessToken })
