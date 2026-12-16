export async function api(path, { body, method = body === undefined ? 'GET' : 'POST', signal, accessToken } = {}) {
  const headers = new Headers()
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await fetch('/api' + path, {
    method, signal, headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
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
export const updateBranch = (id, body, accessToken) => api(branchPath(id), { method: 'PUT', body, accessToken })
export const listSpaces = (id, signal) => api(branchPath(id) + '/spaces', { signal })
export const createSpace = (id, body, accessToken) => api(branchPath(id) + '/spaces', { body, accessToken })
export const updateSpace = (id, body, accessToken) => api(spacePath(id), { method: 'PUT', body, accessToken })
export const getOperatingHours = (id, signal) => api(branchPath(id) + '/operating-hours', { signal })
export const saveOperatingHours = (id, body, accessToken) => api(branchPath(id) + '/operating-hours', { method: 'PUT', body, accessToken })
export const getAvailability = (id, date, signal) => api('/reservations/availability/' + encodeURIComponent(id) + '?' + new URLSearchParams({ date }), { signal })
export const createReservation = (body, accessToken) => api('/reservations', { body, accessToken })
export const preparePayment = (body, accessToken) => api('/payments/prepare', { body, accessToken })
export const confirmPayment = (body, accessToken) => api('/payments/confirm', { body, accessToken })
export const failPayment = (body, accessToken) => api('/payments/fail', { body, accessToken })
export const sendEmailCode = (email) => api('/member/email/send', { body: { email } })
export const verifyEmailCode = (email, code) => api('/member/email/verify', { body: { email, code } })
export const signUp = (body) => api('/member/signup', { body })
export const login = (body) => api('/member/login', { body })
export const getCurrentMember = (accessToken, signal) => api('/member/me', { accessToken, signal })
