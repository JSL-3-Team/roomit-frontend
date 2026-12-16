  import { useEffect, useState } from 'react'
import { searchExternalPlaces } from '../api/kakaoMaps'

const emptyPlaces = []

export default function useExternalPlaces(enabled, query, region, bounds) {
  const [state, setState] = useState(null)
  const key = JSON.stringify([query, region, bounds])
  useEffect(() => {
    if (!enabled) return
    let active = true
    // 검색 조건이 연달아 바뀌면 마지막 조건만 요청한다.
    const timer = window.setTimeout(() => {
      searchExternalPlaces(query, region, bounds).then((places) => {
        if (active) setState({ key, places })
      }).catch(() => {
        if (active) setState((previous) => ({
          key, places: previous?.places ?? emptyPlaces, error: '카카오맵 외부 시설을 불러오지 못했어요.',
        }))
      })
    }, 400)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [enabled, query, region, bounds, key])
  if (!enabled) return { places: emptyPlaces }
  return state?.key === key ? state : { places: state?.places ?? emptyPlaces, loading: true }
}

function compact(value) {
  return String(value ?? '').toLowerCase().replace(/[\s·.,-]+/g, '')
}

export function mergePlaces(branches, external) {
  const ids = new Set()
  const unique = external.filter((place) => {
    if (ids.has(place.id)) return false
    ids.add(place.id)
    return !branches.some((branch) => compact(branch.name) === compact(place.name) &&
      (compact(place.address).includes(compact(branch.address)) ||
        (branch.latitude != null && branch.longitude != null &&
          Math.abs(branch.latitude - place.latitude) < 0.001 && Math.abs(branch.longitude - place.longitude) < 0.001)))
  })
  return [...branches, ...unique]
}
