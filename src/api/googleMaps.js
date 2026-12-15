const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_KEY
export const mapId = import.meta.env.VITE_GOOGLE_MAPS_ID || 'DEMO_MAP_ID'
export const hasGoogleMaps = Boolean(mapsKey)
let loading

export function loadGoogleMaps() {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps)
  if (!mapsKey) return Promise.reject(new Error('Google Maps API 키가 필요해요.'))

  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const query = new URLSearchParams({
      key: mapsKey, loading: 'async', callback: 'roomitGoogleMapsReady', v: 'weekly', language: 'ko', region: 'KR',
    })
    window.roomitGoogleMapsReady = () => {
      delete window.roomitGoogleMapsReady
      resolve(window.google.maps)
    }
    script.onerror = () => {
      delete window.roomitGoogleMapsReady
      script.remove()
      reject(new Error('Google 지도를 불러오지 못했어요.'))
    }
    script.src = 'https://maps.googleapis.com/maps/api/js?' + query
    document.head.append(script)
  }).catch((error) => {
    loading = undefined
    throw error
  })
  return loading
}

export async function searchExternalPlaces(text, area) {
  const maps = await loadGoogleMaps()
  const { Place } = await maps.importLibrary('places')
  const { places } = await Place.searchByText({
    textQuery: text,
    fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
    language: 'ko',
    region: 'kr',
    maxResultCount: 10,
    ...(area ? { locationRestriction: area } : {}),
  })
  return places.filter((place) => place.location).map((place) => ({
    id: 'google-' + place.id,
    name: place.displayName,
    address: place.formattedAddress,
    latitude: place.location.lat(),
    longitude: place.location.lng(),
    mapsUrl: place.googleMapsURI,
    external: true,
    rooms: [],
  }))
}
