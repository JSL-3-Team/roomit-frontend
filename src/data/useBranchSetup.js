import { useEffect, useState } from 'react'
import { getOperatingHours, listSpaces } from '../api/roomit'

// 지점이 예약을 받는 데 필요한 공간과 요일별 운영시간을 함께 관리한다.
export default function useBranchSetup(id) {
  const [state, setState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([listSpaces(id, signal), getOperatingHours(id, signal)]).then(([spaces, hours]) => {
      if (!signal.aborted) setState({ spaces, hours: Object.fromEntries(hours.map((item) => [item.dayOfWeek, item])) })
    }).catch((error) => {
      if (!signal.aborted) setState({ error: error.message })
    })
    return () => controller.abort()
  }, [id])

  return {
    ...state,
    loading: !state,
    openDays: Object.values(state?.hours ?? {}).filter((item) => !item.closed).length,
    saveSpace: (space) => setState((previous) => ({
      ...previous,
      spaces: previous.spaces.some((item) => item.id === space.id)
        ? previous.spaces.map((item) => item.id === space.id ? space : item) : [...previous.spaces, space],
    })),
    removeSpace: (id) => setState((previous) => ({ ...previous, spaces: previous.spaces.filter((space) => space.id !== id) })),
    saveHours: (item) => setState((previous) => ({ ...previous, hours: { ...previous.hours, [item.dayOfWeek]: item } })),
  }
}
