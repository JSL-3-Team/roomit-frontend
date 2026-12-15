import { useState } from 'react'
import { demoMode } from '../lib/sessionData'
import { Icon, Link } from './ui'

// 좌표로 지점 위치를 비교하는 지도 미리보기다. 선택한 지점은 실제 지도에서도 열 수 있다.
export default function BranchMap({ branches, query }) {
  const locations = branches.filter((branch) => branch.latitude != null && branch.longitude != null)
  const [selectedId, setSelectedId] = useState(null)
  const [zoom, setZoom] = useState(1)
  const selected = locations.find((branch) => branch.id === selectedId) ?? locations[0]
  const longitudes = locations.map((branch) => Number(branch.longitude))
  const latitudes = locations.map((branch) => Number(branch.latitude))
  const minLon = Math.min(...longitudes)
  const minLat = Math.min(...latitudes)
  const width = Math.max(...longitudes) - minLon
  const height = Math.max(...latitudes) - minLat

  return <section className="map-panel" aria-label="지점 위치">
    <div className="map-surface" aria-hidden="true" />
    <span className="map-name">{demoMode ? '서울 · 데모 지도' : '지점 위치 미리보기'}</span>
    <div className="map-points">
      {locations.map((branch) => {
        const x = width ? (branch.longitude - minLon) / width - 0.5 : 0
        const y = height ? 0.5 - (branch.latitude - minLat) / height : 0
        return <button type="button" className={'map-pin' + (selected?.id === branch.id ? ' selected' : '') + (branch.external ? ' external' : '')}
          key={branch.id} onClick={() => setSelectedId(branch.id)} aria-label={branch.name} aria-pressed={selected?.id === branch.id}
          style={{ left: (50 + x * 43 * zoom) + '%', top: (53 + y * 33 * zoom) + '%' }}><Icon name="pin" size={25} /></button>
      })}
    </div>
    {selected ? <div className="map-result">
      {selected.image && <img src={selected.image} alt="" />}<div>
      {selected.mapsUrl ? <strong>{selected.name}</strong> : <Link to={'/branches/' + selected.id + query}><strong>{selected.name}</strong><Icon name="arrow" size={17} /></Link>}
        <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(selected.latitude + ',' + selected.longitude)} target="_blank" rel="noreferrer">Google 지도에서 위치 보기 ↗</a></div>
    </div> : <p className="map-empty">이 결과에는 표시할 위치가 없어요.</p>}
    <div className="map-controls">
      <button type="button" aria-label="확대" disabled={zoom >= 1.75} onClick={() => setZoom((value) => value + 0.25)}>+</button>
      <button type="button" aria-label="축소" disabled={zoom <= 0.75} onClick={() => setZoom((value) => value - 0.25)}>−</button>
    </div>
    <div className="map-legend"><span>● 등록 지점</span><span>● 외부 시설</span></div>
  </section>
}
