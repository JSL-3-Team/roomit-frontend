import { getAdminMember, listAdminPayments, listBranchReservations } from './roomit'

export async function loadBranchReservations(branchId, accessToken, signal) {
  const items = []
  for (let page = 0; ; page++) {
    const result = await listBranchReservations(branchId, accessToken, { page, size: 50, sort: 'LATEST' }, signal)
    items.push(...result.content)
    if (!result.hasNext || !result.content.length) return items
  }
}

// 예약 목록에는 회원 연락처와 결제가 없다. 둘 다 전체 관리자만 조회할 수 있어 지점 관리자에게는 목록 그대로 보여준다.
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
