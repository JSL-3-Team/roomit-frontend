import { useLanguage } from '../i18n/language'
import { dayLabel, hoursBetween, hoursLabel, won } from '../lib/format'
import { toast } from '../lib/toast'
import { Status } from './ui'

export default function PaymentReceipt({ booking, payment, children }) {
  const { locale, t } = useLanguage()
  const amount = payment?.amount ?? booking.totalPrice
  const hours = booking && hoursBetween(booking.startAt, booking.endAt)
  const refunded = payment?.status === 'CANCELED'
  const method = payment?.easyPayProvider || payment?.method

  async function copyOrderId() {
    try {
      await navigator.clipboard.writeText(payment.orderId)
      toast('주문번호를 복사했어요.')
    } catch {
      toast('주문번호를 복사하지 못했어요.', { error: true })
    }
  }

  return <section className="receipt" aria-labelledby="receipt-heading">
    <div className="receipt-heading">
      <h3 id="receipt-heading">{t('결제 정보')}</h3>
      {payment && <Status value={payment.status} payment />}
    </div>
    <dl className="receipt-lines">
      {booking && booking.pricePerHour * hours === amount &&
        <div><dt>{won(booking.pricePerHour, locale)} × {t('{count}시간', { count: hours })}</dt><dd>{won(amount, locale)}</dd></div>}
      {refunded && <div><dt>{t('환불 금액')}</dt><dd>-{won(amount, locale)}</dd></div>}
      <div className="receipt-total">
        <dt>{t(refunded ? '실제 결제한 금액' : payment?.approvedAt ? '결제한 금액' : booking?.status.startsWith('PENDING_') ? '결제할 금액' : '예약 금액')}</dt>
        <dd>{won(refunded ? 0 : amount, locale)}</dd>
      </div>
      {method && <div><dt>{t('결제수단')}</dt><dd>{t(method)}</dd></div>}
      {payment?.approvedAt && <div><dt>{t('결제일')}</dt><dd>{dayLabel(payment.approvedAt, locale)} {hoursLabel(payment.approvedAt)}</dd></div>}
      {payment?.orderId && <div><dt>{t('주문번호')}</dt><dd className="receipt-order"><span>{payment.orderId}</span>
        <button type="button" onClick={copyOrderId} aria-label={t('주문번호 복사')}>{t('복사')}</button></dd></div>}
    </dl>
    {children}
  </section>
}
