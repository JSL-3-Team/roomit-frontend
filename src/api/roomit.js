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
export const getBranch = (id, signal) => api('/branches/' + encodeURIComponent(id), { signal })
export const createBranch = (body, accessToken) => api('/branches', { body, accessToken })
export const createReservation = (body) => api('/reservations', { body })
export const preparePayment = (body) => api('/payments/prepare', { body })
export const confirmPayment = (body) => api('/payments/confirm', { body })
export const failPayment = (body) => api('/payments/fail', { body })
export const sendEmailCode = (email) => api('/member/email/send', { body: { email } })
export const verifyEmailCode = (email, code) => api('/member/email/verify', { body: { email, code } })
export const signUp = (body) => api('/member/signup', { body })
export const login = (body) => api('/member/login', { body })
export const getCurrentMember = (accessToken, signal) => api('/member/me', { accessToken, signal })
