import { useLanguage } from '../i18n/language'
import { navigate } from '../lib/navigation'
import { readRegion, splitSearchTerm } from '../data/regions'
import { Icon } from './ui'
import RegionPicker from './RegionPicker'

export default function SearchHero({ compact = false, params = new URLSearchParams(), action }) {
  const { t } = useLanguage()
  const current = splitSearchTerm(params.get('q') ?? '')
  const { region, district } = current.region ? current : readRegion(params)
  function search(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const typed = splitSearchTerm(form.get('q'))
    const next = new URLSearchParams(params)
    const selectedRegion = typed.region || form.get('region')
    const selectedDistrict = typed.region ? typed.district : form.get('district')
    for (const [key, value] of Object.entries({ q: typed.query, region: selectedRegion, district: selectedDistrict, page: null })) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    navigate('/search/map' + (next.size ? '?' + next : ''), { scroll: !compact })
  }

  const fields = <RegionPicker region={region} district={district} />
  const input = <input aria-label={t('지역, 공간 이름 또는 유형')} name="q" defaultValue={current.query} placeholder={t('지역, 공간 이름 또는 유형')} />
  const formKey = JSON.stringify([current.query, region, district])
  if (compact) return <header className="search-header">
    <div className="search-title"><h1>{t('공간 검색')}</h1>{action}</div>
    <form className="search-controls" key={formKey} onSubmit={search}>
      <div className="search-box"><Icon name="search" size={19} />{input}</div>
      <div className="search-regions">{fields}</div>
      <button type="submit" className="button">{t('검색하기')}</button>
    </form>
  </header>

  return <section className="hero hero-home">
    <div className="hero-photo" aria-hidden="true" />
    <div className="container hero-content">
      <h1>{t('지금, 가까운 대여 공간을 찾아보세요')}</h1>
      <p>{t('1시간 단위로 예약하는 스마트한 공간 공유 서비스')}</p>
      <form key={formKey} onSubmit={search}>
        <div className="search-box">
          <Icon name="pin" size={20} />
          {input}
          <button type="submit" className="button" aria-label={t('검색하기')}><Icon name="search" size={21} /></button>
        </div>
        <div className="hero-regions">{fields}</div>
      </form>
    </div>
  </section>
}
