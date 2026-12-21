import { useLanguage } from '../i18n/language'
import { useState } from 'react'
import { allSearchRegions, provinces } from '../data/regions'

export default function RegionFields({ region, district }) {
  const { t } = useLanguage()
  const [selected, setSelected] = useState(region)
  const districts = provinces[selected]?.districts ?? []

  return <>
    <label>{t('시·도')}<select name="region" value={selected} onChange={(event) => setSelected(event.target.value)}>
      <option value="">{t('기본 위치')}</option>
      <option value={allSearchRegions}>{t('전국')}</option>
      {Object.keys(provinces).map((name) => <option key={name} value={name}>{t(name)}</option>)}
    </select></label>
    {districts.length > 0 && <label>{t('시·군·구')}<select key={selected} name="district" defaultValue={selected === region ? district : ''}>
      <option value="">{t('전체')}</option>
      {districts.map((name) => <option key={name}>{name}</option>)}
    </select></label>}
  </>
}
