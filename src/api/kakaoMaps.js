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

export function branchCoordinates(latitudeValue, longitudeValue) {
  if (latitudeValue == null || longitudeValue == null || !String(latitudeValue).trim() || !String(longitudeValue).trim()) return null
  const latitude = Number(latitudeValue)
  const longitude = Number(longitudeValue)
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null
}

export async function lookupBranchCoordinates(address) {
  const { services } = await loadKakaoMaps()

  return new Promise((resolve, reject) => {
    new services.Geocoder().addressSearch(address, (results, status) => {
      if (status === services.Status.OK) {
        const match = results.find((result) => result.address_type === 'ROAD_ADDR' || result.address_type === 'REGION_ADDR')
        const coordinates = branchCoordinates(match?.y, match?.x)
        if (coordinates) {
          resolve(coordinates)
          return
        }
      }
      reject(new Error('선택한 주소의 위치를 확인하지 못했어요. 주소를 다시 선택해 주세요.'))
    }, { analyze_type: services.AnalyzeType.EXACT })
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
        ...branchCoordinates(place.y, place.x),
        phoneNumber: place.phone,
        category: place.category_name?.split(' > ').at(-1),
        mapsUrl: place.place_url,
        external: true,
        rooms: [],
      })))
      else reject(new Error('카카오맵 외부 시설을 불러오지 못했어요.'))
    }, options)
  })
}
