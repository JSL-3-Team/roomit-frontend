import { useEffect, useRef, useState } from 'react'
import { loadGoogleMaps, mapId } from '../api/googleMaps'
import BranchMap from './BranchMap'
import { Icon, Link, Notice } from './ui'

const centers = {
  '강남구': { lat: 37.5008, lng: 127.0366 },
  '마포구': { lat: 37.5535, lng: 126.9227 },
  '서대문구': { lat: 37.5588, lng: 126.9386 },
}

export default function GoogleBranchMap({ branches, query, onBounds, region }) {
  const canvas = useRef(null)
  const [instance, setInstance] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState(false)
  const selected = branches.find((branch) => branch.id === selectedId)

  useEffect(() => {
    let active = true
    let listener
    const element = canvas.current
    loadGoogleMaps().then(async (maps) => {
      const [{ Map }, { AdvancedMarkerElement, PinElement }] = await Promise.all([maps.importLibrary('maps'), maps.importLibrary('marker')])
      if (!active || !element) return
      const center = centers[region] ?? { lat: 37.544, lng: 126.995 }
      const map = new Map(element, { center, zoom: region ? 13 : 11, mapId, streetViewControl: false, mapTypeControl: false, fullscreenControl: false })
      listener = map.addListener('idle', () => {
        const bounds = map.getBounds()?.toJSON()
        if (bounds) onBounds(bounds)
      })
      setInstance({ map, AdvancedMarkerElement, PinElement })
    }).catch(() => { if (active) setError(true) })
    return () => {
      active = false
      listener?.remove()
      element?.replaceChildren()
    }
  }, [onBounds, region])

  useEffect(() => {
    if (!instance) return
    const markers = branches.filter((branch) => branch.latitude != null && branch.longitude != null).map((branch) => {
      const color = branch.external ? '#62718b' : '#087bff'
      const pin = new instance.PinElement({ background: color, borderColor: '#fff', glyphColor: '#fff' })
      const marker = new instance.AdvancedMarkerElement({
        map: instance.map, position: { lat: Number(branch.latitude), lng: Number(branch.longitude) },
        title: branch.name, gmpClickable: true,
      })
      const select = () => setSelectedId(branch.id)
      marker.append(pin)
      marker.addEventListener('gmp-click', select)
      return { marker, select }
    })
    return () => markers.forEach(({ marker, select }) => {
      marker.removeEventListener('gmp-click', select)
      marker.map = null
    })
  }, [branches, instance])

  if (error) return <div><Notice error>Google 지도를 불러오지 못했어요.</Notice><BranchMap branches={branches} query={query} /></div>
  return <section className="map-panel google-map" aria-label="Google 지도">
    <div className="google-canvas" ref={canvas} />
    {selected && <div className="map-result">
      {selected.image && <img src={selected.image} alt="" />}
      <div>{selected.mapsUrl ? <a href={selected.mapsUrl} target="_blank" rel="noreferrer"><strong>{selected.name}</strong><Icon name="arrow" size={17} /></a>
        : <Link to={'/branches/' + selected.id + query}><strong>{selected.name}</strong><Icon name="arrow" size={17} /></Link>}
        <small>{selected.address}</small></div>
    </div>}
    <div className="map-legend"><span>● 등록 지점</span><span>● 외부 시설</span></div>
  </section>
}
