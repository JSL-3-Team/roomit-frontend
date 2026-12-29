import { useEffect, useRef, useState } from 'react'
import { getOperatingHours, listHolidays, listSpaces } from '../api/roomit'
import BookingPanel from '../components/BookingPanel'
import BranchGuide from '../components/BranchGuide'
import BranchLocation from '../components/BranchLocation'
import BranchReviews from '../components/BranchReviews'
import PhotoGallery from '../components/PhotoGallery'
import SpaceList from '../components/SpaceList'
import { Empty, Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { useLanguage } from '../i18n/language'
import { lastBookingDate, today, won } from '../lib/format'
import { todayHours } from '../lib/openingHours'
import './BranchPage.css'

const sections = [['spaces', '공간'], ['location', '위치'], ['guide', '이용 안내'], ['reviews', '리뷰']]

function scrollToElement(element) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
}

const scrollToSection = (key) => scrollToElement(document.getElementById('branch-' + key))

function BranchDetails({ branch, params, auth }) {
  const { locale, t } = useLanguage()
  const [inventory, setInventory] = useState(null)
  const [schedule, setSchedule] = useState(null)
  const [summary, setSummary] = useState(null)
  const [roomId, setRoomId] = useState(null)
  const booking = useRef(null)
  const open = branch.status === 'OPEN'
  const rooms = inventory?.rooms ?? []
  const room = rooms.find((item) => item.id === roomId) ?? rooms[0]
  const address = [branch.address, branch.addressDetail].filter(Boolean).join(' ')
  const detailPath = '/branches/' + encodeURIComponent(branch.id) + (params.size ? '?' + params : '')
  const loginPath = '/login?' + new URLSearchParams({ returnTo: detailPath })
  const lowestPrice = rooms.length ? Math.min(...rooms.map((item) => item.price)) : null
  const hoursToday = todayHours(schedule, t)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    if (open) listSpaces(branch.id, signal).then((spaces) => {
      if (!signal.aborted) setInventory({ rooms: spaces.filter((space) => space.status === 'AVAILABLE')
        .map((space) => ({ ...space, price: space.priceHour })) })
    }).catch((error) => {
      if (!signal.aborted) setInventory({ error: error.message })
    })
    Promise.all([
      getOperatingHours(branch.id, signal).catch(() => null),
      listHolidays(branch.id, { from: today(), to: lastBookingDate() }, signal).catch(() => []),
    ]).then(([hours, holidays]) => {
      if (!signal.aborted) setSchedule({ hours: hours && Object.fromEntries(hours.map((item) => [item.dayOfWeek, item])), holidays })
    })
    return () => controller.abort()
  }, [branch.id, open])

  function selectRoom(id) {
    setRoomId(id)
    // 한 줄로 보이는 화면에서는 예약 칸이 아래에 있으므로 바로 이동한다.
    if (window.matchMedia('(max-width: 960px)').matches) scrollToElement(booking.current)
  }

  const facts = [
    ['list', '공간', rooms.length > 0 && t('{count}개', { count: rooms.length })],
    ['users', '최대 인원', rooms.length > 0 && t('{count}명', { count: Math.max(...rooms.map((item) => item.capacity)) })],
    ['clock', '오늘 운영시간', hoursToday],
    ['card', '시간당 요금', rooms.length > 0 && won(lowestPrice, locale) + '~'],
  ].filter(([, , value]) => value)

  return <div className="container page branch-page">
    <div className="breadcrumbs"><Link to="/search/list">{t('목록 보기')}</Link> <span>›</span> {branch.name}</div>
    <header className="branch-title">
      <div>
        <h1>{branch.name}</h1>
        <div className="branch-meta">
          {summary?.reviewCount > 0 && <button type="button" onClick={() => scrollToSection('reviews')}><span className="star" aria-hidden="true">★</span>
            <strong>{summary.averageScore.toLocaleString(locale, { minimumFractionDigits: 1 })}</strong> <u>{t('리뷰 {count}개', { count: summary.reviewCount.toLocaleString(locale) })}</u></button>}
          <button type="button" onClick={() => scrollToSection('location')}><Icon name="pin" size={16} /> <u>{address}</u></button>
        </div>
      </div>
      {auth.isAdmin && <Link to={'/branches/' + branch.id + '/edit'} className="button small secondary">{t('지점 수정')}</Link>}
    </header>
    <div className="branch-layout">
      <div className="branch-content">
        <PhotoGallery photos={branch.images} name={branch.name} />
        {facts.length > 0 && <dl className="branch-highlights">{facts.map(([icon, label, value]) => <div key={label}>
          <Icon name={icon} size={20} /><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>}
        <nav className="branch-tabs" aria-label={t('지점 상세 메뉴')}>
          {sections.map(([key, label]) => <button type="button" key={key} onClick={() => scrollToSection(key)}>{t(label)}</button>)}
        </nav>
        <section id="branch-spaces" aria-labelledby="spaces-heading">
          <h2 id="spaces-heading">{t('공간 선택')}</h2>
          {!open ? <p className="muted">{t('현재 이 지점은 예약을 받지 않아요.')}</p>
            : !inventory ? <Notice>{t('예약 공간을 불러오는 중이에요.')}</Notice>
              : inventory.error ? <Notice error>{inventory.error}</Notice>
                : rooms.length ? <SpaceList rooms={rooms} selectedId={room.id} onSelect={selectRoom} />
                  : <p className="muted">{t('현재 예약 가능한 공간이 없어요.')}</p>}
        </section>
        <section id="branch-location" aria-labelledby="location-heading"><h2 id="location-heading">{t('위치')}</h2><BranchLocation branch={branch} address={address} /></section>
        <section id="branch-guide" aria-labelledby="guide-heading"><h2 id="guide-heading">{t('이용 안내')}</h2><BranchGuide schedule={schedule} /></section>
        <div id="branch-reviews"><BranchReviews key={auth.accessToken} branchId={branch.id} auth={auth} loginPath={loginPath} onSummary={setSummary} /></div>
        {room && <div className="branch-book-bar">
          <p><small>{room.name}</small><strong>{won(room.price, locale)}</strong> / {t('시간')}</p>
          <button type="button" className="button" onClick={() => scrollToElement(booking.current)}>{t('예약하기')}</button>
        </div>}
      </div>
      <div className="branch-booking" ref={booking}>
        {room ? <BookingPanel branch={branch} rooms={rooms} room={room} onSelectRoom={setRoomId} initialDate={params.get('date')} auth={auth} />
          : <aside className="panel"><h2>{t('공간 예약')}</h2>
            <p className="muted">{t(open && !inventory ? '예약 공간을 불러오는 중이에요.' : open ? '현재 예약 가능한 공간이 없어요.' : '현재 이 지점은 예약을 받지 않아요.')}</p>
            {inventory && <Link className="button secondary full" to="/search/list">{t('다른 지점 둘러보기')}</Link>}
          </aside>}
      </div>
    </div>
  </div>
}

export default function BranchPage({ id, params, auth }) {
  const { t } = useLanguage()
  const { branches, loading, error } = useBranches(id)
  if (loading || error || !branches.length) return <div className="container page">
    {error ? <Notice error>{error}</Notice> : loading ? <Notice>{t('지점 정보를 불러오는 중이에요.')}</Notice> : <Empty title={t('지점을 찾을 수 없어요.')}><Link to="/search/list">{t('목록으로 돌아가기')}</Link></Empty>}
  </div>
  return <BranchDetails key={id} branch={branches[0]} params={params} auth={auth} />
}
