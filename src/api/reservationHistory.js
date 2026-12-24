import { getBranch, getReservation, getSpace, listAdminPayments, listAdminReservations, listManagedReservations, listReservations } from './roomit'
import { reservationStatus } from '../lib/booking'
import { getBranchPhotos } from '../lib/branchPhotos'

export const pageSize = 5

// 예약 응답에는 공간 ID만 있으므로 현재 화면에 필요한 공간과 지점만 조회한다.
async function withSpaces(items, signal) {
  const spaces = new Map()
  const branches = new Map()
  return Promise.all(items.map(async (item) => {
    const { spaceId } = item
    if (!spaces.has(spaceId)) spaces.set(spaceId, getSpace(spaceId, signal).catch(() => null))
    const space = await spaces.get(spaceId)
    const branchId = space?.branchId
    if (branchId && !branches.has(branchId)) {
      branches.set(branchId, getBranch(branchId, signal).catch(() => null))
    }
    const branch = await branches.get(branchId)
    return {
      ...item, branchId, branchName: branch?.name ?? '예약 공간',
      roomName: space?.name ?? `공간 #${spaceId}`, image: branch && getBranchPhotos(branch)[0],
    }
  }))
}

export async function loadBooking(id, accessToken, signal) {
  const item = await getReservation(id, accessToken, signal)
  const [booking] = await withSpaces([item], signal)
  return booking
}

export async function loadAdminReservations(accessToken, query, signal) {
  const result = await listAdminReservations(accessToken, query, signal)
  if (!result.content.length) return { ...result, items: [] }

  const reservationIds = result.content.map((item) => item.id)
  const [bookings, payments] = await Promise.all([
    withSpaces(result.content, signal),
    listAdminPayments(reservationIds, accessToken, signal).catch(() => null),
  ])
  if (!payments) return { ...result, items: bookings }

  const byReservation = new Map(payments.map((payment) => [String(payment.reservationId), payment]))
  return { ...result, items: bookings.map((item) => ({ ...item, payment: byReservation.get(String(item.id)) ?? null })) }
}

// 서버에 결제 상태 필터가 없어 전체 예약을 순회하며 환불할 수 있는(결제 완료) 예약만 모은다.
export async function loadAdminRefunds(accessToken, { page, size, sort, memberId }, signal) {
  const refundable = []
  for (let index = 0; ; index++) {
    const result = await listAdminReservations(accessToken, { page: index, size: 50, sort, memberId }, signal)
    if (result.content.length) {
      const payments = await listAdminPayments(result.content.map((item) => item.id), accessToken, signal)
      const byReservation = new Map(payments.filter((payment) => payment.status === 'DONE')
        .map((payment) => [String(payment.reservationId), payment]))
      for (const item of result.content) {
        const payment = byReservation.get(String(item.id))
        if (payment) refundable.push({ ...item, payment })
      }
    }
    if (!result.hasNext || !result.content.length) break
  }
  return {
    totalElements: refundable.length, totalPages: Math.ceil(refundable.length / size),
    items: await withSpaces(refundable.slice(page * size, (page + 1) * size), signal),
  }
}

export async function loadManagedReservations(accessToken, query, signal) {
  const result = await listManagedReservations(accessToken, query, signal)
  const items = await withSpaces(result.content.map(({ reservation, payment }) => ({ ...reservation, payment })), signal)
  return { ...result, items }
}

export async function loadPaymentBookings(payments, accessToken, signal) {
  const ids = [...new Set(payments.map((payment) => payment.reservationId))]
  const records = await Promise.all(ids.map((id) => getReservation(id, accessToken, signal).catch(() => null)))
  const bookings = new Map((await withSpaces(records.filter(Boolean), signal)).map((item) => [item.id, item]))
  return payments.map((payment) => ({ ...payment, booking: bookings.get(payment.reservationId) }))
}

export async function loadHistory({ accessToken, id, page, sort, filter, profile }, signal) {
  if (id) {
    return { items: [await loadBooking(id, accessToken, signal)] }
  }
  if (!profile && filter === 'all') {
    const result = await listReservations(accessToken, { page, size: pageSize, sort }, signal)
    return { ...result, items: await withSpaces(result.content, signal) }
  }

  // 서버에 상태 필터가 없어 상태 검색 시에만 전체 범위를 순회한다.
  // 다음 예약은 시작 시각 내림차순으로 과거 일정에 도달하면 중단한다.
  const now = Date.now()
  const matches = []
  let nextBooking
  let result
  for (let index = 0; ; index++) {
    result = await listReservations(accessToken, { page: index, size: 50, sort: profile ? 'LATEST' : sort }, signal)
    for (const item of result.content) {
      if (profile && item.status === 'CONFIRMED' && Date.parse(item.startAt) > now) {
        nextBooking = item
      } else if (!profile && reservationStatus(item, now) === filter) {
        matches.push(item)
      }
    }
    if (!result.hasNext || !result.content.length || (profile && Date.parse(result.content.at(-1).startAt) <= now)) break
  }
  if (profile) return { totalElements: result.totalElements, items: nextBooking ? await withSpaces([nextBooking], signal) : [] }
  return {
    totalElements: matches.length, totalPages: Math.ceil(matches.length / pageSize),
    items: await withSpaces(matches.slice(page * pageSize, (page + 1) * pageSize), signal),
  }
}
