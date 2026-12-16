import { navigate } from '../lib/navigation'
import { readRegion, splitSearchTerm } from '../data/regions'
import { Icon } from './ui'
import RegionFields from './RegionFields'

export default function SearchHero({ mode = 'home', params = new URLSearchParams() }) {
  const home = mode === 'home'
  const map = mode === 'map'
  const destination = home || map ? '/search/map' : '/search/list'
  const current = splitSearchTerm(params.get('q') ?? '')
  const { region, district } = current.region ? current : readRegion(params)
  const heading = home ? <>지금, 가까운<br /><em>대여 공간</em>을 찾아보세요</>
    : <>원하는 대여 공간을<br /><em>{map ? '지도로' : '목록으로'}</em> 찾아보세요</>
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
    navigate(destination + (next.size ? '?' + next : ''), { scroll: home })
  }

  return <section className={'hero ' + (home ? 'hero-home' : 'hero-search')}>
    <div className="hero-photo" aria-hidden="true" />
    <div className="container hero-content">
      <h1>{heading}</h1>
      <p>{home ? '1시간 단위로 예약하는 스마트한 공간 공유 서비스' : map ? '지도에서 위치를 확인하고, 편리하게 예약하세요.' : '이용 인원과 요금을 비교하고 원하는 공간을 찾아보세요.'}</p>
      <form key={JSON.stringify([current.query, region, district])} onSubmit={search}>
        <div className="search-box">
          <Icon name="pin" size={20} />
          <input aria-label="지역, 공간 이름 또는 유형" name="q" defaultValue={current.query} placeholder="지역, 공간 이름 또는 유형을 검색해보세요" />
          <button type="submit" className="button" aria-label="검색하기"><Icon name="search" size={21} /></button>
        </div>
        <div className="hero-regions"><RegionFields region={region} district={district} /></div>
      </form>
    </div>
  </section>
}
