import { useEffect, useState } from 'react'
import { getBranch, listBranches } from '../api/roomit'
import { demoMode } from '../lib/sessionData'
import { fromBranchApi, sampleBranches } from './catalog'

function byId(id) {
  return sampleBranches.filter((branch) => !id || branch.id === id)
}

export function useBranches(id) {
  const [state, setState] = useState(null)
  useEffect(() => {
    if (demoMode) return
    const controller = new AbortController()
    const request = id ? getBranch(id, controller.signal).then((item) => [item]) : listBranches(controller.signal)
    request.then((items) => {
      if (!controller.signal.aborted) setState({ id, branches: items.map(fromBranchApi) })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ id, branches: [], error: error.message })
    })
    return () => controller.abort()
  }, [id])
  if (demoMode) return { branches: byId(id) }
  return state && state.id === id ? state : { loading: true, branches: [] }
}
