import { useEffect, useState } from 'react'
import { loadAdminReservations } from '../api/reservationHistory'
import AdminOnly from '../components/AdminOnly'
import AdminReservationDetail from '../components/AdminReservationDetail'
import BranchPhoto from '../components/BranchPhoto'
import CancelBooking from '../components/CancelBooking'
import Pagination from '../components/Pagination'
import { Empty, Link, Notice, Status } from '../components/ui'
import { useLanguage } from '../i18n/language'
import { isPendingReservationCancelable, reservationStatus } from '../lib/booking'
import { dateLabel, hoursLabel, won } from '../lib/format'
import { navigate } from '../lib/navigation'
import './MyPage.css'

const path = '/admin/reservations'

function validMemberId(value) {
  return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n
}

function reservationsUrl(page, sort, memberId) {
  const params = new URLSearchParams()
  if (page > 0) params.set('page', page + 1)
  if (sort === 'OLDEST') params.set('sort', sort)
  if (memberId) params.set('memberId', memberId)
  return params.size ? `${path}?${params}` : path
}

function ManagedReservations({ accessToken, page, sort, memberId }) {
  const { locale, t } = useLanguage()
  const [now, setNow] = useState(Date.now)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState(null)
  const [filterError, setFilterError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadAdminReservations(accessToken, { page, size: 10, sort, memberId }, signal)
      .then((data) => { if (!signal.aborted) setResult(data) })
      .catch(() => { if (!signal.aborted) setResult({ error: true }) })
    return () => controller.abort()
  }, [accessToken, page, sort, memberId, attempt])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [])

  function reload(message, error = false) {
    if (message) setNotice({ message, error })
    setResult(null)
    setAttempt((value) => value + 1)
  }

  function filterByMember(event) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('memberId').trim()
    if (value && !validMemberId(value)) {
      setFilterError(true)
      return
    }
    setFilterError(false)
    navigate(reservationsUrl(0, sort, value))
  }

  return <section className="account-panel account-history" aria-labelledby="managed-reservations-heading">
    <div className="account-history-heading">
      <h2 id="managed-reservations-heading">{t('예약 목록')}</h2>
      {result && !result.error && <strong>{t('전체 {count}건', { count: result.totalElements.toLocaleString(locale) })}</strong>}
    </div>
    <form className="admin-reservation-filters" onSubmit={filterByMember}>
      <label>{t('회원 번호')}<input name="memberId" inputMode="numeric" maxLength={19} defaultValue={memberId}
        aria-invalid={filterError} onChange={() => setFilterError(false)} /></label>
      <button className="button small secondary" type="submit">{t('검색')}</button>
      {memberId && <Link className="button small secondary" to={reservationsUrl(0, sort)}>{t('전체 예약 보기')}</Link>}
      <label>{t('예약 시작 시간 정렬')}<select value={sort} onChange={(event) => navigate(reservationsUrl(0, event.target.value, memberId))}>
        <option value="LATEST">{t('최신순')}</option>
        <option value="OLDEST">{t('오래된순')}</option>
      </select></label>
    </form>
    {filterError && <Notice error>{t('올바른 회원 번호를 입력해 주세요.')}</Notice>}
    {notice && <Notice error={notice.error}>{notice.message}</Notice>}
    {!result ? <Notice>{t('예약 내역을 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('예약 내역을 불러올 수 없어요.')}</Notice>
      <div className="action-row"><button className="button secondary" type="button" onClick={() => reload()}>{t('다시 시도')}</button></div>
    </> : result.items.length ? <ul className="account-history-list">{result.items.map((item) => {
      const status = reservationStatus(item, now)
      return <li key={item.id}>
        <BranchPhoto src={item.image} className="account-history-photo" loading="lazy" />
        <div className="account-history-space">
          <Status value={status} />
          <h3>{t('예약 #{id}', { id: item.id })} · {item.branchName} · {item.roomName}</h3>
          <p>{t('회원 #{id}', { id: item.memberId })} · {dateLabel(item.startAt, locale)} · {hoursLabel(item.startAt, item.endAt)}</p>
        </div>
        <div className="account-history-actions">
          <strong>{won(item.totalPrice, locale)}</strong>
          <AdminReservationDetail item={item} status={status} accessToken={accessToken} reload={reload} />
          {item.status === 'PENDING_PAYMENT' && <CancelBooking admin reservationId={item.id}
            eligible={isPendingReservationCancelable(item, now)} accessToken={accessToken} reload={reload} />}
        </div>
      </li>
    })}</ul> : <Empty title={t(page ? '해당 페이지에 내역이 없어요' : '예약 내역을 찾을 수 없어요')}>
      {page > 0 && <Link to={reservationsUrl(0, sort, memberId)} className="button small secondary">{t('목록으로 돌아가기')}</Link>}
    </Empty>}
    {result && !result.error && <Pagination page={page} totalPages={result.totalPages}
      href={(target) => reservationsUrl(target, sort, memberId)} />}
  </section>
}

export default function AdminReservationsPage({ auth, params }) {
  const { t } = useLanguage()
  const number = Number(params.get('page'))
  const page = Number.isInteger(number) && number > 0 && number <= 2_147_483_647 ? number - 1 : 0
  const sort = params.get('sort') === 'OLDEST' ? 'OLDEST' : 'LATEST'
  const memberParam = params.get('memberId') ?? ''
  const memberId = validMemberId(memberParam) ? memberParam : ''
  const url = reservationsUrl(page, sort, memberId)

  return <div className="container page account-page">
    <header className="account-heading">
      <h1>{t('예약 관리')}</h1>
      <p>{t('결제 대기 시간이 남아 있고 이용 시작 전인 예약을 취소할 수 있어요.')}</p>
    </header>
    <AdminOnly auth={auth} returnTo={url} loginMessage="예약을 관리하려면 관리자 계정으로 로그인해 주세요."
      deniedMessage="예약 관리는 관리자만 할 수 있어요.">
      <ManagedReservations key={JSON.stringify([auth.accessToken, url])} accessToken={auth.accessToken}
        page={page} sort={sort} memberId={memberId} />
    </AdminOnly>
  </div>
}
