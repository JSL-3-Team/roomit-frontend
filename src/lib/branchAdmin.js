export const branchStatuses = { PENDING: '승인 대기', OPEN: '운영 중', CLOSED: '운영 중단', TERMINATED: '운영 종료' }
export const branchStatusTones = { PENDING: 'amber', OPEN: 'green', CLOSED: 'gray', TERMINATED: 'red' }
export const applicationStatuses = {
  PENDING: { label: '심사 중', tone: '' }, APPROVED: { label: '승인됨', tone: 'green' }, REJECTED: { label: '거절됨', tone: 'red' },
}
export const businessNumberLabel = (value) => value.replace(/^(\d{3})(\d{2})(\d{5})$/, '$1-$2-$3')
export const weekdays = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일']
export const branchAccessMessages = {
  loginMessage: '지점을 관리하려면 관리자 계정으로 로그인해 주세요.',
  deniedMessage: '지점 관리는 관리자만 할 수 있어요.',
}
