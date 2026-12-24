import { useEffect, useState } from 'react'
import { loadAdminRefunds, loadAdminReservations, loadManagedReservations } from '../api/reservationHistory'
import { approveManagedReservation } from '../api/roomit'
import AdminMembers from '../components/AdminMembers'
import AdminOnly from '../components/AdminOnly'
import AdminReservationDetail from '../components/AdminReservationDetail'
import BranchPhoto from '../components/BranchPhoto'
import CancelBooking from '../components/CancelBooking'
import Pagination from '../components/Pagination'
import { Empty, Icon, Link, Notice, Status } from '../components/ui'
import { useLanguage } from '../i18n/language'
import { isPendingReservationCancelable, reservationStatus } from '../lib/booking'
import { dateLabel, hoursLabel, won } from '../lib/format'
import { navigate } from '../lib/navigation'
import './MyPage.css'

const path = '/manager'
const tabs = [
  // 서버에 승인 기능이 생기면 다시 연다.
  // { value: 'approval', label: '승인 요청', empty: '승인 대기 중인 예약이 없어요.' },
  { value: 'all', label: '전체 예약', empty: '예약 내역을 찾을 수 없어요' },
  { value: 'refund', label: '환불', empty: '환불할 수 있는 예약이 없어요.' },
  { value: 'members', label: '회원 관리' },
]

function validMemberId(value) {
  return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n
}

function reservationsUrl(tab, page = 0, sort, memberId) {
  const params = new URLSearchParams()
  if (tab !== tabs[0].value) params.set('tab', tab)
  if (page > 0) params.set('page', page + 1)
  if (sort === 'OLDEST') params.set('sort', sort)
  if (memberId) params.set('memberId', memberId)
  return params.size ? `${path}?${params}` : path
}

function ManagedReservations({ accessToken, page, sort, memberId, tab, isAdmin }) {
  const { locale, t } = useLanguage()
  const [now, setNow] = useState(Date.now)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState(null)
  const [approvingId, setApprovingId] = useState(null)
  const legacyAdminList = isAdmin && tab.value === 'all'
  const adminRefundList = isAdmin && tab.value === 'refund'
  const [filterError, setFilterError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const load = legacyAdminList ? loadAdminReservations : adminRefundList ? loadAdminRefunds : loadManagedReservations
    load(accessToken, { page, size: 10, sort, memberId, tab: tab.value }, signal)
      .then((data) => { if (!signal.aborted) setResult(data) })
      .catch(() => { if (!signal.aborted) setResult({ error: true }) })
    return () => controller.abort()
  }, [accessToken, page, sort, memberId, tab, legacyAdminList, adminRefundList, attempt])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [])

  function reload(message, error = false) {
    if (message) setNotice({ message, error })
    setResult(null)
    setAttempt((value) => value + 1)
  }

  async function approve(item) {
    if (approvingId != null || item.status !== 'PENDING_APPROVAL' || Date.parse(item.startAt) <= Date.now()) return
    setApprovingId(item.id)
    try {
      await approveManagedReservation(item.id, accessToken)
      reload('예약을 승인했어요.')
    } catch (error) {
      reload(error instanceof TypeError ? '승인 결과를 확인할 수 없어 예약 목록을 다시 불러왔어요.' : error.message, true)
    } finally {
      setApprovingId(null)
    }
  }

  function filterByMember(event) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('memberId').trim()
    if (value && !validMemberId(value)) {
      setFilterError(true)
      return
    }
    setFilterError(false)
    navigate(reservationsUrl(tab.value, 0, sort, value))
  }

  return <section className="account-panel account-history" aria-labelledby="managed-reservations-heading">
    <div className="account-history-heading">
      <h2 id="managed-reservations-heading">{t(tab.label)}</h2>
      {result && !result.error && <strong>{t('전체 {count}건', { count: result.totalElements.toLocaleString(locale) })}</strong>}
    </div>
    <form className="admin-reservation-filters" onSubmit={filterByMember}>
      <label>{t('회원 번호')}<input name="memberId" inputMode="numeric" maxLength={19} defaultValue={memberId}
        aria-invalid={filterError} onChange={() => setFilterError(false)} /></label>
      <button className="button small secondary" type="submit">{t('검색')}</button>
      {memberId && <Link className="button small secondary" to={reservationsUrl(tab.value, 0, sort)}>{t('전체 예약 보기')}</Link>}
      <label>{t('예약 시작 시간 정렬')}<select value={sort} onChange={(event) => navigate(reservationsUrl(tab.value, 0, event.target.value, memberId))}>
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
          <AdminReservationDetail item={item} status={status} accessToken={accessToken} reload={reload} adminRefund={legacyAdminList} />
          {tab.value === 'approval' && status === 'PENDING_APPROVAL' && <button className="button small" type="button"
            disabled={approvingId != null} onClick={() => approve(item)}>
            {approvingId === item.id ? t('승인 중…') : t('승인하기')}
          </button>}
          {tab.value === 'refund' && item.payment?.status === 'DONE' && item.payment.orderId && <CancelBooking admin={adminRefundList} managerRefund={!adminRefundList} payments eligible
            reservationId={item.id} orderId={item.payment.orderId} accessToken={accessToken} reload={reload} />}
          {legacyAdminList && item.status === 'PENDING_PAYMENT' && <CancelBooking admin reservationId={item.id}
            eligible={isPendingReservationCancelable(item, now)} accessToken={accessToken} reload={reload} />}
        </div>
      </li>
    })}</ul> : <Empty title={t(page ? '해당 페이지에 내역이 없어요' : tab.empty)}>
      {page > 0 && <Link to={reservationsUrl(tab.value, 0, sort, memberId)} className="button small secondary">{t('목록으로 돌아가기')}</Link>}
    </Empty>}
    {result && !result.error && <Pagination page={page} totalPages={result.totalPages}
      href={(target) => reservationsUrl(tab.value, target, sort, memberId)} />}
  </section>
}

export default function AdminReservationsPage({ auth, params }) {
  const { t } = useLanguage()
  const number = Number(params.get('page'))
  const page = Number.isInteger(number) && number > 0 && number <= 2_147_483_647 ? number - 1 : 0
  const sort = params.get('sort') === 'OLDEST' ? 'OLDEST' : 'LATEST'
  const memberParam = params.get('memberId') ?? ''
  const memberId = validMemberId(memberParam) ? memberParam : ''
  const tab = tabs.find(({ value }) => value === params.get('tab')) ?? tabs[0]
  const membersTab = tab.value === 'members'
  const url = membersTab ? `${path}?${params}` : reservationsUrl(tab.value, page, sort, memberId)
  const visibleTabs = auth.isAdmin ? tabs : tabs.filter(({ value }) => value !== 'members')

  return <div className="container page account-page">
    <header className="account-heading">
      <h1>{t('관리자')}</h1>
    </header>
    <AdminOnly auth={auth} allowed={membersTab ? auth.isAdmin : auth.canManageReservations} returnTo={url}
      loginMessage="관리자 메뉴를 이용하려면 로그인해 주세요." deniedMessage="관리자 메뉴에 접근할 권한이 없어요.">
      <div className="admin-reservations-layout">
        <nav className="account-panel account-nav admin-reservations-nav" aria-label={t('관리자 메뉴')}>
          <ul>
            {visibleTabs.map(({ value, label }) => <li key={value}>
              <Link to={reservationsUrl(value)} aria-current={tab.value === value ? 'page' : undefined}>
                {t(label)} <Icon name="chevron" size={15} />
              </Link>
            </li>)}
          </ul>
        </nav>
        {membersTab
          ? <AdminMembers key={JSON.stringify([auth.accessToken, url])} auth={auth} params={params} />
          : <ManagedReservations key={JSON.stringify([auth.accessToken, url])} accessToken={auth.accessToken}
            page={page} sort={sort} memberId={memberId} tab={tab} isAdmin={auth.isAdmin} />}
      </div>
    </AdminOnly>
  </div>
}
