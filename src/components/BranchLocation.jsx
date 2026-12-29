import { useEffect, useRef, useState } from 'react'
import { branchCoordinates, hasKakaoMaps, loadKakaoMaps } from '../api/kakaoMaps'
import { useLanguage } from '../i18n/language'
import { toast } from '../lib/toast'
import DirectionsLink from './DirectionsLink'
import { Icon } from './ui'

export default function BranchLocation({ branch, address }) {
  const { t } = useLanguage()
  const canvas = useRef(null)
  const [failed, setFailed] = useState(!hasKakaoMaps)
  const { latitude, longitude } = branchCoordinates(branch.latitude, branch.longitude) ?? {}
  const located = latitude !== undefined

  useEffect(() => {
    if (!located || !hasKakaoMaps) return
    let active = true
    const element = canvas.current
    loadKakaoMaps().then((maps) => {
      if (!active || !element) return
      const position = new maps.LatLng(latitude, longitude)
      const map = new maps.Map(element, { center: position, level: 4 })
      // 페이지를 스크롤하다가 지도가 확대되지 않게 하고, 확대는 버튼으로만 한다.
      map.setZoomable(false)
      map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT)
      const pin = document.createElement('span')
      pin.className = 'location-pin'
      pin.textContent = branch.name
      new maps.CustomOverlay({ map, position, content: pin, yAnchor: 1 })
    }).catch(() => { if (active) setFailed(true) })
    return () => {
      active = false
      element?.replaceChildren()
    }
  }, [located, latitude, longitude, branch.name])

  async function copy() {
    try {
      await navigator.clipboard.writeText(address)
      toast('주소를 복사했어요.')
    } catch {
      toast('주소를 복사하지 못했어요.', { error: true })
    }
  }

  return <>
    {located && !failed && <div className="location-map" ref={canvas} role="img" aria-label={t('{name} 지도', { name: branch.name })} />}
    <div className="location-info">
      <div><strong>{address}</strong>
        {branch.phoneNumber && <a href={'tel:' + branch.phoneNumber}><Icon name="phone" size={16} /> {branch.phoneNumber}</a>}</div>
      <div className="location-actions">
        <button type="button" className="button small secondary" onClick={copy}>{t('주소 복사')}</button>
        <DirectionsLink booking={{ branchName: branch.name, latitude, longitude }} />
      </div>
    </div>
  </>
}
