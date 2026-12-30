// 서버 제한과 같은 값: 사진 한 장에 5MB, 지점·공간·리뷰마다 저장된 사진을 합쳐 5장까지 올릴 수 있다.
export const maxPhotos = 5
const maxFileSize = 5 * 1024 * 1024

const isSameFile = (first, second) =>
  first.name === second.name && first.size === second.size && first.lastModified === second.lastModified

// 올릴 수 있는 사진만 기존 선택에 더하고, 빠진 사진이 있으면 이유를 함께 알려준다.
export function addImageFiles(files, selected, { types, limit }) {
  const next = [...files]
  let problem = null
  for (const file of selected) {
    if (next.some((item) => isSameFile(item, file))) continue
    if (!types.includes(file.type) || !file.size) problem ??= 'type'
    else if (file.size > maxFileSize) problem ??= 'size'
    else if (next.length >= limit) problem ??= 'count'
    else next.push(file)
  }
  return { files: next, problem }
}

export function photoSaveError(error) {
  if (error.status === 413) return '사진 파일이 너무 커요. 용량을 줄여 다시 시도해 주세요.'
  if (error instanceof TypeError) return '사진 저장 결과를 확인할 수 없어요. 새로고침해서 사진을 먼저 확인해 주세요.'
  return error.message
}

// 표시된 사진을 지우고 새 사진을 올린다. 도중에 실패해도 그때까지 반영된 사진 목록을 돌려준다.
export async function savePhotos({ photos, removed, files, remove, upload }) {
  let current = photos
  try {
    for (const url of removed) {
      try {
        // 사진 주소의 마지막 부분이 사진 번호다.
        await remove(url.split('/').pop())
      } catch (error) {
        if (error.status !== 404) throw error
      }
      current = current.filter((photo) => photo !== url)
    }
    if (files.length) current = [...current, ...await upload(files)]
    return { photos: current }
  } catch (error) {
    return { photos: current, error: photoSaveError(error) }
  }
}
