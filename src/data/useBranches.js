import { useEffect, useState } from 'react'
import { getBranch, listBranches, listMainBranches, listManagedBranches } from '../api/roomit'
import { getBranchPhotos } from '../lib/branchPhotos'

function load(id, accessToken, signal) {
  if (accessToken) return listManagedBranches(accessToken, signal)
    .then((items) => id ? items.filter((item) => String(item.id) === id) : items)
  if (id === 'main') return listMainBranches(signal)
  return id ? getBranch(id, signal).then((item) => [item]) : listBranches(signal)
}

// id에 'main'을 넘기면 메인 화면용으로 운영 중인 지점만 조회한다.
// accessToken을 넘기면 로그인한 관리자가 관리할 수 있는 지점만 조회한다.
export function useBranches(id, accessToken) {
  const [state, setState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    load(id, accessToken, controller.signal).then((items) => {
      if (!controller.signal.aborted) {
        const branches = items.map((branch) => {
          const images = getBranchPhotos(branch)
          return { ...branch, id: String(branch.id), image: images[0], images }
        })
        setState({ id, branches })
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ id, branches: [], error: error.message })
    })
    return () => controller.abort()
  }, [id, accessToken])
  return state && state.id === id ? state : { loading: true, branches: [] }
}
