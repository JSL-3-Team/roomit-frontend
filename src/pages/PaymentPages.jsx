import { useLanguage } from '../i18n/language'
import { useEffect, useState } from 'react'
import { prepare, resolvePaymentReturn } from '../api/paymentFlow'
import { loadBooking } from '../api/reservationHistory'
import { openTossPayment, tossPaymentMethods } from '../api/toss'
import ReservationSummary from '../components/ReservationSummary'
import Redirect from '../components/Redirect'
import { Empty, Icon, Link, Notice, Status } from '../components/ui'
import { won } from '../lib/format'
import { reservationStatus } from '../lib/booking'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'

function PaymentHeading({ complete = false, title }) {
  const { t } = useLanguage()
  return <div className="payment-heading">
    <h1>{title}</h1>
    <ol className="steps" aria-label={t('예약 단계')}>
      {[t('예약 정보'), t('결제'), t('예약 확정')].map((label, index) => <li key={label} className={index <= (complete ? 2 : 1) ? 'step-active' : ''}><span>{index === 0 || (complete && index === 1) ? '✓' : index + 1}</span>{label}</li>)}
    </ol>
  </div>
}

function Missing() {
  const { t } = useLanguage()
  return <div className="container page"><Empty title={t('예약 정보를 찾을 수 없어요.')}><Link to="/search/list">{t('대여 공간 목록 보기')}</Link></Empty></div>
}

function Checkout({ item, accessToken }) {
  const { locale, t } = useLanguage()
  const [now, setNow] = useState(Date.now)
  const [payment, setPayment] = useState(null)
  const [methodId, setMethodId] = useState('TOSSPAY')
  const [preparing, setPreparing] = useState(() => reservationStatus(item, Date.now()) === 'PENDING_PAYMENT')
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
    if (item.status !== 'PENDING_PAYMENT' || Date.parse(item.expiresAt) <= Date.now()) return
    let active = true
    prepare(item.id, accessToken).then((data) => {
      if (active) setPayment(data)
    }).catch((failure) => {
      if (active) setError(failure.message)
    }).finally(() => {
      if (active) setPreparing(false)
    })
    return () => { active = false }
  }, [item.id, item.status, item.expiresAt, attempt, accessToken])

  async function pay() {
    if (busy || !remaining || !pending || !payment) return
    setBusy(true)
    setError('')
    try {
      await openTossPayment({
        ...payment, orderName: item.branchName + ' ' + item.roomName, reservationId: item.id, methodId,
      })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  const countdown = String(Math.floor(remaining / 60)).padStart(2, '0') + ':' + String(remaining % 60).padStart(2, '0')
  return <div className="container page">
    <Link className="back-link" to={item.branchId ? '/branches/' + item.branchId : '/mypage/reservations/' + item.id}>{t('← 예약 정보로 돌아가기')}</Link>
    <PaymentHeading title={t('결제하기')} />
    <div className="notice countdown">
      <span><Icon name="clock" size={24} /> {pending ? <strong>{remaining ? t('결제 대기 중') : t('결제 가능 시간 만료')}</strong> : <Status value={item.status} />}
        {pending && remaining > 0 && t(' · 결제가 완료되면 예약 결과를 확인할 수 있어요.')}</span>
      {pending && <strong className="timer">{countdown}</strong>}
    </div>
    <div className="payment-layout">
      <section className="panel">
        <h2 id="payment-methods-heading">{t('결제수단')}</h2>
        <fieldset className="payment-methods" aria-labelledby="payment-methods-heading" disabled={busy || !pending || !remaining}>
          {tossPaymentMethods.map(({ id, label }) => <label className="payment-method" key={id}>
            <input type="radio" name="paymentMethod" value={id} checked={id === methodId} onChange={() => {
              setMethodId(id)
              if (payment) setError('')
            }} />
            <span>{t(label)}</span>
          </label>)}
        </fieldset>
      </section>
      <ReservationSummary item={{ ...item, amount: payment?.amount }}>
        {error && <Notice error>{error}</Notice>}
        {pending && remaining > 0 && !payment && !preparing ?
          <div className="action-row">
            <button className="button full" type="button" onClick={() => { setError(''); setPreparing(true); setAttempt((count) => count + 1) }}>{t('결제 준비 다시 시도')}</button>
            <Link to="/mypage/payments" className="button full secondary">{t('결제 내역 보기')}</Link>
          </div>
          : pending && remaining > 0 ? <button className="button full" type="button" onClick={pay} disabled={busy || preparing || !payment}>
            {preparing ? t('결제 준비 중…') : busy ? t('결제 처리 중…') : t('{amount} 결제하기', { amount: won(payment?.amount ?? item.totalPrice, locale) })}
          </button> : pending ? <Link to={item.branchId ? '/branches/' + item.branchId : '/search/list'} className="button full">{t('다시 예약하기')}</Link>
            : <Link to={'/mypage/reservations/' + item.id} className="button full">{t('예약 내역 보기')}</Link>}
      </ReservationSummary>
    </div>
  </div>
}

function PaymentLogin({ returnTo }) {
  return <Redirect to={'/login?' + new URLSearchParams({ returnTo })} message="결제를 계속하려면 로그인해 주세요." />
}

function BookingPage({ id, accessToken, complete }) {
  const { t } = useLanguage()
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadBooking(id, accessToken, signal).then((item) => {
      if (!signal.aborted) setResult({ item })
    }).catch((error) => {
      if (!signal.aborted) setResult({ error })
    })
    return () => controller.abort()
  }, [id, accessToken, attempt])

  if (!result) return <div className="container page"><Notice>{t('예약 정보를 확인하고 있어요.')}</Notice></div>
  if (result.error?.status === 404) return <Missing />
  if (result.error) return <div className="container page">
    <Notice error>{result.error.message}</Notice>
    <div className="action-row"><button className="button secondary" type="button" onClick={() => {
      setResult(null)
      setAttempt((count) => count + 1)
    }}>{t('다시 시도')}</button></div>
  </div>
  if (!complete && result.item.status === 'PENDING_APPROVAL') return <div className="container page">
    <Notice>{t('관리자가 승인하면 결제할 수 있어요.')}</Notice>
    <div className="action-row"><Link to={'/mypage/reservations/' + id} className="button secondary">{t('예약 내역 보기')}</Link></div>
  </div>
  return complete ? <Complete item={result.item} /> : <Checkout item={result.item} accessToken={accessToken} />
}

export function CheckoutPage({ id, auth }) {
  if (!auth.accessToken) return <PaymentLogin returnTo={'/payments/checkout?' + new URLSearchParams({ reservationId: id ?? '' })} />
  if (!/^\d+$/.test(id ?? '')) return <Missing />
  return <BookingPage key={JSON.stringify([auth.accessToken, id])} id={id} accessToken={auth.accessToken} />
}

export function PaymentReturnPage({ params, success, auth }) {
  const { t } = useLanguage()
  const accessToken = auth.accessToken
  const orderId = params.get('orderId') ?? ''
  const paymentKey = params.get('paymentKey') ?? ''
  const amount = Number(params.get('amount'))
  const code = params.get('code') ?? ''
  const message = params.get('message') ?? ''
  const [result, setResult] = useState(null)
  const valid = Boolean(orderId && (success ? paymentKey && Number.isSafeInteger(amount) && amount > 0 : code))
  const reservationId = params.get('reservationId') ?? ''
  // 일부 결제창은 인증 전에 닫으면 주문번호 없이 취소 코드만 반환한다.
  const canceledBeforeAuthentication = !success && !orderId && code === 'PAY_PROCESS_CANCELED'
  const canceledReservationId = canceledBeforeAuthentication && /^\d+$/.test(reservationId) ? reservationId : null
  useEffect(() => {
    if (!valid || !accessToken) return
    let active = true
    const payload = success ? { orderId, paymentKey, amount } : { orderId, code, message: message || '결제가 종료되었어요.' }
    resolvePaymentReturn({ payload, success, accessToken }).then((data) => {
      if (!active) return
      if (data.confirmed) navigate('/payments/' + data.id + '/complete', { replace: true })
      else if (!success && code === 'PAY_PROCESS_CANCELED' && data.canRetry) {
        toast('결제를 취소했어요.')
        navigate('/payments/checkout?reservationId=' + data.id, { replace: true })
      } else setResult(data)
    }).catch((failure) => {
      if (active) setResult({ message: failure.message, error: true })
    })
    return () => { active = false }
  }, [valid, orderId, paymentKey, amount, code, message, success, accessToken])
  if (!accessToken) return <PaymentLogin returnTo={(success ? '/payments/success?' : '/payments/fail?') + params} />
  if (canceledReservationId) return <Redirect to={'/payments/checkout?reservationId=' + canceledReservationId} message="결제를 취소했어요." />
  const processing = ['IN_PROGRESS', 'CANCEL_IN_PROGRESS'].includes(result?.status)
  return <div className="container page">
    <PaymentHeading title={t('결제 결과 확인')} />
    {canceledBeforeAuthentication ? <Notice>{t('결제를 취소했어요.')}</Notice>
      : !valid ? <Notice error>{message || t('결제 결과에 필요한 정보를 찾지 못했어요.')}</Notice>
      : !result ? <Notice>{t('결제 결과를 확인하고 있어요.')}</Notice>
        : processing ? <Notice>{t('결제 결과를 확인 중이에요. 잠시 후 결제 내역에서 상태를 확인해 주세요.')}</Notice>
          : <Notice error={result.error || result.status !== 'DONE'}>
            {result.status && <><Status value={result.status} /> </>}
            {t(result.message || '결제 내역에서 상태를 확인해 주세요.')}
          </Notice>}
    <div className="action-row">
      {result?.canRetry && <Link className="button" to={'/payments/checkout?reservationId=' + result.id}>{t('다시 결제하기')}</Link>}
      <Link className="button secondary" to={orderId ? '/mypage/payments/' + encodeURIComponent(orderId) : '/mypage/payments'}>{t('결제 내역 보기')}</Link>
    </div>
  </div>
}

export function CompletePage({ id, auth }) {
  if (!auth.accessToken) return <PaymentLogin returnTo={'/payments/' + id + '/complete'} />
  if (!/^\d+$/.test(id)) return <Missing />
  return <BookingPage key={JSON.stringify([auth.accessToken, id])} id={id} accessToken={auth.accessToken} complete />
}

function Complete({ item }) {
  const { t } = useLanguage()
  if (item.status !== 'CONFIRMED') return <div className="container page">
    <Notice>{t('현재 예약 상태')} <Status value={item.status} /></Notice>
    <div className="action-row"><Link className="button secondary" to={'/mypage/reservations/' + item.id}>{t('예약 내역 보기')}</Link></div>
  </div>
  return <div className="container page">
    <PaymentHeading complete title={t('예약 확정')} />
    <div className="payment-layout">
      <section className="panel completion">
        <div className="completion-mark"><Icon name="check" size={28} /></div>
        <h2>{t('예약이 완료됐어요!')}</h2>
        <div className="info-grid"><div><small>{t('예약번호')}</small><strong>{String(item.id).slice(0, 12)}</strong></div><div><small>{t('예약 상태')}</small><Status value={item.status} /></div></div>
        <div className="action-row"><Link to="/search/list" className="button secondary">{t('다른 공간 둘러보기')}</Link></div>
      </section>
      <ReservationSummary item={item} />
    </div>
  </div>
}
