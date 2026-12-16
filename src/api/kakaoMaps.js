const mapsKey = import.meta.env.VITE_KAKAO_MAPS_KEY?.trim()
export const hasKakaoMaps = Boolean(mapsKey)
const rentalKeywords = ['회의실 대여', '공유오피스', '컨퍼런스룸', '스터디룸', '세미나실 대관', '공간대여']
let loading

export function loadKakaoMaps() {
  if (!mapsKey) return Promise.reject(new Error('카카오맵 JavaScript 키가 필요해요.'))

  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const query = new URLSearchParams({ appkey: mapsKey, autoload: 'false', libraries: 'services' })
    const timer = window.setTimeout(fail, 10000)

    function fail() {
      window.clearTimeout(timer)
      script.remove()
      reject(new Error('카카오맵을 불러오지 못했어요.'))
    }

    script.onerror = fail
    script.onload = () => {
      const maps = window.kakao?.maps
      if (!maps?.load) {
        fail()
        return
      }
      maps.load(() => {
        window.clearTimeout(timer)
        if (maps.Map && maps.services?.Places) resolve(maps)
        else fail()
      })
    }
    script.src = 'https://dapi.kakao.com/v2/maps/sdk.js?' + query
    document.head.append(script)
  }).catch((error) => {
    loading = undefined
    throw error
  })
  return loading
}

export function findAddressCenter(maps, address) {
  return new Promise((resolve) => {
    new maps.services.Geocoder().addressSearch(address, (results, status) => {
      const match = status === maps.services.Status.OK ? results[0] : undefined
      resolve(match ? new maps.LatLng(Number(match.y), Number(match.x)) : null)
    })
  })
}

export async function searchExternalPlaces(query, region, area) {
  const maps = await loadKakaoMaps()
  const options = { size: 10 }
  if (area) {
    options.bounds = new maps.LatLngBounds(
      new maps.LatLng(area.south, area.west),
      new maps.LatLng(area.north, area.east),
    )
  }

  const keywords = query ? [query] : rentalKeywords
  const responses = await Promise.allSettled(keywords.map((keyword) => {
    const text = region ? `${region} ${keyword}` : keyword
    return searchByKeyword(maps.services, text, options)
  }))
  const groups = responses.filter((response) => response.status === 'fulfilled').map((response) => response.value)
  if (!groups.length) throw new Error('카카오맵 외부 시설을 불러오지 못했어요.')

  // 각 검색의 상위 결과가 목록 앞쪽에 고르게 표시되도록 순위별로 섞는다.
  const ranked = []
  for (let rank = 0; rank < options.size; rank += 1) {
    for (const group of groups) {
      if (group[rank]) ranked.push(group[rank])
    }
  }
  return ranked
}

function searchByKeyword(services, text, options) {
  const places = new services.Places()
  return new Promise((resolve, reject) => {
    places.keywordSearch(text, (results, status) => {
      if (status === services.Status.ZERO_RESULT) resolve([])
      else if (status === services.Status.OK) resolve(results.map((place) => ({
        id: 'kakao-' + place.id,
        name: place.place_name,
        address: place.road_address_name || place.address_name,
        latitude: Number(place.y),
        longitude: Number(place.x),
        mapsUrl: place.place_url,
        external: true,
        rooms: [],
      })))
      else reject(new Error('카카오맵 외부 시설을 불러오지 못했어요.'))
    }, options)
  })
}
