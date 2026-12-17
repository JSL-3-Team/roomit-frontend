import { useEffect, useState } from 'react'
import { listSpaces } from '../api/roomit'
import BookingPanel from '../components/BookingPanel'
import BranchPhoto from '../components/BranchPhoto'
import { Empty, Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { won } from '../lib/format'

function BranchDetails({ branch, params, auth }) {
  const [photoIndex, setPhotoIndex] = useState(0)
  const [inventory, setInventory] = useState(null)
  const photoGallery = branch.images
  const managedOpen = !branch.external && branch.status === 'OPEN'
  const rooms = inventory?.rooms ?? []
  const fullAddress = [branch.address, branch.addressDetail].filter(Boolean).join(' ')
  const reservationUrl = /^https?:\/\//i.test(branch.reservationUrl ?? '') ? branch.reservationUrl : null

  useEffect(() => {
    if (!managedOpen) return
    const controller = new AbortController()
    listSpaces(branch.id, controller.signal).then((spaces) => {
      if (!controller.signal.aborted) setInventory({ rooms: spaces.filter((space) => space.status === 'AVAILABLE')
        .map((space) => ({ ...space, price: space.priceHour })) })
    }).catch((error) => {
      if (!controller.signal.aborted) setInventory({ error: error.message })
    })
    return () => controller.abort()
  }, [branch.id, managedOpen])

  return <div className="container page">
    <div className="breadcrumbs"><Link to="/search/list">목록 보기</Link> <span>›</span> {branch.name}</div>
    <div className="detail-layout">
      <section>
        <div className="detail-title"><h1>{branch.name}</h1><span className={'badge' + (branch.external ? ' gray' : '')}>{branch.external ? '외부 시설' : rooms.length ? '예약 가능' : '등록 지점'}</span>
          {auth.canRegisterBranch && !branch.external && <Link to={'/branches/' + branch.id + '/edit'} className="button small secondary">지점 수정</Link>}</div>
        <div className="detail-meta"><span><Icon name="pin" /> {fullAddress}</span>
          {branch.rating && <span><b className="star">★</b> {branch.rating.toFixed(1)} ({branch.reviews})</span>}
          {branch.walk && <span>도보 {branch.walk}분</span>}
          {rooms.length > 0 && <span><Icon name="clock" /> 시간당 {won(Math.min(...rooms.map((room) => room.price)))}~</span>}
        </div>
        <BranchPhoto key={photoIndex} className="detail-photo" src={photoGallery[photoIndex]} alt={branch.name + ' 공간 사진 ' + (photoIndex + 1)} />
        {photoGallery.length > 1 && <div className="thumbs">{photoGallery.map((src, index) => <button aria-label={'사진 ' + (index + 1)} aria-pressed={photoIndex === index} key={src} onClick={() => setPhotoIndex(index)}><BranchPhoto src={src} /></button>)}</div>}
        <h2 className="accent-heading">지점 정보</h2>
        <div className="detail-meta"><span><Icon name="pin" /> {fullAddress}</span>
          {branch.phoneNumber && <a href={'tel:' + branch.phoneNumber}><Icon name="phone" /> {branch.phoneNumber}</a>}
        </div>
      </section>
      {rooms.length ? <BookingPanel branch={{ ...branch, rooms }} initialDate={params.get('date')} auth={auth} />
        : <aside className="panel"><h2>이용 안내</h2>
          {managedOpen && !inventory ? <Notice>예약 공간을 불러오는 중이에요.</Notice>
            : inventory?.error ? <Notice error>{inventory.error}</Notice>
              : <p>{branch.external ? '외부 시설의 예약 가능 시간과 요금은 해당 시설에서 확인해 주세요.'
                : managedOpen ? '현재 예약 가능한 공간이 없어요.' : '현재 이 지점은 예약을 받지 않아요.'}</p>}
          {reservationUrl && <a href={reservationUrl} target="_blank" rel="noreferrer" className="button secondary">지점 예약 안내</a>}
        </aside>}
    </div>
  </div>
}

export default function BranchPage({ id, params, auth }) {
  const { branches, loading, error } = useBranches(id)
  if (loading || error || !branches.length) return <div className="container page">
    {error ? <Notice error>{error}</Notice> : loading ? <Notice>지점 정보를 불러오는 중이에요.</Notice> : <Empty title="지점을 찾을 수 없어요."><Link to="/search/list">목록으로 돌아가기</Link></Empty>}
  </div>
  return <BranchDetails key={id} branch={branches[0]} params={params} auth={auth} />
}
