import { useState } from 'react'
import BookingPanel from '../components/BookingPanel'
import { Empty, Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { demoMode } from '../lib/sessionData'
import { won } from '../lib/format'

function BranchDetails({ branch, params }) {
  const [photoIndex, setPhotoIndex] = useState(0)
  const photoGallery = branch.images ?? [branch.image]
  const spaceId = Number(import.meta.env.VITE_ROOMIT_TEST_SPACE_ID)
  const canTest = !demoMode && branch.status === 'OPEN' && Number.isSafeInteger(spaceId) && spaceId > 0 && branch.id === import.meta.env.VITE_ROOMIT_TEST_BRANCH_ID
  const booking = canTest ? { ...branch, rooms: [{ id: spaceId, name: '테스트 공간', capacity: 8 }] } : branch
  return <div className="container page">
    <div className="breadcrumbs"><Link to="/search/list">목록 보기</Link> <span>›</span> {branch.name}</div>
    <div className="detail-layout">
      <section>
        <div className="detail-title"><h1>{branch.name}</h1><span className={'badge' + (branch.external ? ' gray' : '')}>{branch.external ? '외부 시설' : booking.rooms.length ? '예약 가능' : '등록 지점'}</span></div>
        <div className="detail-meta"><span><Icon name="pin" /> {branch.address}</span>
          {branch.rating && <span><b className="star">★</b> {branch.rating.toFixed(1)} ({branch.reviews})</span>}
          {branch.walk && <span>도보 {branch.walk}분</span>}
          {demoMode && branch.rooms.length > 0 && <span><Icon name="clock" /> 시간당 {won(Math.min(...branch.rooms.map((room) => room.price)))}~</span>}
        </div>
        <img className="detail-photo" src={photoGallery[photoIndex]} alt={branch.name + ' 공간 예시 ' + (photoIndex + 1)} />
        {photoGallery.length > 1 && <div className="thumbs">{photoGallery.map((src, index) => <button aria-label={'사진 ' + (index + 1)} aria-pressed={photoIndex === index} key={src} onClick={() => setPhotoIndex(index)}><img src={src} alt="" /></button>)}</div>}
        <h2 className="accent-heading">지점 정보</h2>
        <div className="detail-meta"><span><Icon name="pin" /> {branch.address}</span>
          {branch.phoneNumber && <a href={'tel:' + branch.phoneNumber}><Icon name="phone" /> {branch.phoneNumber}</a>}
          {demoMode && !branch.external && <span><Icon name="clock" /> 매일 09:00–22:00</span>}
        </div>
      </section>
      {booking.rooms.length ? <BookingPanel branch={booking} initialDate={params.get('date')} />
        : <aside className="panel"><h2>이용 안내</h2><p>{branch.external ? '외부 시설이에요. 이용 가능 시간과 요금은 현장에서 확인해 주세요.' : '개별 공간과 예약 가능 시간 API가 연결되면 이 지점에서 예약할 수 있어요.'}</p></aside>}
    </div>
  </div>
}

export default function BranchPage({ id, params }) {
  const { branches, loading, error } = useBranches(id)
  if (loading || error || !branches.length) return <div className="container page">
    {error ? <Notice error>{error}</Notice> : loading ? <Notice>지점 정보를 불러오는 중이에요.</Notice> : <Empty title="지점을 찾을 수 없어요."><Link to="/search/list">목록으로 돌아가기</Link></Empty>}
  </div>
  return <BranchDetails key={id} branch={branches[0]} params={params} />
}
