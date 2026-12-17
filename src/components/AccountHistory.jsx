import { useState } from 'react'
import BranchPhoto from './BranchPhoto'
import ReservationSummary from './ReservationSummary'
import { Icon, Link, Notice, Status } from './ui'
import { dateLabel, hoursLabel, won } from '../lib/format'

const filters = [
  { value: 'all', label: '전체' },
  { value: 'CONFIRMED', label: '예약 확정' },
  { value: 'PENDING_PAYMENT', label: '결제 대기' },
  { value: 'COMPLETED', label: '이용 완료' },
]

function HistoryDetail({ item, path, payments, status }) {
  return <div className="account-history-detail">
    <ReservationSummary item={item} title={payments ? '결제한 공간' : '예약한 공간'} />
    <section className="account-panel">
      <h3>{payments ? '결제 정보' : '예약 정보'}</h3>
      <dl className="account-fields">
        <div><dt>예약번호</dt><dd>{item.id}</dd></div>
        {payments && <>
          {item.orderId && <div><dt>주문번호</dt><dd>{item.orderId}</dd></div>}
          <div><dt>결제수단</dt><dd>토스페이</dd></div>
        </>}
        <div><dt>{payments ? '결제 상태' : '예약 상태'}</dt><dd><Status value={status} /></dd></div>
      </dl>
      {status === 'PENDING_PAYMENT' && <div className="action-row">
        <Link className="button" to={'/payments/checkout?' + new URLSearchParams({ reservationId: item.id })}>결제하기</Link>
      </div>}
      {!payments && item.status === 'CONFIRMED' && <div className="action-row">
        <Link className="button secondary" to={'/mypage/payments/' + item.id}>결제 상세 보기</Link>
      </div>}
      <Link className="back-link account-back" to={path}><Icon name="arrow" size={15} /> {payments ? '결제' : '예약'} 목록으로</Link>
    </section>
  </div>
}

export default function AccountHistory({ section, id, items, available, checkingMember }) {
  const [filter, setFilter] = useState('all')
  const payments = section === 'payments'
  const path = '/mypage/' + section
  const label = payments ? '결제' : '예약'
  const title = label + (id ? ' 상세' : ' 내역')
  const item = id ? items.find((record) => String(record.id) === id) : null
  const filtered = filter === 'all' ? items : items.filter((record) => record.displayStatus === filter)

  if (!available) return <section className="account-panel">
    <h2>{title}</h2>
    {checkingMember ? <Notice>회원 정보를 확인하고 있어요.</Notice> : <>
      <Notice error>회원 정보를 확인할 수 없어요.</Notice>
      <div className="action-row">
        <Link to="/mypage/profile" className="button secondary">내 정보로 이동</Link>
      </div>
    </>}
  </section>

  if (id) return <section className="account-panel account-history">
    <h2>{title}</h2>
    {item ? <HistoryDetail item={item} path={path} payments={payments} status={payments ? 'DONE' : item.displayStatus} />
      : <div className="account-empty">
        <span className="account-icon"><Icon name={payments ? 'card' : 'calendar'} size={24} /></span>
        <strong>현재 탭에서 {label} 내역을 찾을 수 없어요</strong>
        <Link className="button secondary" to={path}>목록으로 돌아가기</Link>
      </div>}
  </section>

  return <section className="account-panel account-history">
    <div className="account-history-heading">
      <div><h2>{title}</h2><p>현재 브라우저 탭에서 {payments ? '완료한 결제' : '진행한 예약'} 내역이에요.</p></div>
      <strong>전체 {items.length.toLocaleString('ko-KR')}건</strong>
    </div>
    {!payments && items.length > 0 && <div className="account-filters" role="group" aria-label="예약 상태 필터">
      {filters.map(({ value, label }) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
    </div>}
    {!filtered.length ? <div className="account-empty">
      <span className="account-icon"><Icon name={payments ? 'card' : 'calendar'} size={24} /></span>
      <strong>{items.length ? '이 상태의 예약이 없어요' : `아직 ${label} 내역이 없어요`}</strong>
      {items.length
        ? <button type="button" className="button secondary" onClick={() => setFilter('all')}>전체 예약 보기</button>
        : <Link to="/search/list" className="button secondary">공간 둘러보기 <Icon name="arrow" size={16} /></Link>}
    </div> : <ul className="account-history-list">
      {filtered.map((record) => <li key={record.id}>
        <BranchPhoto src={record.image} className="account-history-photo" loading="lazy" />
        <div className="account-history-space">
          <Status value={payments ? 'DONE' : record.displayStatus} />
          <h3>{record.branchName} · {record.roomName}</h3>
          <p>{dateLabel(record.startAt)} · {hoursLabel(record.startAt, record.endAt)}</p>
        </div>
        <div className="account-history-actions">
          <strong>{won(record.amount ?? record.totalPrice)}</strong>
          <Link className="button small secondary" to={path + '/' + record.id} aria-label={`${record.branchName} ${label} ${record.id} 상세 보기`}>상세 보기 <Icon name="chevron" size={14} /></Link>
        </div>
      </li>)}
    </ul>}
  </section>
}
