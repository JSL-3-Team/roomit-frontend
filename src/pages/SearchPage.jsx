import { useCallback, useState } from 'react'
import { hasKakaoMaps } from '../api/kakaoMaps'
import KakaoBranchMap from '../components/KakaoBranchMap'
import useExternalPlaces, { mergePlaces } from '../data/useExternalPlaces'
import BranchCard from '../components/BranchCard'
import RegionFields from '../components/RegionFields'
import SearchHero from '../components/SearchHero'
import { Empty, Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { matchesRegion, readRegion, splitSearchTerm } from '../data/regions'
import { navigate } from '../lib/navigation'

function searchPath(mode, params, updates) {
  const next = new URLSearchParams(params)
  Object.entries(updates).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key))
  return '/search/' + mode + (next.size ? '?' + next : '')
}

function sameBounds(first, second) {
  return first === second || Boolean(first && second && first.south === second.south && first.west === second.west &&
    first.north === second.north && first.east === second.east)
}

export default function SearchPage({ mode, params }) {
  const { branches, loading, error } = useBranches()
  const typed = splitSearchTerm(params.get('q') ?? '')
  const query = typed.query
  const normalizedQuery = query.toLowerCase()
  const { region, district } = typed.region ? typed : readRegion(params)
  const regionQuery = [region, district].filter(Boolean).join(' ')
  const [{ viewport, area, searchedRegion }, setMapBounds] = useState({})
  const onBounds = useCallback((bounds, search = false, regionQuery) => {
    setMapBounds((previous) => {
      const viewport = sameBounds(previous.viewport, bounds) ? previous.viewport : bounds
      const area = search && !sameBounds(previous.area, bounds) ? bounds : previous.area
      const searchedRegion = search ? regionQuery : previous.searchedRegion
      return viewport === previous.viewport && area === previous.area && searchedRegion === previous.searchedRegion
        ? previous : { viewport, area, searchedRegion }
    })
  }, [])
  const mapReady = searchedRegion === regionQuery
  const canSearchHere = Boolean(mapReady && viewport && !sameBounds(viewport, area))
  const canSearchExternal = hasKakaoMaps && (mode === 'list' || mapReady)
  const external = useExternalPlaces(canSearchExternal, query, regionQuery, area)
  const registered = branches.filter((branch) =>
    (!normalizedQuery || [branch.name, branch.address].join(' ').toLowerCase().includes(normalizedQuery)) &&
    matchesRegion(branch.address, region, district) &&
    (!area || (branch.latitude != null && branch.longitude != null &&
      branch.latitude >= area.south && branch.latitude <= area.north &&
      branch.longitude >= area.west && branch.longitude <= area.east)))
  const filtered = mergePlaces(registered, external.places.filter((place) => matchesRegion(place.address, region, district)))
  const perPage = mode === 'map' ? 4 : 6
  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage))
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.get('page'), 10) || 1))
  const date = params.get('date') ?? ''
  const detailQuery = date ? '?' + new URLSearchParams({ date }) : ''

  function applyFilters(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    navigate(searchPath(mode, params, {
      q: query, region: form.get('region'), district: form.get('district'), page: null,
    }), { scroll: false })
  }

  function searchHere() {
    onBounds(viewport, true, regionQuery)
    navigate(searchPath(mode, params, { page: null }), { replace: true, scroll: false })
  }

  return <>
    <SearchHero mode={mode} params={params} />
    <div className="container search-layout">
      <form className="filters" key={String(params)} onSubmit={applyFilters}>
        <RegionFields region={region} district={district} />
        <button type="submit" className="button full"><Icon name="search" /> 검색하기</button>
        <Link to={'/search/' + mode} className="reset-link">필터 초기화</Link>
      </form>
      <div className="result-area">
        <div className="result-toolbar">
          <strong>공간 <em>{filtered.length}</em>개{external.loading && filtered.length > 0 && <small role="status"> · 검색 중</small>}</strong>
          <div className="toggle">
            <Link to={searchPath('map', params, { page: null })} className={mode === 'map' ? 'chosen' : ''}><Icon name="pin" size={16} /> 지도 보기</Link>
            <Link to={searchPath('list', params, { page: null })} className={mode === 'list' ? 'chosen' : ''}><Icon name="list" size={16} /> 목록 보기</Link>
          </div>
        </div>
        <div className={mode === 'map' ? 'map-results' : ''}>
          <div className="result-list">
            {error && <Notice error>등록 지점을 불러오지 못했어요. {error}</Notice>}
            {external.error && <Notice error>{external.error}</Notice>}
            {filtered.slice((page - 1) * perPage, page * perPage).map((branch) => <BranchCard key={branch.id} branch={branch} horizontal query={detailQuery} />)}
            {(loading || external.loading) && !filtered.length && <Notice>공간을 불러오는 중이에요.</Notice>}
            {!filtered.length && !loading && !external.loading && !error && !external.error && (mode === 'list' || area) &&
              <Empty title="검색 결과가 없어요.">지역이나 검색 조건을 바꿔 보세요.</Empty>}
            {pageCount > 1 && <nav className="pagination" aria-label="검색 결과 페이지">{Array.from({ length: pageCount }, (_, index) =>
              <Link key={index} to={searchPath(mode, params, { page: index + 1 })} aria-current={page === index + 1 ? 'page' : undefined}>{index + 1}</Link>)}</nav>}
          </div>
          {mode === 'map' && (hasKakaoMaps ? <KakaoBranchMap branches={filtered} query={detailQuery} onBounds={onBounds}
            onSearchHere={canSearchHere ? searchHere : undefined} region={region} district={district} />
            : <section className="map-panel" aria-label="카카오맵"><p className="map-empty">지도에 연결하려면 카카오맵 JavaScript 키를 설정해 주세요.</p></section>)}
        </div>
      </div>
    </div>
  </>
}
