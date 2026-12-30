import { getAdminMember, listAdminPayments, listAdminReservations, listBranchReservations } from './roomit'

// 전체 관리자용 예약 API에는 지점 필터가 없어 전체 예약에서 이 지점의 공간만 고른다. 삭제된 공간의 예약은 나오지 않는다.
export async function loadBranchReservations({ branchId, spaces, isAdmin, accessToken }, signal) {
  const spaceIds = new Set(spaces.map((space) => space.id))
  const items = []
  for (let page = 0; ; page++) {
    const query = { page, size: 50, sort: 'LATEST' }
    const result = isAdmin ? await listAdminReservations(accessToken, query, signal)
      : await listBranchReservations(branchId, accessToken, query, signal)
    items.push(...isAdmin ? result.content.filter((item) => spaceIds.has(item.spaceId)) : result.content)
    if (!result.hasNext || !result.content.length) return items
  }
}

// 지점 관리자용 응답에는 회원 연락처와 결제가 함께 온다. 전체 관리자는 따로 조회해 같은 모양으로 맞춘다.
// payment가 undefined면 조회 실패, null이면 결제가 없는 예약이다.
export async function withContacts(items, { isAdmin, accessToken }, signal) {
  if (!isAdmin || !items.length) return items
  const memberIds = [...new Set(items.map((item) => item.memberId))]
  const [payments, members] = await Promise.all([
    listAdminPayments(items.map((item) => item.id), accessToken, signal).catch(() => null),
    Promise.all(memberIds.map((id) => getAdminMember(id, accessToken, signal).catch(() => null))),
  ])
  return items.map((item) => {
    const member = members[memberIds.indexOf(item.memberId)]
    return {
      ...item, memberName: member?.name, memberEmail: member?.email, memberPhoneNumber: member?.phoneNumber,
      payment: payments ? payments.find((payment) => payment.reservationId === item.id) ?? null : undefined,
    }
  })
}
