import { useEffect, useRef, useState } from 'react'
import { findAddressCenter, loadKakaoMaps } from '../api/kakaoMaps'
import { provinces } from '../data/regions'
import BranchPhoto from './BranchPhoto'
import { Icon, Link } from './ui'

const nationwide = { latitude: 36.2, longitude: 127.8, level: 12 }

export default function KakaoBranchMap({ branches, query, onBounds, onSearchHere, region, district }) {
  const canvas = useRef(null)
  const markers = useRef(new Map())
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
      const map = new maps.Map(element, {
        center: new maps.LatLng(nationwide.latitude, nationwide.longitude),
        level: nationwide.level,
      })
      map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT)
      const updateBounds = (search = false, regionQuery) => {
        const bounds = map.getBounds()
        const southwest = bounds.getSouthWest()
        const northeast = bounds.getNorthEast()
        onBounds({
          south: Number(southwest.getLat().toFixed(5)), west: Number(southwest.getLng().toFixed(5)),
          north: Number(northeast.getLat().toFixed(5)), east: Number(northeast.getLng().toFixed(5)),
        }, search, regionQuery)
      }
      const reportViewport = () => updateBounds()
      maps.event.addListener(map, 'idle', reportViewport)
      const resize = new ResizeObserver(() => {
        map.relayout()
        updateBounds()
      })
      resize.observe(element)
      cleanupMap = () => {
        resize.disconnect()
        maps.event.removeListener(map, 'idle', reportViewport)
      }
      setInstance({ map, maps, updateBounds })
    }).catch(() => {
      if (!active) return
      onBounds(undefined, true)
      setError(true)
    })
    return () => {
      active = false
      cleanupMap?.()
      element?.replaceChildren()
    }
  }, [onBounds])

  useEffect(() => {
    if (!instance) return
    const { map, maps, updateBounds } = instance
    const province = provinces[region] ?? nationwide
    const regionQuery = [region, district].filter(Boolean).join(' ')
    let active = true

    function showRegion(center) {
      if (!active) return
      map.setLevel(center ? 7 : province.level)
      map.setCenter(center ?? new maps.LatLng(province.latitude, province.longitude))
      updateBounds(true, regionQuery)
    }

    if (district) findAddressCenter(maps, `${province.name} ${district}`).then(showRegion, () => showRegion(null))
    else showRegion(null)

    return () => { active = false }
  }, [instance, region, district])

  useEffect(() => {
    if (!instance) return
    const pins = markers.current
    return () => {
      for (const { marker } of pins.values()) marker.setMap(null)
      pins.clear()
    }
  }, [instance])

  useEffect(() => {
    if (!instance) return
    const pins = markers.current
    const { map, maps } = instance
    const current = new Set()
    for (const branch of branches) {
      if (branch.latitude == null || branch.longitude == null) continue
      const latitude = Number(branch.latitude)
      const longitude = Number(branch.longitude)
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue

      current.add(branch.id)
      const existing = pins.get(branch.id)
      if (existing && existing.name === branch.name && existing.external === branch.external &&
        existing.latitude === latitude && existing.longitude === longitude) continue

      existing?.marker.setMap(null)
      const pin = document.createElement('button')
      pin.type = 'button'
      pin.className = branch.external ? 'map-pin external' : 'map-pin'
      pin.setAttribute('aria-label', branch.name)
      pin.title = branch.name
      pin.textContent = '●'
      pin.onclick = () => setSelectedId(branch.id)
      const marker = new maps.CustomOverlay({
        map, content: pin, clickable: true,
        position: new maps.LatLng(latitude, longitude),
        yAnchor: 0.5,
      })
      pins.set(branch.id, { marker, latitude, longitude, name: branch.name, external: branch.external })
    }
    for (const [id, { marker }] of pins) {
      if (current.has(id)) continue
      marker.setMap(null)
      pins.delete(id)
    }
  }, [branches, instance])

  return <section className="map-panel kakao-map" aria-label="카카오맵">
    {error ? <p className="map-empty" role="alert">카카오맵을 불러오지 못했어요. JavaScript 키와 등록된 도메인을 확인해 주세요.</p>
      : <div className="kakao-canvas" ref={canvas} />}
    {!error && !instance && <p className="map-empty" role="status">카카오맵을 불러오는 중이에요.</p>}
    {onSearchHere && <button type="button" className="button small secondary map-search-here" onClick={onSearchHere}>
      <Icon name="search" size={16} /> 이 지역에서 다시 검색
    </button>}
    {selected && <div className="map-result">
      <BranchPhoto src={selected.image} />
      <div>{selected.mapsUrl ? <a href={selected.mapsUrl} target="_blank" rel="noreferrer"><strong>{selected.name}</strong><Icon name="arrow" size={17} /></a>
        : <Link to={'/branches/' + selected.id + query}><strong>{selected.name}</strong><Icon name="arrow" size={17} /></Link>}
        <small>{selected.address}</small></div>
    </div>}
    {instance && <div className="map-legend"><span>● 등록 지점</span><span>● 외부 시설</span></div>}
  </section>
}
