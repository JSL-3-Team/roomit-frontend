const mapsKey = import.meta.env.VITE_KAKAO_MAPS_KEY?.trim()
export const hasKakaoMaps = Boolean(mapsKey)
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

export function kakaoMapUrl(branch) {
  return `https://map.kakao.com/link/map/${encodeURIComponent(branch.name)},${branch.latitude},${branch.longitude}`
}

export async function searchExternalPlaces(text, area) {
  const maps = await loadKakaoMaps()
  const places = new maps.services.Places()
  const options = { size: 10 }
  if (area) {
    options.bounds = new maps.LatLngBounds(
      new maps.LatLng(area.south, area.west),
      new maps.LatLng(area.north, area.east),
    )
  }

  return new Promise((resolve, reject) => {
    places.keywordSearch(text, (results, status) => {
      if (status === maps.services.Status.ZERO_RESULT) resolve([])
      else if (status === maps.services.Status.OK) resolve(results.map((place) => ({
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
