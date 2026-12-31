import { useLanguage } from '../i18n/language'
import { useCallback, useEffect, useRef, useState } from 'react'
import { findAddressCenter, loadKakaoMaps } from '../api/kakaoMaps'
import { allSearchRegions, defaultSearchRegion, provinces } from '../data/regions'
import MapInfoCard from './MapInfoCard'
import { Icon } from './ui'

const nationwide = { latitude: 36.2, longitude: 127.8, level: 12 }
const defaultCenter = provinces[defaultSearchRegion]
const seoulView = { south: 37.41, west: 126.75, north: 37.72, east: 127.21 }

export default function KakaoBranchMap({ branches, query, onBounds, onSearchHere, region, district, deviceLocation, target, onLocate, locating }) {
  const { t } = useLanguage()
  const canvas = useRef(null)
  const markers = useRef(new Map())
  const [instance, setInstance] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState(false)
  const selected = branches.find((branch) => branch.id === selectedId)
  const closeCard = useCallback(() => {
    markers.current.get(selectedId)?.marker.getContent().focus({ preventScroll: true })
    setSelectedId(null)
  }, [selectedId])

  useEffect(() => {
    let active = true
    let cleanupMap
    const element = canvas.current
    loadKakaoMaps().then((maps) => {
      if (!active || !element) return
      const map = new maps.Map(element, {
        center: new maps.LatLng(defaultCenter.latitude, defaultCenter.longitude),
        level: defaultCenter.level,
      })
      map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT)
      const updateBounds = (search = false, target) => {
        const bounds = map.getBounds()
        const southwest = bounds.getSouthWest()
        const northeast = bounds.getNorthEast()
        onBounds({
          south: Number(southwest.getLat().toFixed(5)), west: Number(southwest.getLng().toFixed(5)),
          north: Number(northeast.getLat().toFixed(5)), east: Number(northeast.getLng().toFixed(5)),
        }, search, target)
      }
      const reportViewport = () => updateBounds()
      const clearSelection = () => setSelectedId(null)
      maps.event.addListener(map, 'idle', reportViewport)
      maps.event.addListener(map, 'click', clearSelection)
      const resize = new ResizeObserver(() => {
        map.relayout()
        updateBounds()
      })
      resize.observe(element)
      cleanupMap = () => {
        resize.disconnect()
        maps.event.removeListener(map, 'idle', reportViewport)
        maps.event.removeListener(map, 'click', clearSelection)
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
    const province = region === allSearchRegions ? nationwide : provinces[region] ?? defaultCenter
    let active = true

    function showRegion(center) {
      if (!active) return
      if (!district && !deviceLocation && province === defaultCenter) {
        map.setBounds(new maps.LatLngBounds(new maps.LatLng(seoulView.south, seoulView.west),
          new maps.LatLng(seoulView.north, seoulView.east)))
      } else {
        const location = deviceLocation ?? province
        map.setLevel(deviceLocation ? 6 : center ? 7 : province.level)
        map.setCenter(center ?? new maps.LatLng(location.latitude, location.longitude))
      }
      updateBounds(true, target)
    }

    if (district) findAddressCenter(maps, `${province.name} ${district}`).then(showRegion, () => showRegion(null))
    else showRegion(null)

    return () => { active = false }
  }, [instance, region, district, deviceLocation, target])

  useEffect(() => {
    if (!instance || !deviceLocation) return
    const { map, maps } = instance
    const dot = document.createElement('span')
    dot.className = 'map-location-dot'
    dot.setAttribute('role', 'img')
    dot.setAttribute('aria-label', t('현재 위치'))
    const marker = new maps.CustomOverlay({
      map, content: dot, xAnchor: 0.5, yAnchor: 0.5,
      position: new maps.LatLng(deviceLocation.latitude, deviceLocation.longitude),
    })
    return () => marker.setMap(null)
  }, [deviceLocation, instance, t])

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

      const closed = !branch.external && branch.status === 'CLOSED'
      current.add(branch.id)
      const existing = pins.get(branch.id)
      if (existing && existing.name === branch.name && existing.external === branch.external && existing.closed === closed &&
        existing.latitude === latitude && existing.longitude === longitude) continue

      existing?.marker.setMap(null)
      const pin = document.createElement('button')
      pin.type = 'button'
      pin.className = 'map-pin' + (branch.external ? ' external' : closed ? ' closed' : '')
      pin.setAttribute('aria-label', branch.name)
      pin.title = branch.name
      pin.textContent = '●'
      pin.onclick = () => setSelectedId(branch.id)
      const marker = new maps.CustomOverlay({
        map, content: pin, clickable: true,
        position: new maps.LatLng(latitude, longitude),
        yAnchor: 0.5,
      })
      pins.set(branch.id, { marker, latitude, longitude, name: branch.name, external: branch.external, closed })
    }
    for (const [id, { marker }] of pins) {
      if (current.has(id)) continue
      marker.setMap(null)
      pins.delete(id)
    }
  }, [branches, instance])

  useEffect(() => {
    for (const [id, { marker }] of markers.current) {
      marker.getContent().setAttribute('aria-pressed', id === selectedId)
      marker.setZIndex(id === selectedId ? 5 : 0)
    }
  }, [branches, instance, selectedId])

  return <section className="map-panel kakao-map" aria-label={t('카카오맵')}>
    {error ? <p className="map-empty" role="alert">{t('카카오맵을 불러오지 못했어요. JavaScript 키와 등록된 도메인을 확인해 주세요.')}</p>
      : <div className="kakao-canvas" ref={canvas} />}
    {!error && !instance && <p className="map-empty" role="status">{t('카카오맵을 불러오는 중이에요.')}</p>}
    {onSearchHere && <button type="button" className="button small secondary map-search-here" onClick={onSearchHere}>
      <Icon name="search" size={16} /> {t('이 지역에서 다시 검색')} </button>}
    {instance && <button type="button" className="button small secondary map-locate" onClick={onLocate} disabled={locating}>
      <Icon name="locate" size={17} /> {t(locating ? '현재 위치 확인 중…' : '현재 위치')}
    </button>}
    {instance && selected && <MapInfoCard key={selected.id} instance={instance} place={selected} query={query} onClose={closeCard} />}
    {instance && <div className="map-legend"><span>{t('● 등록 지점')}</span><span>{t('● 외부 시설')}</span></div>}
  </section>
}
