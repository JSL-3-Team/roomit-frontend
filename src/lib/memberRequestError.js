export function memberRequestError(error, unavailableMessage) {
  if (error.status === 401) return '로그인이 만료됐어요. 다시 로그인해 주세요.'
  if (error.status === 403) return '지점 관리 권한이 없어요.'
  if (error.status === 404 || error.status === 405) return unavailableMessage
  return error.message
}
