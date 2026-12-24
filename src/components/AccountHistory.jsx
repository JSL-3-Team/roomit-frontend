import { useLanguage } from '../i18n/language'
import { isPendingReservationCancelable } from '../lib/booking'
import { navigate } from '../lib/navigation'
import BranchPhoto from './BranchPhoto'
import CancelBooking from './CancelBooking'
import Pagination from './Pagination'
import ReservationReview from './ReservationReview'
import ReservationSummary from './ReservationSummary'
import { Icon, Link, Notice, Status } from './ui'
import { dateLabel, hoursLabel, won } from '../lib/format'

const filters = [
  { value: 'all', label: '전체' },
  { value: 'CONFIRMED', label: '예약 확정' },
  { value: 'PENDING_PAYMENT', label: '결제 대기' },
  { value: 'COMPLETED', label: '이용 완료' },
]

function HistoryDetail({ item, path, payments, status, now, accessToken, reload, bookingPayment }) {
  const { locale, t } = useLanguage()
  const booking = payments ? item.booking : item
  const payment = payments ? item : bookingPayment
  const refundOrderId = booking?.status === 'CONFIRMED' && payment?.status === 'DONE' ? payment.orderId : null
  const pending = !payments && ['PENDING_APPROVAL', 'PENDING_PAYMENT'].includes(status)
  const canCancelPending = pending && isPendingReservationCancelable(booking, now)
  const canRefund = refundOrderId && Date.parse(booking.startAt) - now >= 24 * 60 * 60 * 1000
  return <div className={booking ? 'account-history-detail' : undefined}>
    {booking && <ReservationSummary item={payments ? { ...booking, amount: item.amount } : booking}
      title={payments ? t('결제한 공간') : t('예약한 공간')} />}
    <section className="account-panel">
      <h3>{payments ? t('결제 정보') : t('예약 정보')}</h3>
      <dl className="account-fields">
        <div><dt>{t('예약번호')}</dt><dd>{payments ? item.reservationId : item.id}</dd></div>
        {payments && <>
          {item.orderId && <div><dt>{t('주문번호')}</dt><dd>{item.orderId}</dd></div>}
          <div><dt>{t('결제 금액')}</dt><dd>{won(item.amount, locale)}</dd></div>
          {(item.easyPayProvider || item.method) && <div><dt>{t('결제수단')}</dt><dd>{item.easyPayProvider || item.method}</dd></div>}
          {item.approvedAt && <div><dt>{t('결제일')}</dt><dd>{dateLabel(item.approvedAt, locale)}</dd></div>}
        </>}
        <div><dt>{payments ? t('결제 상태') : t('예약 상태')}</dt><dd><Status value={status} /></dd></div>
        {!payments && item.canceledAt && <div><dt>{t('취소일')}</dt><dd>{dateLabel(item.canceledAt, locale)}</dd></div>}
      </dl>
      {refundOrderId &&
        <p className="muted">{t('이용 시작 24시간 전까지 전액 환불할 수 있어요.')}</p>}
      {!payments && status === 'PENDING_APPROVAL' &&
        <Notice>{t('관리자가 승인하면 결제할 수 있어요.')}</Notice>}
      {(refundOrderId || pending || (!payments && status === 'CONFIRMED')) && <div className="action-row">
        {!payments && status === 'PENDING_PAYMENT' &&
          <Link className="button" to={'/payments/checkout?' + new URLSearchParams({ reservationId: item.id })}>{t('결제하기')}</Link>}
        {!payments && status === 'CONFIRMED' &&
          <Link className="button secondary" to={'/mypage/payments/' + encodeURIComponent(refundOrderId || item.id)}>{t('결제 상세 보기')}</Link>}
        {(refundOrderId || pending) && <CancelBooking reservationId={booking.id} orderId={refundOrderId}
          payments={payments} eligible={canCancelPending || canRefund} accessToken={accessToken} reload={reload} />}
      </div>}
      <Link className="back-link account-back" to={path}><Icon name="arrow" size={15} /> {t(payments ? '결제 내역 보기' : '예약 내역 보기')}</Link>
    </section>
    {!payments && status === 'COMPLETED' && <ReservationReview booking={booking} accessToken={accessToken} now={now} />}
  </div>
}

export default function AccountHistory({ section, id, items, page, sort, filter = 'all', totalElements, totalPages, now, accessToken, notice, reload, bookingPayment }) {
  const { locale, t } = useLanguage()
  const payments = section === 'payments'
  const base = '/mypage/' + section
  function href(target, order = sort, status = filter, detailId) {
    const params = new URLSearchParams()
    if (target > 0) params.set('page', target + 1)
    if (order === 'OLDEST') params.set('sort', order)
    if (status !== 'all') params.set('status', status)
    return base + (detailId ? '/' + detailId : '') + (params.size ? '?' + params : '')
  }
  const path = href(page)
  const title = t(payments ? (id ? '결제 상세' : '결제 내역') : (id ? '예약 상세' : '예약 내역'))
  const item = id && items[0]
  if (id) return <section className="account-panel account-history">
    <h2>{title}</h2>
    {notice && <Notice error={notice.error}>{notice.message}</Notice>}
    {item ? <HistoryDetail item={item} path={path} payments={payments} status={payments ? item.status : item.displayStatus}
      now={now} accessToken={accessToken} reload={reload} bookingPayment={bookingPayment} />
      : <div className="account-empty">
        <span className="account-icon"><Icon name={payments ? 'card' : 'calendar'} size={24} /></span>
        <strong>{t(payments ? '결제 내역을 찾을 수 없어요' : '예약 내역을 찾을 수 없어요')}</strong>
        <Link className="button secondary" to={path}>{t('목록으로 돌아가기')}</Link>
      </div>}
  </section>

  return <section className="account-panel account-history">
    <div className="account-history-heading">
      <h2>{title}</h2>
      <strong>{t(filter === 'all' ? '전체 {count}건' : '검색 결과 {count}건', { count: totalElements.toLocaleString(locale) })}</strong>
    </div>
    {!payments && <div className="account-filters" role="group" aria-label={t('예약 상태 필터')}>
      {filters.map(({ value, label }) => <button key={value} type="button" aria-pressed={filter === value}
        onClick={() => navigate(href(0, sort, value))}>{t(label)}</button>)}
      <select aria-label={t('예약 시작 시간 정렬')} value={sort} onChange={(event) => navigate(href(0, event.target.value))}>
        <option value="LATEST">{t('최신순')}</option>
        <option value="OLDEST">{t('오래된순')}</option>
      </select>
    </div>}
    {!items.length ? <div className="account-empty">
      <span className="account-icon"><Icon name={payments ? 'card' : 'calendar'} size={24} /></span>
      <strong>{t(page ? '해당 페이지에 내역이 없어요' : filter !== 'all' ? '이 상태의 예약이 없어요'
        : payments ? '아직 결제 내역이 없어요' : '아직 예약 내역이 없어요')}</strong>
      {page || filter !== 'all'
        ? <Link className="button secondary" to={base}>{t(payments ? '전체 결제 보기' : '전체 예약 보기')}</Link>
        : <Link to="/search/list" className="button secondary">{t('공간 둘러보기')} <Icon name="arrow" size={16} /></Link>}
    </div> : <ul className="account-history-list">
      {items.map((record) => {
        const booking = payments ? record.booking : record
        const routeId = payments ? record.orderId : record.id
        const name = booking ? `${booking.branchName} · ${booking.roomName}` : t('예약 #{id}', { id: record.reservationId })
        return <li key={routeId}>
          {booking ? <BranchPhoto src={booking.image} className="account-history-photo" loading="lazy" />
            : <span className="account-icon"><Icon name="card" size={24} /></span>}
          <div className="account-history-space">
            <Status value={payments ? record.status : record.displayStatus} />
            <h3>{name}</h3>
            {payments ? record.approvedAt && <p>{dateLabel(record.approvedAt, locale)}</p>
              : <p>{dateLabel(record.startAt, locale)} · {hoursLabel(record.startAt, record.endAt)}</p>}
          </div>
          <div className="account-history-actions">
            <strong>{won(record.amount ?? record.totalPrice, locale)}</strong>
            <Link className="button small secondary" to={href(page, sort, filter, routeId)}
              aria-label={t(payments ? '{name} 결제 상세 보기' : '{name} 예약 상세 보기', { name })}>{t('상세 보기')} <Icon name="chevron" size={14} /></Link>
          </div>
        </li>
      })}
    </ul>}
    {items.length > 0 && <Pagination page={page} totalPages={totalPages} href={href} />}
  </section>
}
