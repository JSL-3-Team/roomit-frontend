import { useEffect, useId, useRef, useState } from 'react'
import { hasKakaoMaps, searchBranchLocations } from '../api/kakaoMaps'
import { Notice } from './ui'

export default function BranchAddressSearch({ address, addressDetail, onSelect, onDetailChange }) {
  const inputId = useId()
  const searchId = useId()
  const detailInput = useRef(null)
  const requestId = useRef(0)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('address')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [details, setDetails] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => { requestId.current += 1 }, [])

  function resetSearch() {
    requestId.current += 1
    setResults(null)
    setError('')
    setPending(false)
  }

  async function search() {
    if (!query.trim() || !hasKakaoMaps || pending) return
    const request = ++requestId.current
    setPending(true)
    setResults(null)
    setError('')
    try {
      const locations = await searchBranchLocations(query.trim(), mode)
      if (request === requestId.current) setResults(locations)
    } catch (failure) {
      if (request === requestId.current) setError(failure.message)
    } finally {
      if (request === requestId.current) setPending(false)
    }
  }

  function choose(location) {
    onSelect(location)
    setDetails(location)
    setOpen(false)
    window.requestAnimationFrame(() => detailInput.current?.focus())
  }

  const selected = details?.address === address ? details : null
  const addressLabel = selected?.roadAddress === address ? '도로명주소'
    : selected?.jibunAddress === address ? '지번주소' : '지점 주소'
  const fields = selected ? [
    ['우편번호', selected.zonecode],
    ['도로명주소', selected.roadAddress === address ? '' : selected.roadAddress],
    ['지번주소', selected.jibunAddress === address ? '' : selected.jibunAddress],
    ['건물명', selected.buildingName],
  ].filter(([, value]) => value) : []

  return <div className="branch-address-search">
    <label htmlFor={inputId}>{addressLabel}</label>
    <div className="address-search-controls">
      <input id={inputId} value={address} readOnly placeholder="주소 찾기에서 선택해 주세요" />
      <button className="button secondary" type="button" aria-expanded={open} aria-controls={open ? searchId : undefined}
        onClick={() => {
          resetSearch()
          setQuery(open ? '' : address)
          setMode('address')
          setOpen(!open)
        }}>
        {open ? '닫기' : '주소 찾기'}
      </button>
    </div>
    {open && <div id={searchId} className="address-picker">
      <label>검색 유형<select value={mode} onChange={(event) => { setMode(event.target.value); resetSearch() }}>
        <option value="address">도로명·지번</option><option value="place">건물·장소명</option>
      </select></label>
      <div className="address-search-controls">
        <input aria-label="카카오 검색어" value={query} maxLength={300} autoComplete="off"
          placeholder={mode === 'address' ? '예: 대전 유성구 대학로 82' : '예: 코엑스'}
          onChange={(event) => { setQuery(event.target.value); resetSearch() }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            search()
          }} />
        <button className="button" type="button" disabled={!hasKakaoMaps || pending || !query.trim()} onClick={search}>
          {pending ? '검색 중…' : '검색'}
        </button>
      </div>
      {!hasKakaoMaps && <Notice>주소를 찾으려면 카카오맵 JavaScript 키를 설정해 주세요.</Notice>}
      {error && <Notice error>{error}</Notice>}
      {results && (results.length ? <ul className="address-results" aria-label="카카오 검색 결과">
        {results.map((location) => <li key={location.id ?? location.address}>
          <button type="button" onClick={() => choose(location)}>
            {location.buildingName && <strong>{location.buildingName}</strong>}
            <span>{location.address}{location.zonecode && ' (' + location.zonecode + ')'}</span>
          </button>
        </li>)}
      </ul> : <Notice>일치하는 결과가 없어요. 건물 번호까지 입력하거나 검색 유형을 바꿔 보세요.</Notice>)}
    </div>}
    {fields.length > 0 && <dl className="address-details">{fields.map(([name, value]) => <div key={name}>
      <dt>{name}</dt><dd>{value}</dd>
    </div>)}</dl>}
    <label className="branch-address-detail">상세주소 (선택)
      <input ref={detailInput} name="addressDetail" value={addressDetail} onChange={(event) => onDetailChange(event.target.value)}
        maxLength={100} autoComplete="address-line2" placeholder="예: 3층 301호" />
    </label>
  </div>
}
