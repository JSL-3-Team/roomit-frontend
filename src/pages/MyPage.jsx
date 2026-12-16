import { useState } from 'react'
import ReservationSummary from '../components/ReservationSummary'
import { Empty, Icon, Link, Notice, Status } from '../components/ui'
import { dateLabel, hoursLabel, won } from '../lib/format'
import { demoMode, saveReservation, useReservations } from '../lib/sessionData'

function reservationStatus(item, now) {
  if (item.status === 'PENDING_PAYMENT' && Date.parse(item.expiresAt) <= now) return 'EXPIRED'
  if (item.status === 'CONFIRMED' && Date.parse(item.endAt) <= now) return 'COMPLETED'
  return item.status
}

function HistoryList({ items, payments }) {
  const [past, setPast] = useState(false)
  const [page, setPage] = useState(1)
  const [now] = useState(Date.now)
  const matching = payments ? items.filter((item) => item.paidAt) : items.filter((item) =>
    (['EXPIRED', 'CANCELED', 'COMPLETED'].includes(reservationStatus(item, now)) || Date.parse(item.endAt) < now) === past)
  const visiblePage = Math.min(page, Math.max(1, Math.ceil(matching.length / 5)))
  const path = payments ? '/mypage/payments/' : '/mypage/reservations/'
  return <>
    <h2>{payments ? '결제 내역' : '예약 내역'}</h2>
    {!payments && <div className="tabs" aria-label="예약 기간">
      <button type="button" className={!past ? 'chosen' : ''} aria-pressed={!past} onClick={() => { setPast(false); setPage(1) }}>이용 예정</button>
      <button type="button" className={past ? 'chosen' : ''} aria-pressed={past} onClick={() => { setPast(true); setPage(1) }}>지난 예약</button>
    </div>}
    {!matching.length ? <Empty title={payments ? '결제 내역이 없어요.' : '예약 내역이 없어요.'}><Link to="/search/list">대여 공간 둘러보기</Link></Empty>
      : <div className="history-list">{matching.slice((visiblePage - 1) * 5, visiblePage * 5).map((item) => <article key={item.id} className="history-row">
        <img src={item.image} alt="" /><div><h3>{item.branchName}</h3><p>{item.roomName} · {dateLabel(item.startAt)} · {hoursLabel(item.startAt, item.endAt)}</p></div>
        <div><Status value={payments ? item.status === 'CANCELED' ? 'CANCELED' : 'DONE' : reservationStatus(item, now)} /><strong>{won(item.amount ?? item.totalPrice)}</strong></div>
        <Link to={path + item.id} className="button small secondary">상세 보기</Link>
      </article>)}</div>}
    {matching.length > 5 && <div className="pagination">{Array.from({ length: Math.ceil(matching.length / 5) }, (_, index) => <button key={index} type="button" aria-current={visiblePage === index + 1 ? 'page' : undefined} onClick={() => setPage(index + 1)}>{index + 1}</button>)}</div>}
  </>
}

function Detail({ item, payments }) {
  const [cancelOpen, setCancelOpen] = useState(false)
  const [error, setError] = useState('')
  const [now] = useState(Date.now)
  const canCancel = demoMode && item.status === 'CONFIRMED' && Date.parse(item.startAt) - now >= 24 * 60 * 60_000
  const path = payments ? '/mypage/payments' : '/mypage/reservations'
  const status = reservationStatus(item, now)

  function cancel(event) {
    event.preventDefault()
    if (!canCancel || Date.parse(item.startAt) - Date.now() < 24 * 60 * 60_000) {
      setError('이용 시작 24시간 전까지만 취소할 수 있어요.')
      return
    }
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim()
    if (!reason) {
      setError('취소 사유를 입력해 주세요.')
      return
    }
    saveReservation({ ...item, status: 'CANCELED', cancelReason: reason, canceledAt: new Date().toISOString() })
    setCancelOpen(false)
    setError('')
  }

  return <>
    <Link className="back-link" to={path}>← {payments ? '결제 내역' : '예약 내역'}</Link>
    <div className="detail-title"><h2>{payments ? '결제 상세' : '예약 상세'}</h2><Status value={payments && item.paidAt && status !== 'CANCELED' ? 'DONE' : status} /></div>
    <ReservationSummary item={item} title={payments ? '결제한 공간' : '예약한 공간'} />
    <div className="info-grid">
      <div><small>{payments ? '주문번호' : '예약번호'}</small><strong>{payments ? item.orderId ?? '확인 중' : item.id}</strong></div>
      {payments && <div><small>결제수단</small><strong>{demoMode ? '데모 결제' : '토스페이'}</strong></div>}
      {item.paidAt && <div><small>결제 일시</small><strong>{new Date(item.paidAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}</strong></div>}
      {item.canceledAt && <><div><small>취소 일시</small><strong>{new Date(item.canceledAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}</strong></div>
        <div><small>취소 금액</small><strong>{won(item.amount ?? item.totalPrice)}</strong></div><div><small>취소 사유</small><strong>{item.cancelReason}</strong></div></>}
    </div>
    <div className="action-row">
      {!payments && item.paidAt && <Link to={'/mypage/payments/' + item.id} className="button secondary">결제 상세 보기</Link>}
      {status === 'PENDING_PAYMENT' && <Link to={'/payments/checkout?reservationId=' + item.id} className="button">결제하기</Link>}
      {payments && canCancel && <button type="button" className="button danger" onClick={() => setCancelOpen(true)}>결제 취소 요청</button>}
    </div>
    {payments && demoMode && status !== 'CANCELED' && <p className="fine-print">이용 시작 시각 24시간 전까지 전체 취소 가능</p>}
    {cancelOpen && <form className="cancel-form" onSubmit={cancel}>
      <label>취소 사유<textarea name="reason" required maxLength={200} autoFocus /></label>
      {error && <Notice error>{error}</Notice>}
      <div className="action-row"><button type="button" className="button secondary" onClick={() => { setCancelOpen(false); setError('') }}>돌아가기</button>
        <button className="button danger" type="submit">데모 결제 취소</button></div>
    </form>}
  </>
}

export default function MyPage({ id, payments }) {
  const records = useReservations()
  const items = Object.values(records).reverse()
  const item = records[id]
  return <div className="container page">
    <h1>마이페이지</h1>
    <div className="account-layout">
      <aside className="panel account-nav" aria-label="마이페이지 메뉴">
        <Link to="/mypage/reservations" aria-current={!payments ? 'page' : undefined}><Icon name="calendar" /> 예약 내역</Link>
        <Link to="/mypage/payments" aria-current={payments ? 'page' : undefined}><Icon name="card" /> 결제 내역</Link>
      </aside>
      <section className="panel account-content">
        {!demoMode && <Notice>현재 탭에서 진행한 내역이에요. 서버 내역 조회와 취소 API 연결이 필요해요.</Notice>}
        {id ? item && (!payments || item.paidAt) ? <Detail key={id + payments} item={item} payments={payments} /> : <Empty title="내역을 찾지 못했어요." />
          : <HistoryList key={String(payments)} items={items} payments={payments} />}
      </section>
    </div>
  </div>
}
