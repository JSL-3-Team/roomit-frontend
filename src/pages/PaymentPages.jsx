import { useEffect, useState } from 'react'
import { prepare, resolvePaymentReturn } from '../api/paymentFlow'
import { openTossPay } from '../api/toss'
import ReservationSummary from '../components/ReservationSummary'
import { Empty, Icon, Link, Notice, Status } from '../components/ui'
import { won } from '../lib/format'
import { navigate } from '../lib/navigation'
import { useReservations } from '../lib/sessionData'

function PaymentHeading({ complete = false, title }) {
  return <div className="payment-heading">
    <h1>{title}</h1>
    <ol className="steps" aria-label="예약 단계">
      {['예약 정보', '결제', '예약 확정'].map((label, index) => <li key={label} className={index <= (complete ? 2 : 1) ? 'step-active' : ''}><span>{index === 0 || (complete && index === 1) ? '✓' : index + 1}</span>{label}</li>)}
    </ol>
  </div>
}

function Missing() {
  return <div className="container page"><Empty title="예약 정보를 찾을 수 없어요."><Link to="/search/list">대여 공간 목록 보기</Link></Empty></div>
}

function Checkout({ item, accessToken }) {
  const [now, setNow] = useState(Date.now)
  const [preparing, setPreparing] = useState(!item.orderId && item.status === 'PENDING_PAYMENT')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const remaining = Math.max(0, Math.ceil((Date.parse(item.expiresAt) - now) / 1000)) || 0
  const pending = item.status === 'PENDING_PAYMENT'
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => {
    if (item.status !== 'PENDING_PAYMENT') return
    let active = true
    prepare(item.id, accessToken).catch((failure) => {
      if (active) setError(failure.message)
    }).finally(() => {
      if (active) setPreparing(false)
    })
    return () => { active = false }
  }, [item.id, item.status, attempt, accessToken])

  async function pay() {
    if (busy || !remaining || !pending) return
    setBusy(true)
    setError('')
    try {
      await openTossPay({ orderId: item.orderId, amount: item.amount, orderName: item.branchName + ' ' + item.roomName })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  const countdown = String(Math.floor(remaining / 60)).padStart(2, '0') + ':' + String(remaining % 60).padStart(2, '0')
  return <div className="container page">
    <Link className="back-link" to={'/branches/' + item.branchId}>← 예약 정보로 돌아가기</Link>
    <PaymentHeading title="결제하기" />
    <div className="notice countdown">
      <span><Icon name="clock" size={24} /> <strong>{pending ? remaining ? '결제 대기 중' : '결제 가능 시간 만료' : '결제가 처리되었어요.'}</strong>
        {pending && remaining > 0 && ' · 결제가 완료되면 예약 결과를 확인할 수 있어요.'}</span>
      {pending && <strong className="timer">{countdown}</strong>}
    </div>
    <div className="payment-layout">
      <section className="panel">
        <h2>결제수단</h2>
        <div className="toss-method"><span className="toss-symbol" aria-hidden="true">t</span><strong>토스페이</strong><span className="radio-indicator" aria-hidden="true" /></div>
        <p className="muted">결제하기를 누르면 토스페이 결제창이 열려요.</p>
        {item.lastFailure && !error && <Notice error>{item.lastFailure.message || '이전 결제가 종료되었어요. 다시 결제할 수 있어요.'}</Notice>}
      </section>
      <ReservationSummary item={item}>
        {error && <Notice error>{error}</Notice>}
        {pending && remaining > 0 && !item.orderId && !preparing ?
          <button className="button full" type="button" onClick={() => { setError(''); setPreparing(true); setAttempt((count) => count + 1) }}>결제 준비 다시 시도</button>
          : pending && remaining > 0 ? <button className="button full" type="button" onClick={pay} disabled={busy || preparing || !item.orderId}>
            {preparing ? '결제 준비 중…' : busy ? '결제 처리 중…' : won(item.amount ?? item.totalPrice) + ' 결제하기'}
          </button> : pending ? <Link to={'/branches/' + item.branchId} className="button full">다시 예약하기</Link>
            : <Link to={'/payments/' + item.id + '/complete'} className="button full">결제 결과 보기</Link>}
      </ReservationSummary>
    </div>
  </div>
}

function PaymentLogin({ returnTo }) {
  return <div className="container page"><Notice>결제를 계속하려면 로그인해 주세요.</Notice>
    <Link to={'/login?' + new URLSearchParams({ returnTo })} className="button">로그인</Link>
  </div>
}

export function CheckoutPage({ id, auth }) {
  const item = useReservations(auth.memberId)[id]
  if (!auth.accessToken) return <PaymentLogin returnTo={'/payments/checkout?' + new URLSearchParams({ reservationId: id ?? '' })} />
  if (auth.checkingRole && auth.memberId == null) return <div className="container page"><Notice>회원 정보를 확인하고 있어요.</Notice></div>
  return item ? <Checkout key={item.id} item={item} accessToken={auth.accessToken} /> : <Missing />
}

export function PaymentReturnPage({ params, success, auth }) {
  const records = useReservations(auth.memberId)
  const accessToken = auth.accessToken
  const orderId = params.get('orderId') ?? ''
  const paymentKey = params.get('paymentKey') ?? ''
  const amount = Number(params.get('amount'))
  const code = params.get('code') ?? ''
  const message = params.get('message') ?? ''
  const reservation = Object.values(records).find((item) => item.orderId === orderId && orderId)
  const id = reservation?.id
  const previous = Object.values(records).find((item) => item.lastFailure?.orderId === orderId && orderId)
  const [error, setError] = useState('')
  const closedReservationId = !success && code === 'PAY_PROCESS_CANCELED' ? previous?.id : null
  useEffect(() => {
    if (closedReservationId) navigate('/payments/checkout?reservationId=' + closedReservationId, { replace: true })
  }, [closedReservationId])
  const valid = Boolean(id && (success ? paymentKey && Number.isSafeInteger(amount) && amount > 0 && amount === reservation.amount : code))
  useEffect(() => {
    if (!valid || !accessToken) return
    let active = true
    const payload = success ? { orderId, paymentKey, amount } : { orderId, code, message: message || '결제가 종료되었어요.' }
    resolvePaymentReturn({ reservation: { id }, payload, success, accessToken }).then(() => {
      if (!active) return
      if (success) navigate('/payments/' + id + '/complete', { replace: true })
      if (!success && code === 'PAY_PROCESS_CANCELED') navigate('/payments/checkout?reservationId=' + id, { replace: true })
    }).catch((failure) => {
      if (active) setError(failure.message)
    })
    return () => { active = false }
  }, [valid, id, orderId, paymentKey, amount, code, message, success, accessToken])
  if (!accessToken) return <PaymentLogin returnTo={(success ? '/payments/success?' : '/payments/fail?') + params} />
  if (auth.checkingRole && auth.memberId == null) return <div className="container page"><Notice>회원 정보를 확인하고 있어요.</Notice></div>
  const retryId = !success ? previous?.id : null
  return <div className="container page">
    <PaymentHeading title={success ? '결제 결과 확인' : '결제 실패'} />
    {error ? <Notice error>{error} 결제 상태를 확인해 주세요.</Notice>
      : retryId ? <Notice error>{previous.lastFailure.message}</Notice>
        : !valid ? <Notice error>현재 탭에 준비된 결제와 일치하는 정보를 찾지 못했어요.</Notice>
          : <Notice>결제 결과를 확인하고 있어요.</Notice>}
    <div className="action-row">
      {retryId && <Link className="button" to={'/payments/checkout?reservationId=' + retryId}>다시 결제하기</Link>}
      <Link className="button secondary" to="/search/list">공간 둘러보기</Link>
    </div>
  </div>
}

export function CompletePage({ id, memberId }) {
  const item = useReservations(memberId)[id]
  if (!item) return <Missing />
  if (item.status !== 'CONFIRMED') return <div className="container page"><Notice>예약 확정 상태를 확인할 수 없어요.</Notice></div>
  return <div className="container page">
    <PaymentHeading complete title="예약 확정" />
    <div className="payment-layout">
      <section className="panel completion">
        <div className="completion-mark"><Icon name="check" size={28} /></div>
        <h2>예약이 완료됐어요!</h2>
        <div className="info-grid"><div><small>예약번호</small><strong>{String(item.id).slice(0, 12)}</strong></div><div><small>예약 상태</small><Status value={item.status} /></div></div>
        <div className="action-row"><Link to="/search/list" className="button secondary">다른 공간 둘러보기</Link></div>
      </section>
      <ReservationSummary item={item} />
    </div>
  </div>
}
