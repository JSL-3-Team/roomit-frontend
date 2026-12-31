import { getMemberSession, getSessionCredentials, setMemberSession, updateSessionCredentials } from '../lib/memberSession.js'
import { navigate } from '../lib/navigation.js'
import { toast } from '../lib/toast.js'

// 응답을 받지 못한 요청은 서버에서 처리됐을 수도 있으므로 무조건 다시 시도하라고 안내하지 않는다.
const networkMessage = '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'

async function send(url, options) {
  try {
    return await fetch(url, options)
  } catch (error) {
    // 화면을 옮기며 취소한 요청은 알리지 않는다.
    if (!(error instanceof TypeError) || options.signal?.aborted) throw error
    toast(networkMessage, { error: true })
    throw new TypeError(networkMessage, { cause: error })
  }
}

async function request(path, { body, method = body === undefined ? 'GET' : 'POST', signal, accessToken, headers: extraHeaders } = {}) {
  const headers = new Headers(extraHeaders)
  const multipart = body instanceof FormData
  if (body !== undefined && !multipart) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await send('/api' + path, {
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

// 회원 권한이 바뀌거나 임시 비밀번호를 발급하면 백엔드가 기존 토큰을 모두 무효로 하고 이 메시지로 알린다. 응답에 별도 코드가 없어 메시지로 구분한다.
const roleChangedResponse = '권한이 변경되어 로그아웃되었습니다. 다시 로그인해 주세요.'
const roleChangedMessage = '회원 권한이나 비밀번호가 바뀌어 로그아웃됐어요. 다시 로그인해 주세요.'
const isRoleChanged = (error) => error.status === 401 && error.message === roleChangedResponse

const sessionExpiredMessage = '로그인이 만료됐어요. 다시 로그인해 주세요.'
// 로그인하지 않아도 볼 수 있는 화면. 로그인이 만료돼도 보던 화면에 그대로 둔다.
const publicPath = /^\/(search\/(map|list)|login|signup|password-reset|branches\/(?!new$)[\w-]+)?$/

function endSession(session, error, message, { keepPublicPage = false } = {}) {
  // 요청한 화면이 같은 오류를 토스트로 띄워도 겹치지 않도록 문구를 맞춘다.
  error.message = message
  if (logoutInFlight || getMemberSession() !== session) return
  const { pathname, search } = window.location
  if (!keepPublicPage || !publicPath.test(pathname)) {
    navigate('/login?' + new URLSearchParams({ returnTo: pathname + search }), { replace: true })
  }
  setMemberSession(null)
  toast(message, { error: true })
}

const endSessionForRoleChange = (session, error) => endSession(session, error, roleChangedMessage)

function refreshSession(session, rejectedToken) {
  const credentials = getSessionCredentials(session)
  if (!credentials || logoutInFlight) return null
  if (credentials.accessToken !== rejectedToken && credentials.expiresAt > Date.now()) return credentials
  if (refreshInFlight?.session === session) return refreshInFlight.promise

  const promise = requestSessionCredentials().then(({ accessToken, expiresAt }) => {
    return updateSessionCredentials(session, accessToken, expiresAt)
  }).catch((error) => {
    if (isRoleChanged(error)) endSessionForRoleChange(session, error)
    else if (error.status === 401 || error.status === 403) endSession(session, error, sessionExpiredMessage, { keepPublicPage: true })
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
    }).catch((error) => {
      if (isRoleChanged(error)) toast(roleChangedMessage, { error: true })
      return null
    }).finally(() => {
      restoreAttempt = undefined
    })
  }
  return restoreAttempt
}

export function logoutMember(beforeSignOut) {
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
    if (getMemberSession() === session) {
      beforeSignOut?.()
      setMemberSession(null)
    }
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
    if (isRoleChanged(error)) {
      endSessionForRoleChange(session, error)
      throw error
    }
    if (error.status !== 401 || signal?.aborted || getMemberSession() !== session) throw error
    return renewAndRequest()
  }
}

export const listBranches = (signal) => api('/branches', { signal })
// 메인 화면용. 운영 중인 지점만 내려준다.
export const listMainBranches = (signal) => api('/branches/main', { signal })
// 전체 관리자에게는 모든 지점, 지점 관리자에게는 맡은 지점만 내려준다.
export const listManagedBranches = (accessToken, signal) => api('/branch-admin/branches', { accessToken, signal })
const branchPath = (id) => '/branches/' + encodeURIComponent(id)
const spacePath = (id) => '/spaces/' + encodeURIComponent(id)
export const getBranch = (id, signal) => api(branchPath(id), { signal })
export const createBranch = (body, accessToken) => api('/branch-admin/branches', { body, accessToken })
export async function updateBranch(id, body, accessToken) {
  const path = '/admin' + branchPath(id)
  const saved = await api(path, { method: 'PUT', body, accessToken })
  if (saved.status === body.status) return saved
  const updated = await updateBranchStatus(id, body.status, accessToken)
  return { ...saved, status: updated.status }
}
export const updateBranchStatus = (id, status, accessToken) =>
  api('/branch-admin' + branchPath(id) + '/status', { method: 'PATCH', body: { status }, accessToken })
export const updateBranchPhone = (id, phoneNumber, accessToken) =>
  api('/branch-admin' + branchPath(id) + '/phone-number', { method: 'PATCH', body: { phoneNumber }, accessToken })
export const deleteBranch = (id, accessToken) => api('/admin' + branchPath(id), { method: 'DELETE', accessToken })
export const getBranchAdmin = (id, accessToken, signal) =>
  api('/admin' + branchPath(id) + '/admin-member', { accessToken, signal })
export async function updateBranchAdmin(id, branchAdminMemberId, accessToken) {
  const saved = await api('/admin' + branchPath(id) + '/admin-member', {
    method: 'PATCH', body: { branchAdminMemberId }, accessToken,
  })
  if (saved !== null && saved?.branchAdminMemberId !== branchAdminMemberId) {
    throw new Error('지점 관리자 지정 결과를 서버 응답에서 확인할 수 없어요.')
  }
}
function uploadImages(path, files, accessToken) {
  const body = new FormData()
  for (const file of files) body.append('files', file)
  return api(path + '/images', { body, accessToken })
}
const deleteImage = (path, imageId, accessToken) =>
  api(path + '/images/' + encodeURIComponent(imageId), { method: 'DELETE', accessToken })
export const uploadBranchImages = (id, files, accessToken) =>
  uploadImages('/branch-admin' + branchPath(id), files, accessToken)
export const deleteBranchImage = (id, imageId, accessToken) =>
  deleteImage('/branch-admin' + branchPath(id), imageId, accessToken)
export const listSpaces = (id, signal) => api(branchPath(id) + '/spaces', { signal })
export const getSpace = (id, signal) => api(spacePath(id), { signal })
// 전체 관리자와 지점 관리자는 공간을 저장하는 주소가 다르다.
export const createSpace = (branchId, body, { isAdmin, accessToken }) =>
  api((isAdmin ? '/admin' : '/branch-admin') + branchPath(branchId) + '/spaces', { body, accessToken })
export const updateSpace = (branchId, id, body, { isAdmin, accessToken }) =>
  api(isAdmin ? '/admin' + spacePath(id) : '/branch-admin' + branchPath(branchId) + spacePath(id), { method: 'PUT', body, accessToken })
export const deleteSpace = (branchId, id, accessToken) =>
  api('/branch-admin' + branchPath(branchId) + spacePath(id), { method: 'DELETE', accessToken })
// 공간 사진은 전체 관리자도 지점 관리자와 같은 주소를 쓴다.
export const uploadSpaceImages = (branchId, id, files, accessToken) =>
  uploadImages('/branch-admin' + branchPath(branchId) + spacePath(id), files, accessToken)
export const deleteSpaceImage = (branchId, id, imageId, accessToken) =>
  deleteImage('/branch-admin' + branchPath(branchId) + spacePath(id), imageId, accessToken)
export const getOperatingHours = (id, signal) => api(branchPath(id) + '/operating-hours', { signal })
export const saveOperatingHours = (id, body, accessToken) => api('/branch-admin' + branchPath(id) + '/operating-hours', { method: 'PUT', body, accessToken })
export const listHolidays = (id, range, signal) => api(branchPath(id) + '/holidays?' + new URLSearchParams(range), { signal })
export const createHoliday = (id, body, accessToken) => api('/branch-admin' + branchPath(id) + '/holidays', { body, accessToken })
export const deleteHoliday = (id, holidayId, accessToken) =>
  api('/branch-admin' + branchPath(id) + '/holidays/' + encodeURIComponent(holidayId), { method: 'DELETE', accessToken })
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
// 로그인하지 않아도 리뷰를 볼 수 있다. 로그인하면 내가 쓴 리뷰인지도 함께 알려준다.
const branchReviewsPath = (id, accessToken) => (accessToken ? '/user' : '') + branchPath(id) + '/reviews'
export const getBranchReviewSummary = (id, accessToken, signal) =>
  api(branchReviewsPath(id, accessToken) + '/summary', { accessToken, signal })
export const listBranchReviews = (id, page, accessToken, signal) =>
  api(branchReviewsPath(id, accessToken) + '?' + new URLSearchParams({ page, size: 5 }), { accessToken, signal })
export const listMyReviews = (accessToken, { page, size }, signal) =>
  api(reviewsPath + '?' + new URLSearchParams({ page, size }), { accessToken, signal })
export async function findReservationReview(reservationId, accessToken, signal) {
  for (let page = 0; ; page++) {
    const result = await listMyReviews(accessToken, { page, size: 50 }, signal)
    const review = result.content.find((item) => String(item.reservationId) === String(reservationId))
    if (review || !result.hasNext) return review ?? null
  }
}
export async function listReviewedReservationIds(accessToken, signal) {
  const ids = new Set()
  for (let page = 0; ; page++) {
    const result = await listMyReviews(accessToken, { page, size: 50 }, signal)
    for (const { reservationId } of result.content) ids.add(String(reservationId))
    if (!result.hasNext) return ids
  }
}
export const createReview = (body, accessToken) => api(reviewsPath, { body, accessToken })
export const updateReview = (id, body, accessToken) =>
  api(reviewsPath + '/' + encodeURIComponent(id), { method: 'PATCH', body, accessToken })
export const deleteReview = (id, accessToken) =>
  api(reviewsPath + '/' + encodeURIComponent(id), { method: 'DELETE', accessToken })
export const uploadReviewImages = (id, files, accessToken) =>
  uploadImages(reviewsPath + '/' + encodeURIComponent(id), files, accessToken)
export const deleteReviewImage = (id, imageId, accessToken) =>
  deleteImage(reviewsPath + '/' + encodeURIComponent(id), imageId, accessToken)
export const deleteAdminReview = (id, accessToken) =>
  api('/admin/reviews/' + encodeURIComponent(id), { method: 'DELETE', accessToken })
const commentsPath = (reviewId) => reviewsPath + '/' + encodeURIComponent(reviewId) + '/comments'
const commentPath = (id) => '/review-comments/' + encodeURIComponent(id)
export const listReviewComments = (reviewId, accessToken, signal) => api(commentsPath(reviewId), { accessToken, signal })
export const createReviewComment = (reviewId, content, accessToken) => api(commentsPath(reviewId), { body: { content }, accessToken })
export const updateReviewComment = (id, content, accessToken) =>
  api('/user' + commentPath(id), { method: 'PATCH', body: { content }, accessToken })
export const deleteReviewComment = (id, accessToken) => api('/user' + commentPath(id), { method: 'DELETE', accessToken })
export const deleteAdminReviewComment = (id, accessToken) => api('/admin' + commentPath(id), { method: 'DELETE', accessToken })
const myApplicationsPath = '/user/branch-admin-applications'
export const applyForBranchAdmin = (body, accessToken) => api(myApplicationsPath, { body, accessToken })
export const listMyBranchApplications = (accessToken, signal) => api(myApplicationsPath, { accessToken, signal })
const applicationsPath = '/admin/branch-admin-applications'
export function listBranchApplications(accessToken, { status, page, size }, signal) {
  const params = new URLSearchParams({ page, size })
  if (status) params.set('status', status)
  return api(applicationsPath + '?' + params, { accessToken, signal })
}
export const approveBranchApplication = (id, accessToken) =>
  api(applicationsPath + '/' + encodeURIComponent(id) + '/approve', { method: 'POST', accessToken })
export const rejectBranchApplication = (id, rejectReason, accessToken) =>
  api(applicationsPath + '/' + encodeURIComponent(id) + '/reject', { body: { rejectReason }, accessToken })
const adminReservationsPath = '/admin/reservations'
export function listAdminReservations(accessToken, { page, size, sort, memberId }, signal) {
  const params = new URLSearchParams({ page, size, sort })
  if (memberId) params.set('memberId', memberId)
  return api(adminReservationsPath + '?' + params, { accessToken, signal })
}
export const cancelAdminReservation = (id, accessToken) =>
  api(adminReservationsPath + '/' + encodeURIComponent(id) + '/cancel', { method: 'POST', accessToken })
// 담당 지점의 예약 API. 지점 관리자용 취소는 아직 서버에 없다. 목록에 결제가 함께 오면 취소할 수 있는 서버로 본다.
const branchReservationsPath = (branchId) => '/branch-admin' + branchPath(branchId) + '/reservations'
export const listBranchReservations = (branchId, accessToken, { page, size, sort }, signal) =>
  api(branchReservationsPath(branchId) + '?' + new URLSearchParams({ page, size, sort }), { accessToken, signal })
export const cancelBranchReservation = (branchId, id, cancelReason, accessToken) =>
  api(branchReservationsPath(branchId) + '/' + encodeURIComponent(id) + '/cancel', { body: { cancelReason }, accessToken })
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
export function listAdminMembers(accessToken, { page, size, keyword, state, field }, signal) {
  const params = new URLSearchParams({ page })
  if (size != null) params.set('size', size)
  if (keyword) params.set('keyword', keyword)
  if (state) params.set('state', state)
  if (field) params.set('field', field)
  return api(adminMembersPath + '?' + params, { accessToken, signal })
}
export const searchAdminMembersByEmail = (keyword, page, accessToken) =>
  listAdminMembers(accessToken, { page, keyword, field: 'EMAIL' })
export const getAdminMember = (id, accessToken, signal) =>
  api(adminMembersPath + '/' + encodeURIComponent(id), { accessToken, signal })
export const updateAdminMember = (id, body, accessToken) =>
  api(adminMembersPath + '/' + encodeURIComponent(id), { method: 'PATCH', body, accessToken })
export const withdrawAdminMember = (id, accessToken) =>
  api(adminMembersPath + '/' + encodeURIComponent(id), { method: 'DELETE', accessToken })
export const sendEmailCode = (email) => api('/member/email/send', { body: { email } })
export const verifyEmailCode = (email, code) => api('/member/email/verify', { body: { email, code } })
export const signUp = (body) => api('/member/signup', { body })
export const resetPassword = (body) => api('/member/password/reset', { body })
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
