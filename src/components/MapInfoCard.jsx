import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../i18n/language'
import { branchStatuses } from '../lib/branchAdmin'
import DirectionsLink from './DirectionsLink'
import { Icon, Link } from './ui'

// 카드가 지도 밖이나 지도 위 버튼에 가리지 않도록 남겨 둘 여백
const margin = { top: 60, right: 52, side: 12 }

function createAnchor() {
  const element = document.createElement('div')
  element.className = 'map-card-anchor'
  return element
}

// 선택한 핀 바로 위에 붙어 지도와 함께 움직이는 정보 카드
export default function MapInfoCard({ instance, place, query, onClose }) {
  const { t } = useLanguage()
  const [container] = useState(createAnchor)
  const card = useRef(null)
  const [failedImage, setFailedImage] = useState(null)
  const { id, name, address, addressDetail, phoneNumber, category, external, mapsUrl, image, status } = place
  const latitude = Number(place.latitude)
  const longitude = Number(place.longitude)
  const unavailable = !external && status && status !== 'OPEN'

  useEffect(() => {
    const { map, maps } = instance
    const position = new maps.LatLng(latitude, longitude)
    const overlay = new maps.CustomOverlay({
      map, content: container, clickable: true, yAnchor: 1, zIndex: 10, position,
    })
    const frame = window.requestAnimationFrame(() => {
      if (!card.current) return
      // 카드가 그려질 자리를 핀 좌표로 계산해, 지도를 벗어나는 만큼만 지도를 옮긴다.
      const pin = map.getProjection().containerPointFromCoords(position)
      const left = pin.x - container.offsetWidth / 2 - margin.side
      const right = pin.x + container.offsetWidth / 2 + margin.right - map.getNode().clientWidth
      const top = pin.y - container.offsetHeight - margin.top
      const x = left < 0 ? left : Math.max(0, right)
      const y = Math.min(0, top)
      if (x || y) map.panBy(x, y)
      card.current.focus({ preventScroll: true })
    })
    return () => {
      window.cancelAnimationFrame(frame)
      overlay.setMap(null)
    }
  }, [container, instance, id, latitude, longitude])

  return createPortal(<section ref={card} className="map-card" tabIndex={-1} aria-label={t('{name} 정보', { name })}
    onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
    {image && image !== failedImage && <img src={image} alt={t('{space} 공간 사진', { space: name })} onError={() => setFailedImage(image)} />}
    <button type="button" className="map-card-close" aria-label={t('닫기')} onClick={onClose}>×</button>
    <div className="map-card-body">
      <p className="map-card-kind"><span className={'badge' + (external ? ' gray' : '')}>{t(external ? '외부 시설' : '룸잇 등록 지점')}</span>
        {unavailable && <span className={'badge ' + (status === 'CLOSED' ? 'amber' : 'red')}>{t(branchStatuses[status] ?? status)}</span>}
        {category && <span>{category}</span>}</p>
      <h3>{name}</h3>
      <p>{[address, addressDetail].filter(Boolean).join(' ')}</p>
      {phoneNumber && <a className="map-card-phone" href={'tel:' + phoneNumber}><Icon name="phone" size={14} />{phoneNumber}</a>}
      {external && <p className="map-card-note">{t('룸잇에서 예약할 수 없는 시설이에요.')}</p>}
      <div className="map-card-actions">
        <DirectionsLink booking={{ branchName: name, latitude, longitude }} />
        {external ? <a className="button small" href={mapsUrl} target="_blank" rel="noreferrer">{t('카카오맵에서 보기')}</a>
          : <Link className="button small" to={'/branches/' + id + query}>{t('지점 상세 보기')}</Link>}
      </div>
    </div>
  </section>, container)
}
