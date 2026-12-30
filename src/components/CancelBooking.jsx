import { useId, useRef, useState } from 'react'
import { cancelAdminPayment, cancelAdminReservation, cancelBranchReservation, cancelPayment, cancelReservation } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { Notice } from './ui'

// branchId를 넘기면 지점 관리자용 취소를 사용한다. note는 취소하기 전에 알아 둘 내용이다.
export default function CancelBooking({ reservationId, orderId, branchId, payments, admin, small, note, eligible, accessToken, reload }) {
  const { t } = useLanguage()
  const id = useId()
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refund = Boolean(orderId)
  const title = t(refund ? (payments ? '결제 취소 및 환불' : '예약 취소 및 환불') : '예약 취소')

  async function submit(event) {
    event.preventDefault()
    if (busy || !eligible) return
    const reason = refund ? new FormData(event.currentTarget).get('reason').trim() : ''
    if (refund && !reason) {
      setError('취소 사유를 입력해 주세요.')
      return
    }

    setBusy(true)
    setError('')
    try {
      if (branchId) await cancelBranchReservation(branchId, reservationId, reason || null, accessToken)
      else if (admin && refund) await cancelAdminPayment({ orderId, cancelReason: reason }, accessToken)
      else if (refund) await cancelPayment({ orderId, cancelReason: reason }, accessToken)
      else if (admin) await cancelAdminReservation(reservationId, accessToken)
      else await cancelReservation(reservationId, accessToken)
      dialog.current?.close()
      reload(refund ? (payments ? '결제가 전액 환불됐어요.' : '예약이 취소되고 결제가 전액 환불됐어요.') : '예약이 취소됐어요.')
    } catch (failure) {
      if (failure.status === 409 || failure.status === 504 || failure instanceof TypeError) {
        dialog.current?.close()
        reload(failure instanceof TypeError ? '취소 결과를 확인할 수 없어 내역을 다시 불러왔어요.' : failure.message, true)
      } else setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <>
    {eligible && <button className={'button danger' + (small ? ' small' : '')} type="button"
      aria-label={admin && !refund ? t('예약 #{id} 취소', { id: reservationId }) : undefined} onClick={() => {
      setError('')
      dialog.current.querySelector('form').reset()
      dialog.current.showModal()
    }}>{title}</button>}
    <dialog className="account-dialog" ref={dialog} aria-labelledby={id + '-title'} aria-describedby={id + '-description'}
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <form onSubmit={submit} aria-busy={busy}>
        <h2 id={id + '-title'}>{title}</h2>
        <p id={id + '-description'}>{t(refund ? (admin && payments ? '이 결제의 전액을 환불할까요?' : '결제 금액이 전액 환불되고 예약이 취소돼요.')
          : admin ? '예약 #{id}을 취소할까요?' : '이 예약을 취소할까요?', { id: reservationId })}</p>
        {note && <Notice>{note}</Notice>}
        {refund && <label>{t('취소 사유')}<textarea name="reason" required maxLength={200} readOnly={busy} rows={3} /></label>}
        {!eligible && !busy && <Notice error>{t('취소 가능 시간이 지났어요.')}</Notice>}
        {error && <Notice error>{error}</Notice>}
        <div className="action-row">
          <button className="button secondary" type="button" disabled={busy} onClick={() => dialog.current.close()}>{t('돌아가기')}</button>
          <button className="button danger" type="submit" disabled={busy || !eligible}>{busy ? t('취소 처리 중…') : t('취소하기')}</button>
        </div>
      </form>
    </dialog>
  </>
}
