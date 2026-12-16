import { useEffect, useState } from 'react'
import { getBranch, listBranches } from '../api/roomit'

export function useBranches(id) {
  const [state, setState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    const request = id ? getBranch(id, controller.signal).then((item) => [item]) : listBranches(controller.signal)
    request.then((items) => {
      if (!controller.signal.aborted) setState({ id, branches: items.map((branch) => ({ ...branch, id: String(branch.id) })) })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ id, branches: [], error: error.message })
    })
    return () => controller.abort()
  }, [id])
  return state && state.id === id ? state : { loading: true, branches: [] }
}
