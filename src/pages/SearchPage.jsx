import { useCallback, useState } from 'react'
import { hasKakaoMaps } from '../api/kakaoMaps'
import KakaoBranchMap from '../components/KakaoBranchMap'
import useExternalPlaces, { mergePlaces } from '../data/useExternalPlaces'
import BranchCard from '../components/BranchCard'
import SearchHero from '../components/SearchHero'
import { Empty, Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { demoMode } from '../lib/sessionData'
import { navigate } from '../lib/navigation'
import { today } from '../lib/format'

function searchPath(mode, params, updates) {
  const next = new URLSearchParams(params)
  Object.entries(updates).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key))
  return '/search/' + mode + (next.size ? '?' + next : '')
}

export default function SearchPage({ mode, params }) {
  const { branches, loading, error } = useBranches()
  const query = (params.get('q') ?? '').trim().toLowerCase()
  const region = params.get('region') ?? ''
  const demoList = demoMode && mode === 'list'
  const people = Number(params.get('people')) || 1
  const bookable = (!demoMode || demoList) && params.get('bookable') === '1'
  const order = params.get('sort') ?? ''
  const [area, setArea] = useState(undefined)
  const onBounds = useCallback((area) => {
    setArea((previous) => JSON.stringify(previous) === JSON.stringify(area) ? previous : area)
  }, [])
  const searchText = [region || (area ? '' : '서울'), query, '스터디룸'].filter(Boolean).join(' ')
  const canSearchExternal = hasKakaoMaps && !bookable && (mode === 'map' ? Boolean(area) : !demoMode)
  const external = useExternalPlaces(canSearchExternal, searchText, area)
  const registered = (demoMode && mode === 'map' ? [] : branches).filter((branch) =>
    (!query || [branch.name, branch.address].join(' ').toLowerCase().includes(query)) &&
    (!region || branch.district === region) &&
    (!demoMode || people <= 1 || branch.rooms.some((room) => room.capacity >= people)) &&
    (!bookable || branch.rooms.length > 0) &&
    (!area || (branch.latitude != null && branch.longitude != null &&
      branch.latitude >= area.south && branch.latitude <= area.north &&
      branch.longitude >= area.west && branch.longitude <= area.east)))
  const filtered = mergePlaces(registered, external.places)
  const minPrice = (branch) => Math.min(...branch.rooms.map((room) => room.price))
  if (order === 'price' && demoList) filtered.sort((a, b) => minPrice(a) - minPrice(b))
  if (order === 'distance' && demoList) filtered.sort((a, b) => (a.walk ?? Infinity) - (b.walk ?? Infinity))
  const perPage = mode === 'map' ? 4 : 6
  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage))
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.get('page'), 10) || 1))
  const date = params.get('date') ?? ''
  const detailQuery = date ? '?' + new URLSearchParams({ date }) : ''

  function applyFilters(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    navigate(searchPath(mode, params, {
      region: form.get('region'), people: form.get('people'), bookable: form.get('bookable'),
      date: form.get('date'), page: null,
    }), { scroll: false })
  }

  return <>
    <SearchHero mode={mode} params={params} />
    <div className="container search-layout">
      <form className="filters" key={String(params)} onSubmit={applyFilters}>
        <label>지역 선택<select name="region" defaultValue={region}><option value="">서울 전체</option><option>강남구</option><option>마포구</option><option>서대문구</option></select></label>
        {demoList && <><label>이용 인원<select name="people" defaultValue={people}><option value="1">1명 이상</option>{[2, 4, 6, 8, 10].map((count) => <option key={count} value={count}>{count}명 이상</option>)}</select></label>
          <label>이용 날짜<input name="date" type="date" min={today()} defaultValue={date} /><small>선택한 날짜를 예약 화면에 전달해요.</small></label>
          <label className="checkbox"><input type="checkbox" name="bookable" value="1" defaultChecked={bookable} /> 예약 가능 지점만</label></>}
        <button type="submit" className="button full"><Icon name="search" /> 검색하기</button>
        <Link to={'/search/' + mode} className="reset-link">필터 초기화</Link>
      </form>
      <div className="result-area">
        <div className="result-toolbar">
          <strong>스터디룸 <em>{filtered.length}</em>개</strong>
          {demoList && <select aria-label="정렬 순서" value={order} onChange={(event) => navigate(searchPath(mode, params, { sort: event.target.value, page: null }), { scroll: false })}>
            <option value="">추천순</option><option value="distance">도보 거리순</option><option value="price">가격 낮은순</option>
          </select>}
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
            {(loading || external.loading) && <Notice>스터디룸을 불러오는 중이에요.</Notice>}
            {!filtered.length && !loading && !external.loading && !error && !external.error && (mode === 'list' || area) &&
              <Empty title="검색 결과가 없어요.">지역이나 검색 조건을 바꿔 보세요.</Empty>}
            {pageCount > 1 && <nav className="pagination" aria-label="검색 결과 페이지">{Array.from({ length: pageCount }, (_, index) =>
              <Link key={index} to={searchPath(mode, params, { page: index + 1 })} aria-current={page === index + 1 ? 'page' : undefined}>{index + 1}</Link>)}</nav>}
          </div>
          {mode === 'map' && (hasKakaoMaps ? <KakaoBranchMap branches={filtered} query={detailQuery} onBounds={onBounds} region={region} />
            : <section className="map-panel" aria-label="카카오맵"><p className="map-empty">지도에 연결하려면 카카오맵 JavaScript 키를 설정해 주세요.</p></section>)}
        </div>
      </div>
    </div>
  </>
}
