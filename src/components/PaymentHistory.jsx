import { useLanguage } from '../i18n/language'
import { dayLabel, dayOfMonthLabel, hoursLabel, monthLabel, seoulDay, won } from '../lib/format'
import BranchPhoto from './BranchPhoto'
import CancelBooking from './CancelBooking'
import Pagination from './Pagination'
import PaymentReceipt from './PaymentReceipt'
import { Icon, Link, Status } from './ui'

const tabs = {
  all: { label: '전체', empty: '아직 결제 내역이 없어요' },
  paid: { label: '결제 완료', empty: '결제 완료된 내역이 없어요' },
  refunded: { label: '환불', empty: '환불된 내역이 없어요' },
}
export function PaymentDetail({ payment, backUrl, now, accessToken, reload }) {
  const { locale, t } = useLanguage()
  const { booking } = payment
  const refundable = booking?.status === 'CONFIRMED' && payment.status === 'DONE'
  const refundUntil = booking && Date.parse(booking.startAt) - 24 * 60 * 60 * 1000
  return <section className="account-panel account-history history-detail">
    <Link className="back-link account-back" to={backUrl}><Icon name="arrow" size={15} /> {t('결제 내역')}</Link>
    <h2 className="sr-only">{t('결제 상세')}</h2>
    <div className="payment-detail">
      {booking && <Link className="payment-booking" to={'/mypage/reservations/' + booking.id} aria-label={t('{name} 예약 상세 보기', { name: `${booking.branchName} · ${booking.roomName}` })}>
        <BranchPhoto src={booking.image} />
        <span><strong>{booking.branchName} · {booking.roomName}</strong>
          <small>{dayLabel(booking.startAt, locale)} {hoursLabel(booking.startAt, booking.endAt)}</small></span>
        <Icon name="chevron" size={17} />
      </Link>}
      <PaymentReceipt booking={booking} payment={payment}>
        {refundable && <>
          <p className="receipt-note">{now <= refundUntil
            ? t('{date} {time}까지 전액 환불할 수 있어요.', { date: dayLabel(refundUntil, locale), time: hoursLabel(refundUntil) })
            : t('이용 시작까지 24시간이 남지 않아 환불할 수 없어요.')}</p>
          <div className="receipt-actions"><CancelBooking payments reservationId={booking.id} orderId={payment.orderId}
            eligible={now <= refundUntil} accessToken={accessToken} reload={reload} /></div>
        </>}
      </PaymentReceipt>
    </div>
  </section>
}

function PaymentRow({ payment, to }) {
  const { locale, t } = useLanguage()
  const { booking, status, approvedAt } = payment
  const name = booking ? `${booking.branchName} · ${booking.roomName}` : t('예약 #{id}', { id: payment.reservationId })
  const method = payment.easyPayProvider || payment.method
  return <li><Link className="payment-row" to={to}>
    <span className="payment-day">{approvedAt ? dayOfMonthLabel(approvedAt, locale) : '-'}</span>
    <span className="payment-name"><strong>{name}</strong>
      <small>{[method && t(method), approvedAt && hoursLabel(approvedAt)].filter(Boolean).join(' · ')}</small></span>
    <span className="payment-amount">
      {status === 'CANCELED' ? <s>{won(payment.amount, locale)}</s> : <strong>{won(payment.amount, locale)}</strong>}
      {status !== 'DONE' && <Status value={status} payment />}
    </span>
    <Icon name="chevron" size={16} />
  </Link></li>
}

export default function PaymentHistory({ tab, page, items, counts, months, totalPages, href }) {
  const { locale, t } = useLanguage()
  const groups = new Map()
  for (const item of items) {
    const key = item.approvedAt ? seoulDay(item.approvedAt).slice(0, 7) : ''
    groups.set(key, [...groups.get(key) ?? [], item])
  }
  return <section className="account-panel account-history">
    <h2>{t('결제 내역')}</h2>
    <nav className="reservation-tabs" aria-label={t('결제 구분')}>
      {Object.entries(tabs).map(([key, { label }]) => <Link key={key} to={href(key)} aria-current={tab === key ? 'page' : undefined}>
        {t(label)} <span>{counts[key].toLocaleString(locale)}</span>
      </Link>)}
    </nav>
    {!items.length ? <div className="account-empty">
      <span className="account-icon"><Icon name="card" size={24} /></span>
      <strong>{t(page ? '해당 페이지에 내역이 없어요' : tabs[tab].empty)}</strong>
      {page ? <Link className="button secondary" to={href(tab)}>{t('목록으로 돌아가기')}</Link>
        : <Link to="/search/list" className="button secondary">{t('공간 둘러보기')} <Icon name="arrow" size={16} /></Link>}
    </div> : [...groups].map(([key, payments]) => <section className="payment-month" key={key} aria-label={key ? monthLabel(payments[0].approvedAt, locale) : t('결제 확인 중')}>
      <header>
        <h3>{key ? monthLabel(payments[0].approvedAt, locale) : t('결제 확인 중')}</h3>
        {key ? <p><span>{t('결제한 금액')}</span> <strong>{won(months[key].paid, locale)}</strong>
          {months[key].refunded > 0 && <small>{t('환불 {amount}', { amount: won(months[key].refunded, locale) })}</small>}</p>
          : <p><small>{t('결제 결과를 확인하고 있어요.')}</small></p>}
      </header>
      <ul>{payments.map((payment) => <PaymentRow key={payment.orderId} payment={payment} to={href(tab, page, payment.orderId)} />)}</ul>
    </section>)}
    {items.length > 0 && <Pagination page={page} totalPages={totalPages} href={(target) => href(tab, target)} />}
  </section>
}
