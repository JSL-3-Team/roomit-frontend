import { useLanguage } from '../i18n/language'
import { useCallback, useRef, useState } from 'react'
import { hasKakaoMaps } from '../api/kakaoMaps'
import KakaoBranchMap from '../components/KakaoBranchMap'
import useExternalPlaces, { mergePlaces } from '../data/useExternalPlaces'
import BranchCard from '../components/BranchCard'
import PlaceGuide from '../components/PlaceGuide'
import SearchHero from '../components/SearchHero'
import { Empty, Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import useDeviceLocation from '../data/useDeviceLocation'
import { allSearchRegions, defaultSearchRegion, matchesRegion, nearbyRegion, readRegion, splitSearchTerm } from '../data/regions'
import { navigate } from '../lib/navigation'

function searchPath(params, updates) {
  const next = new URLSearchParams(params)
  Object.entries(updates).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key))
  return '/search/map' + (next.size ? '?' + next : '')
}

function sameBounds(first, second) {
  return first === second || Boolean(first && second && first.south === second.south && first.west === second.west &&
    first.north === second.north && first.east === second.east)
}

function withinBounds(place, area) {
  return !area || (place.latitude != null && place.longitude != null &&
    place.latitude >= area.south && place.latitude <= area.north &&
    place.longitude >= area.west && place.longitude <= area.east)
}

function ResultGroup({ items, external = false, detailQuery }) {
  const { t } = useLanguage()
  if (!items.length) return null
  const headingId = external ? 'external-results-title' : 'registered-results-title'
  return <section className={'result-group' + (external ? ' external' : '')} aria-labelledby={headingId}>
    <h3 id={headingId}>{t(external ? '외부 시설 목록' : '룸잇 등록 지점')}</h3>
    <ul className="result-cards">
      {items.map((branch) => <li key={branch.id}><BranchCard branch={branch} horizontal query={detailQuery} /></li>)}
    </ul>
  </section>
}

export default function SearchPage({ params }) {
  const { locale, t } = useLanguage()
  const { branches, loading, error } = useBranches()
  const [guideOpen, setGuideOpen] = useState(false)
  const guideToggle = useRef(null)
  const typed = splitSearchTerm(params.get('q') ?? '')
  const query = typed.query
  const normalizedQuery = query.toLowerCase()
  const selected = typed.region ? typed : readRegion(params)
  const nearby = selected.region === nearbyRegion
  const region = nearby ? '' : selected.region
  const { district } = selected
  const { position, locating, locationError, locate } = useDeviceLocation(hasKakaoMaps && !region, nearby)
  const deviceLocation = region ? null : position
  const mapTarget = JSON.stringify([region, district, deviceLocation])
  const [{ viewport, initialBounds, target: currentMapTarget }, setMapBounds] = useState({})
  const [mapSearch, setMapSearch] = useState(null)
  const onBounds = useCallback((bounds, initial = false, target) => {
    setMapBounds((previous) => {
      const viewport = sameBounds(previous.viewport, bounds) ? previous.viewport : bounds
      const initialBounds = initial && !sameBounds(previous.initialBounds, bounds) ? bounds : previous.initialBounds
      const currentTarget = initial ? target : previous.target
      return viewport === previous.viewport && initialBounds === previous.initialBounds && currentTarget === previous.target
        ? previous : { viewport, initialBounds, target: currentTarget }
    })
  }, [])
  const searchKey = JSON.stringify([query, mapTarget])
  const mapReady = currentMapTarget === mapTarget
  const localBounds = deviceLocation && mapReady ? initialBounds : undefined
  const manualBounds = mapSearch?.key === searchKey ? mapSearch.bounds : undefined
  const area = manualBounds ?? localBounds
  const searchRegion = region || (area ? '' : defaultSearchRegion)
  const regionQuery = searchRegion === allSearchRegions ? '' : [searchRegion, district].filter(Boolean).join(' ')
  const canSearchHere = Boolean(mapReady && viewport && !sameBounds(viewport, area ?? initialBounds))
  const external = useExternalPlaces(hasKakaoMaps, query, regionQuery, area)
  const registered = branches.filter((branch) =>
    (!normalizedQuery || [branch.name, branch.address].join(' ').toLowerCase().includes(normalizedQuery)) &&
    matchesRegion(branch.address, searchRegion, district) && withinBounds(branch, area))
  const filtered = mergePlaces(registered, external.places.filter((place) =>
    matchesRegion(place.address, searchRegion, district) && withinBounds(place, area)))
  const perPage = 6
  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage))
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.get('page'), 10) || 1))
  const visible = filtered.slice((page - 1) * perPage, page * perPage)
  const date = params.get('date') ?? ''
  const detailQuery = date ? '?' + new URLSearchParams({ date }) : ''

  function searchHere() {
    setMapSearch({ key: searchKey, bounds: viewport })
    navigate(searchPath(params, { page: null }), { replace: true, scroll: false })
  }

  async function useCurrentLocation() {
    const pageUrl = window.location.href
    if (await locate() && window.location.href === pageUrl) {
      setMapSearch(null)
      navigate(searchPath(params, { q: query, region: nearbyRegion, district: null, page: null }), { replace: true, scroll: false })
    }
  }

  return <div className="container search-layout">
    <SearchHero compact params={params} action={<button type="button" ref={guideToggle} className="guide-toggle"
      aria-expanded={guideOpen} aria-controls="place-guide" onClick={() => setGuideOpen(!guideOpen)}>
      <Icon name="info" size={17} />{t('등록 지점·외부 시설 안내')}</button>} />
    {guideOpen && <PlaceGuide id="place-guide" onClose={() => {
      setGuideOpen(false)
      guideToggle.current?.focus()
    }} />}
    <div className="map-results">
      {hasKakaoMaps ? <KakaoBranchMap branches={filtered} query={detailQuery} onBounds={onBounds}
        onSearchHere={canSearchHere ? searchHere : undefined} region={region} district={district}
        deviceLocation={deviceLocation} target={mapTarget} onLocate={useCurrentLocation} locating={locating} />
        : <section className="map-panel" aria-label={t('카카오맵')}><p className="map-empty">{t('지도에 연결하려면 카카오맵 JavaScript 키를 설정해 주세요.')}</p></section>}
      <section className="result-area" aria-labelledby="search-results-title">
        <div className="result-toolbar">
          <h2 id="search-results-title">{t('검색 결과: {count}개', { count: filtered.length.toLocaleString(locale) })}</h2>
          {external.loading && filtered.length > 0 && <small role="status">{t('검색 중')}</small>}
          {!region && !manualBounds && <small>{t(localBounds ? '현재 위치 기준' : '서울 기준')}</small>}
          {(query || region || nearby || manualBounds) && <Link to={searchPath(params, { q: null, region: null, district: null, page: null })}
            className="reset-link" onClick={() => setMapSearch(null)}>{t('필터 초기화')}</Link>}
        </div>
        <div className="result-list" key={JSON.stringify([searchKey, page, area])}>
          {locationError && !region && <Notice error>{locationError}</Notice>}
          {error && <Notice error>{t('등록 지점을 불러오지 못했어요.')} {t(error)}</Notice>}
          {external.error && <Notice error>{external.error}</Notice>}
          <ResultGroup items={visible.filter((branch) => !branch.external)} detailQuery={detailQuery} />
          <ResultGroup items={visible.filter((branch) => branch.external)} detailQuery={detailQuery} external />
          {(loading || external.loading) && !filtered.length && <Notice>{t('공간을 불러오는 중이에요.')}</Notice>}
          {!filtered.length && !loading && !external.loading && !error && !external.error &&
            <Empty title={t('검색 결과가 없어요.')}>{t('지역이나 검색 조건을 바꿔 보세요.')}</Empty>}
        </div>
        {pageCount > 1 && <nav className="pagination" aria-label={t('검색 결과 페이지')}>{Array.from({ length: pageCount }, (_, index) =>
          <Link key={index} to={searchPath(params, { page: index + 1 })} aria-current={page === index + 1 ? 'page' : undefined}>{index + 1}</Link>)}</nav>}
      </section>
    </div>
  </div>
}
