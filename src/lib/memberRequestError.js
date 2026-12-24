export function memberRequestError(error, unavailableMessage) {
  if (error.status === 401) return '로그인이 만료됐어요. 다시 로그인해 주세요.'
  if (error.status === 403) return '지점 관리 권한이 없어요.'
  if (error.status === 404 || error.status === 405) return unavailableMessage
  if (error instanceof TypeError) return '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
  return error.message
}
