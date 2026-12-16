import { useEffect, useRef, useState } from 'react'
import { loadKakaoMaps } from '../api/kakaoMaps'
import { Icon, Link } from './ui'

const centers = {
  '강남구': { lat: 37.5008, lng: 127.0366 },
  '마포구': { lat: 37.5535, lng: 126.9227 },
  '서대문구': { lat: 37.5588, lng: 126.9386 },
}

export default function KakaoBranchMap({ branches, query, onBounds, region }) {
  const canvas = useRef(null)
  const [instance, setInstance] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState(false)
  const selected = branches.find((branch) => branch.id === selectedId)

  useEffect(() => {
    let active = true
    let cleanupMap
    const element = canvas.current
    loadKakaoMaps().then((maps) => {
      if (!active || !element) return
      const center = centers[region] ?? { lat: 37.544, lng: 126.995 }
      const map = new maps.Map(element, {
        center: new maps.LatLng(center.lat, center.lng),
        level: region ? 6 : 8,
      })
      map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT)
      const updateBounds = () => {
        const bounds = map.getBounds()
        const southwest = bounds.getSouthWest()
        const northeast = bounds.getNorthEast()
        onBounds({ south: southwest.getLat(), west: southwest.getLng(), north: northeast.getLat(), east: northeast.getLng() })
      }
      maps.event.addListener(map, 'idle', updateBounds)
      const resize = new ResizeObserver(() => {
        map.relayout()
        updateBounds()
      })
      resize.observe(element)
      cleanupMap = () => {
        resize.disconnect()
        maps.event.removeListener(map, 'idle', updateBounds)
      }
      updateBounds()
      setInstance({ map, maps })
    }).catch(() => {
      if (!active) return
      onBounds(undefined)
      setError(true)
    })
    return () => {
      active = false
      cleanupMap?.()
      element?.replaceChildren()
    }
  }, [onBounds, region])

  useEffect(() => {
    if (!instance) return
    const { map, maps } = instance
    const markers = branches.filter((branch) => branch.latitude != null && branch.longitude != null).map((branch) => {
      const pin = document.createElement('button')
      pin.type = 'button'
      pin.className = branch.external ? 'map-pin external' : 'map-pin'
      pin.setAttribute('aria-label', branch.name)
      pin.title = branch.name
      pin.textContent = '●'
      const select = () => setSelectedId(branch.id)
      pin.addEventListener('click', select)
      const marker = new maps.CustomOverlay({
        map, content: pin, clickable: true,
        position: new maps.LatLng(Number(branch.latitude), Number(branch.longitude)),
        yAnchor: 0.5,
      })
      return { marker, pin, select }
    })
    return () => markers.forEach(({ marker, pin, select }) => {
      pin.removeEventListener('click', select)
      marker.setMap(null)
    })
  }, [branches, instance])

  return <section className="map-panel kakao-map" aria-label="카카오맵">
    {error ? <p className="map-empty" role="alert">카카오맵을 불러오지 못했어요. JavaScript 키와 등록된 도메인을 확인해 주세요.</p>
      : <div className="kakao-canvas" ref={canvas} />}
    {!error && !instance && <p className="map-empty" role="status">카카오맵을 불러오는 중이에요.</p>}
    {selected && <div className="map-result">
      {selected.image && <img src={selected.image} alt="" />}
      <div>{selected.mapsUrl ? <a href={selected.mapsUrl} target="_blank" rel="noreferrer"><strong>{selected.name}</strong><Icon name="arrow" size={17} /></a>
        : <Link to={'/branches/' + selected.id + query}><strong>{selected.name}</strong><Icon name="arrow" size={17} /></Link>}
        <small>{selected.address}</small></div>
    </div>}
    {instance && <div className="map-legend"><span>● 등록 지점</span><span>● 외부 시설</span></div>}
  </section>
}
