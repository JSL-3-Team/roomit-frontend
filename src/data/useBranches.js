import { useEffect, useState } from 'react'
import { getBranch, listBranches } from '../api/roomit'
import { getBranchPhotos } from '../lib/branchPhotos'

export function useBranches(id) {
  const [state, setState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    const request = id ? getBranch(id, controller.signal).then((item) => [item]) : listBranches(controller.signal)
    request.then((items) => {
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
  }, [id])
  return state && state.id === id ? state : { loading: true, branches: [] }
}
