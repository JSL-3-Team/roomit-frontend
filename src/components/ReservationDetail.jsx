import { useLanguage } from '../i18n/language'
import { isPendingReservationCancelable } from '../lib/booking'
import { clockLabel, dayLabel, daysUntil, hoursBetween, hoursLabel } from '../lib/format'
import BranchPhoto from './BranchPhoto'
import CancelBooking from './CancelBooking'
import DirectionsLink from './DirectionsLink'
import PaymentReceipt from './PaymentReceipt'
import ReservationReview from './ReservationReview'
import { Icon, Link, Notice, Status } from './ui'

const hourMs = 60 * 60 * 1000

function headline(booking, status, payment, now) {
  if (status === 'PENDING_PAYMENT') return ['{time} 안에 결제해 주세요', '시간 안에 결제하지 않으면 예약이 취소돼요.', { time: clockLabel(Date.parse(booking.expiresAt) - now) }]
  if (status === 'CANCELED') return ['취소된 예약이에요', payment?.status === 'CANCELED' ? '결제한 금액은 전액 환불됐어요.' : '']
  if (status === 'EXPIRED') return ['결제 시간이 지나 만료된 예약이에요', '이 예약으로 결제된 금액은 없어요.']
  if (status !== 'CONFIRMED') return ['이용이 끝난 예약이에요', '이용해 주셔서 감사해요.']
  if (Date.parse(booking.startAt) <= now) return ['지금 이용 중이에요', '{time}까지 이용할 수 있어요.', { time: hoursLabel(booking.endAt) }]
  const days = daysUntil(booking.startAt, now)
  return [days === 0 ? '오늘 이용할 예약이에요' : days === 1 ? '내일 이용할 예약이에요' : '이용일까지 {days}일 남았어요',
    '예약 시간에 맞춰 방문해 주세요.', { days }]
}

export default function ReservationDetail({ booking, status, payment, paymentError, backUrl, now, accessToken, reload }) {
  const { locale, t } = useLanguage()
  const [title, description, values] = headline(booking, status, payment, now)
  const closed = ['CANCELED', 'EXPIRED'].includes(status)
  const pending = status === 'PENDING_PAYMENT'
  const refundOrderId = booking.status === 'CONFIRMED' && payment?.status === 'DONE' ? payment.orderId : null
  const refundUntil = Date.parse(booking.startAt) - 24 * hourMs
  const canCancel = refundOrderId ? now <= refundUntil : isPendingReservationCancelable(booking, now)
  const step = status === 'COMPLETED' ? 3 : status === 'CONFIRMED' ? 2 : 1

  return <section className="account-panel account-history history-detail">
    <Link className="back-link account-back" to={backUrl}><Icon name="arrow" size={15} /> {t('예약 내역')}</Link>
    <header className={'detail-hero' + (closed ? ' closed' : '')}>
      <BranchPhoto src={booking.image} />
      <div>
        <Status value={status} />
        <h2>{t(title, values)}</h2>
        {description && <p>{t(description, values)}</p>}
        {!closed && status !== 'NO_SHOW' && <ol className="steps" aria-label={t('예약 단계')}>
          {['예약', '결제', '이용 완료'].map((label, index) => <li key={label} className={index < step ? 'step-active' : undefined}>
            <span>{index < step ? <Icon name="check" size={13} /> : index + 1}</span>{t(label)}
          </li>)}
        </ol>}
      </div>
    </header>

    <div className="detail-columns">
      <section className="detail-info" aria-labelledby="usage-heading">
        <h3 id="usage-heading">{t('이용 정보')}</h3>
        <p className="detail-place"><strong>{booking.branchName}</strong><span>{booking.roomName}</span></p>
        <dl>
          <div><dt><Icon name="calendar" size={17} />{t('일시')}</dt><dd>{dayLabel(booking.startAt, locale)}<br />{hoursLabel(booking.startAt, booking.endAt)} ({t('{count}시간', { count: hoursBetween(booking.startAt, booking.endAt) })})</dd></div>
          <div><dt><Icon name="users" size={17} />{t('인원')}</dt><dd>{t('{count}명', { count: booking.headcount })}</dd></div>
          {booking.address && <div><dt><Icon name="pin" size={17} />{t('위치')}</dt><dd>{booking.address}</dd></div>}
          {booking.memo && <div><dt><Icon name="list" size={17} />{t('요청 사항')}</dt><dd className="detail-memo">{booking.memo}</dd></div>}
          <div><dt><Icon name="check" size={17} />{t('예약번호')}</dt><dd>{booking.id}</dd></div>
          {booking.canceledAt && <div><dt><Icon name="clock" size={17} />{t('취소일')}</dt><dd>{dayLabel(booking.canceledAt, locale)}</dd></div>}
        </dl>
        <div className="reservation-actions">
          {!closed && status !== 'COMPLETED' && <DirectionsLink booking={booking} />}
          {booking.branchId && <Link className="button small secondary" to={'/branches/' + booking.branchId}>{t(closed || status === 'COMPLETED' ? '다시 예약' : '지점 상세 보기')}</Link>}
        </div>
      </section>

      {closed && !payment && !paymentError ? <section className="receipt">
        <div className="receipt-heading"><h3>{t('결제 정보')}</h3></div>
        <p className="muted">{t('결제하지 않은 예약이에요.')}</p>
      </section> : <PaymentReceipt booking={booking} payment={payment}>
        {paymentError && <Notice error>결제 정보를 불러오지 못했어요. 잠시 후 다시 확인해 주세요.</Notice>}
        {refundOrderId && <p className="receipt-note">{canCancel
          ? t('{date} {time}까지 전액 환불할 수 있어요.', { date: dayLabel(refundUntil, locale), time: hoursLabel(refundUntil) })
          : t('이용 시작까지 24시간이 남지 않아 환불할 수 없어요.')}</p>}
        <div className="receipt-actions">
          {pending && <Link className="button" to={'/payments/checkout?' + new URLSearchParams({ reservationId: booking.id })}>{t('결제하기')}</Link>}
          {(refundOrderId || pending) && <CancelBooking reservationId={booking.id} orderId={refundOrderId} eligible={canCancel} accessToken={accessToken} reload={reload} />}
        </div>
      </PaymentReceipt>}
    </div>
    {status === 'COMPLETED' && <ReservationReview booking={booking} accessToken={accessToken} now={now} />}
  </section>
}
