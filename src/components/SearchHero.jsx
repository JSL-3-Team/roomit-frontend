import { navigate } from '../lib/navigation'
import { Icon, Link } from './ui'

export default function SearchHero({ mode = 'home', params = new URLSearchParams() }) {
  const home = mode === 'home'
  const map = mode === 'map'
  const destination = home || map ? '/search/map' : '/search/list'
  const heading = home ? <>지금, 가까운<br /><em>스터디룸</em>을 찾아보세요</>
    : <>원하는 스터디룸을<br /><em>{map ? '지도로' : '목록으로'}</em> 찾아보세요</>
  function search(event) {
    event.preventDefault()
    const query = new URLSearchParams(params)
    const value = new FormData(event.currentTarget).get('q').trim()
    if (value) query.set('q', value)
    else query.delete('q')
    const region = new FormData(event.currentTarget).get('region')
    if (region) query.set('region', region)
    else query.delete('region')
    query.delete('page')
    navigate(destination + (query.size ? '?' + query : ''))
  }

  return <section className={'hero ' + (home ? 'hero-home' : 'hero-search')}>
    <div className="hero-photo" aria-hidden="true" />
    <div className="container hero-content">
      <h1>{heading}</h1>
      <p>{home ? '1시간 단위로 예약하는 스마트한 공간 공유 서비스' : map ? '지도에서 위치를 확인하고, 편리하게 예약하세요.' : '이용 인원과 요금을 비교하고 원하는 공간을 찾아보세요.'}</p>
      <form key={params.get('q') + (params.get('region') ?? '')} className="search-box" onSubmit={search}>
        <Icon name="pin" size={20} />
        <input aria-label="지역 또는 지점명" name="q" defaultValue={params.get('q') ?? ''} placeholder="지역 또는 지점명을 검색해보세요" />
        {!home && <select aria-label="검색 지역" name="region" defaultValue={params.get('region') ?? ''}><option value="">서울 전체</option><option>강남구</option><option>마포구</option><option>서대문구</option></select>}
        <button type="submit" className="button" aria-label="검색하기"><Icon name="search" size={21} /></button>
      </form>
      {home && <div className="quick-search">
        <Link to="/search/map"><Icon name="pin" size={15} /> 지도에서 찾기</Link>
        <a href="#popular"><span className="star">★</span> 인기 스터디룸</a>
        <Link to="/search/list?region=강남구">강남구</Link>
        <Link to="/search/list?q=홍대">홍대입구</Link>
      </div>}
    </div>
  </section>
}
