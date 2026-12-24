import { useId, useRef } from 'react'
import { useLanguage } from '../i18n/language'
import { dateLabel, hoursLabel, won } from '../lib/format'
import CancelBooking from './CancelBooking'
import { Notice, Status } from './ui'

export default function AdminReservationDetail({ item, status, accessToken, reload, adminRefund }) {
  const { locale, t } = useLanguage()
  const id = useId()
  const dialog = useRef(null)
  const { payment } = item

  function onRefund(message, error) {
    dialog.current?.close()
    reload(message, error)
  }

  return <>
    <button className="button small secondary" type="button" aria-label={t('예약 #{id} 상세 보기', { id: item.id })}
      onClick={() => dialog.current.showModal()}>{t('상세 보기')}</button>
    <dialog className="account-dialog" ref={dialog} aria-labelledby={id}>
      <h2 id={id}>{t('예약 #{id}', { id: item.id })}</h2>
      <dl className="account-fields">
        <div><dt>{t('예약한 공간')}</dt><dd>{item.branchName} · {item.roomName}</dd></div>
        <div><dt>{t('회원 번호')}</dt><dd>{item.memberId}</dd></div>
        <div><dt>{t('이용 시간')}</dt><dd>{dateLabel(item.startAt, locale)} · {hoursLabel(item.startAt, item.endAt)}</dd></div>
        <div><dt>{t('예약 상태')}</dt><dd><Status value={status} /></dd></div>
        {payment && <>
          <div><dt>{t('주문번호')}</dt><dd>{payment.orderId}</dd></div>
          <div><dt>{t('결제 상태')}</dt><dd><Status value={payment.status} /></dd></div>
          <div><dt>{t('결제 금액')}</dt><dd>{won(payment.amount, locale)}</dd></div>
        </>}
      </dl>
      {payment === undefined && <Notice>{t('이 예약의 결제 정보를 조회할 수 없어요.')}</Notice>}
      {payment === null && <Notice>{t('연결된 결제 내역이 없어요.')}</Notice>}
      <div className="action-row">
        <button type="button" className="button secondary" onClick={() => dialog.current.close()}>{t('닫기')}</button>
        {adminRefund && payment?.status === 'DONE' && payment.orderId && <CancelBooking admin payments eligible reservationId={item.id}
          orderId={payment.orderId} accessToken={accessToken} reload={onRefund} />}
      </div>
    </dialog>
  </>
}
