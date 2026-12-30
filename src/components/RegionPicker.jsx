import { useId, useRef, useState } from 'react'
import { allSearchRegions, nearbyRegion, provinces } from '../data/regions'
import { useLanguage } from '../i18n/language'
import { Icon } from './ui'

const wide = { [nearbyRegion]: '내 주변', [allSearchRegions]: '전국' }

// 고른 지역은 숨은 입력값으로 검색 폼에 함께 전달한다.
export default function RegionPicker({ region, district }) {
  const { t } = useLanguage()
  const headingId = useId()
  const dialog = useRef(null)
  const [chosen, setChosen] = useState({ region, district })
  // 창에서 시·군·구를 보여줄 시·도
  const [province, setProvince] = useState('서울')
  const label = !chosen.region ? t('지역 선택') : wide[chosen.region] ? t(wide[chosen.region])
    : [t(chosen.region), chosen.district || t('전체')].join(' ')

  function open() {
    setProvince(provinces[chosen.region] ? chosen.region : '서울')
    dialog.current.showModal()
  }

  function choose(region, district = '') {
    setChosen({ region, district })
    dialog.current.close()
  }

  const option = (region, district, text, icon) => <button key={region + district} type="button" className="region-option"
    aria-pressed={chosen.region === region && chosen.district === district} onClick={() => choose(region, district)}>{icon && <Icon name={icon} size={17} />}{text}</button>

  return <>
    <input type="hidden" name="region" value={chosen.region} />
    <input type="hidden" name="district" value={chosen.district} />
    <button type="button" className="region-trigger" aria-haspopup="dialog" aria-label={t('지역: {name}', { name: label })} onClick={open}>
      <Icon name={chosen.region === nearbyRegion ? 'locate' : 'pin'} size={17} /><span>{label}</span></button>
    <dialog ref={dialog} className="region-dialog" aria-labelledby={headingId}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      <div className="region-body">
        <header><h2 id={headingId}>{t('지역 선택')}</h2>
          <button type="button" className="icon-button" aria-label={t('닫기')} onClick={() => dialog.current.close()}>×</button></header>
        <div className="region-wide">
          {option(nearbyRegion, '', t('내 주변'), 'locate')}
          {option(allSearchRegions, '', t('전국'))}
        </div>
        <div className="region-columns">
          <div role="group" aria-label={t('시·도')}>{Object.keys(provinces).map((name) => <button key={name} type="button" className="region-province"
            aria-pressed={name === province} onClick={() => setProvince(name)}>{t(name)}</button>)}</div>
          <div key={province} role="group" aria-label={t('시·군·구')}>
            {option(province, '', t('{name} 전체', { name: t(province) }))}
            {provinces[province].districts.map((name) => option(province, name, name))}
          </div>
        </div>
      </div>
    </dialog>
  </>
}
