export async function api(path, { body, method = body === undefined ? 'GET' : 'POST', signal, accessToken } = {}) {
  const headers = new Headers()
  const multipart = body instanceof FormData
  if (body !== undefined && !multipart) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await fetch('/api' + path, {
    method, signal, headers,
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

export const listBranches = (signal) => api('/branches', { signal })
const branchPath = (id) => '/branches/' + encodeURIComponent(id)
const spacePath = (id) => '/spaces/' + encodeURIComponent(id)
export const getBranch = (id, signal) => api(branchPath(id), { signal })
export const createBranch = (body, accessToken) => api('/branches', { body, accessToken })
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
export const createSpace = (id, body, accessToken) => api(branchPath(id) + '/spaces', { body, accessToken })
export const updateSpace = (id, body, accessToken) => api(spacePath(id), { method: 'PUT', body, accessToken })
export const getOperatingHours = (id, signal) => api(branchPath(id) + '/operating-hours', { signal })
export const saveOperatingHours = (id, body, accessToken) => api(branchPath(id) + '/operating-hours', { method: 'PUT', body, accessToken })
export const getAvailability = (id, date, signal) => api('/space/availability/' + encodeURIComponent(id) + '?' + new URLSearchParams({ date }), { signal })
const reservationsPath = '/user/reservations'
export const createReservation = (body, accessToken) => api(reservationsPath, { body, accessToken })
export const listReservations = (accessToken, { page, size, sort }, signal) =>
  api(reservationsPath + '?' + new URLSearchParams({ page, size, sort }), { accessToken, signal })
export const getReservation = (id, accessToken, signal) =>
  api(reservationsPath + '/' + encodeURIComponent(id), { accessToken, signal })
export const cancelReservation = (id, accessToken) =>
  api(reservationsPath + '/' + encodeURIComponent(id) + '/cancel', { method: 'POST', accessToken })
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
export async function getCurrentMember(accessToken, signal) {
  try {
    return { member: await api(profilePath, { accessToken, signal }), canManageProfile: true }
  } catch (error) {
    if (error.status !== 404 && error.status !== 405) throw error
    return { member: await api('/member/me', { accessToken, signal }), canManageProfile: false }
  }
}
export const updateCurrentMember = (body, accessToken) => api(profilePath, { method: 'PATCH', body, accessToken })
export const withdrawCurrentMember = (body, accessToken) => api(profilePath, { method: 'DELETE', body, accessToken })
