import { useEffect, useState } from 'react'
import { loadBranchReservations, withContacts } from '../api/branchReservations'
import { useLanguage } from '../i18n/language'
import { isPendingReservationCancelable, reservationStatus, reservationTab, reservationTabs } from '../lib/booking'
import { dayLabel, hoursLabel, won } from '../lib/format'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'
import CancelBooking from './CancelBooking'
import Pagination from './Pagination'
import { Icon, Link, Notice, Status } from './ui'

const pageSize = 10
const tabs = {
  upcoming: { label: '예정된 예약', empty: '예정된 예약이 없어요' },
  past: { label: '지난 예약', empty: '지난 예약이 없어요' },
  canceled: { label: '취소·만료', empty: '취소되거나 만료된 예약이 없어요' },
}

function ReservationItem({ item, branch, spaceName, loading, now, auth, reload }) {
  const { locale, t } = useLanguage()
  const { payment, memberName, memberEmail, memberPhoneNumber } = item
  const status = reservationStatus(item, now)
  const when = `${dayLabel(item.startAt, locale)} ${hoursLabel(item.startAt, item.endAt)}`
  const upcoming = Date.parse(item.startAt) > now
  // 지점 관리자는 서버가 결제를 함께 내려줄 때만 연락하거나 취소할 수 있다.
  const manageable = auth.isAdmin || payment !== undefined
  const pending = manageable && isPendingReservationCancelable(item, now)
  const refundable = upcoming && status === 'CONFIRMED' && payment?.status === 'DONE'
  const mailto = memberEmail && 'mailto:' + encodeURIComponent(memberEmail) + '?subject='
    + encodeURIComponent(t('[룸잇] {branch} 예약 안내 ({when})', { branch: branch.name, when }))

  return <li className="branch-reservation">
    <div className="branch-reservation-head">
      <div><h3>{when}</h3>
        <p>{spaceName} · {t('{count}명', { count: item.headcount })} · {won(item.totalPrice, locale)}</p></div>
      <Status value={status} />
    </div>
    <div className={'branch-reservation-memo' + (item.memo ? '' : ' empty')}>
      <strong>{t('요청 사항')}</strong>
      <p>{item.memo || t('남긴 요청 사항이 없어요.')}</p>
    </div>
    <div className="branch-reservation-foot">
      <div className="branch-reservation-member">
        <strong>{memberName || t('회원 #{id}', { id: item.memberId })}</strong>
        {loading ? <span>{t('연락처를 불러오는 중이에요.')}</span>
          : manageable && <span>{[memberPhoneNumber, memberEmail].filter(Boolean).join(' · ') || t('확인할 수 있는 연락처가 없어요.')}</span>}
      </div>
      <div className="branch-reservation-actions">
        {memberPhoneNumber && <a className="button small secondary" href={'tel:' + memberPhoneNumber}><Icon name="phone" size={15} />{t('전화하기')}</a>}
        {mailto && <a className="button small secondary" href={mailto}><Icon name="mail" size={15} />{t('이메일 보내기')}</a>}
        {!loading && (pending || refundable) && <CancelBooking admin small eligible reservationId={item.id} orderId={pending ? undefined : payment.orderId}
          branchId={auth.isAdmin ? undefined : branch.id} accessToken={auth.accessToken} reload={reload}
          note="취소해도 회원에게 알림이 가지 않아요. 먼저 연락해서 사정을 알려 주세요." />}
      </div>
    </div>
    {auth.isAdmin && !loading && upcoming && status === 'CONFIRMED' && payment === undefined && <Notice error>{t('이 예약의 결제 정보를 조회할 수 없어요.')}</Notice>}
  </li>
}

// 지점의 예약과 요청 사항을 확인하고, 회원에게 연락하거나 예약을 취소한다.
export default function BranchReservations({ branch, spaces, auth, params }) {
  const { locale, t } = useLanguage()
  const { isAdmin, accessToken } = auth
  const [now, setNow] = useState(Date.now)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const [contacts, setContacts] = useState(null)
  const tab = reservationTabs.includes(params.get('tab')) ? params.get('tab') : reservationTabs[0]
  const memoOnly = params.get('memo') === '1'
  const number = Number(params.get('page'))
  const page = Number.isInteger(number) && number > 0 ? number - 1 : 0

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadBranchReservations(branch.id, accessToken, signal)
      .then((items) => { if (!signal.aborted) setResult({ items }) })
      .catch((error) => { if (!signal.aborted) setResult({ error }) })
    return () => controller.abort()
  }, [branch.id, accessToken, attempt])

  const groups = Object.fromEntries(reservationTabs.map((key) => [key, []]))
  for (const item of result?.items ?? []) if (!memoOnly || item.memo) groups[reservationTab(item, now)].push(item)
  groups.upcoming.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
  const limited = !isAdmin && Boolean(result?.items?.length) && result.items.every((item) => item.payment === undefined)
  const visible = groups[tab].slice(page * pageSize, (page + 1) * pageSize)
  const visibleKey = JSON.stringify([attempt, visible.map((item) => item.id)])
  const detailed = contacts?.key === visibleKey ? contacts.items : null

  useEffect(() => {
    if (!result?.items) return
    const controller = new AbortController()
    const { signal } = controller
    const ids = JSON.parse(visibleKey)[1]
    const items = ids.map((id) => result.items.find((item) => item.id === id))
    withContacts(items, { isAdmin, accessToken }, signal).then((items) => {
      if (!signal.aborted) setContacts({ key: visibleKey, items })
    })
    return () => controller.abort()
  }, [result, visibleKey, isAdmin, accessToken])

  function reload(message, error = false) {
    if (message) toast(message, { error })
    setResult(null)
    setAttempt((value) => value + 1)
  }

  function href(tab, page = 0, memo = memoOnly) {
    const next = new URLSearchParams({ menu: 'reservations' })
    if (tab !== reservationTabs[0]) next.set('tab', tab)
    if (memo) next.set('memo', '1')
    if (page > 0) next.set('page', page + 1)
    return '/branches/' + branch.id + '/edit?' + next
  }

  return <section className="console-panel branch-reservations">
    <div className="console-panel-head"><div><h2>{t('예약·요청 사항')}</h2><p>{t(limited ? '우리 지점에 들어온 예약과 손님이 남긴 요청 사항이에요.' : '손님이 남긴 요청 사항을 확인하고, 필요하면 연락하거나 예약을 취소할 수 있어요.')}</p></div></div>
    {!result ? <Notice>{t('예약 내역을 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('예약 내역을 불러올 수 없어요.')}</Notice>
      <div className="action-row"><button type="button" className="button secondary" onClick={() => reload()}>{t('다시 시도')}</button></div>
    </> : <>
      {limited && <Notice>{t('손님에게 연락하거나 예약을 취소해야 하면 예약 날짜와 회원 번호를 전체 관리자에게 알려 주세요.')}</Notice>}
      <nav className="reservation-tabs" aria-label={t('예약 구분')}>
        {reservationTabs.map((key) => <Link key={key} to={href(key)} aria-current={tab === key ? 'page' : undefined}>
          {t(tabs[key].label)} <span>{groups[key].length.toLocaleString(locale)}</span>
        </Link>)}
      </nav>
      <label className="checkbox"><input type="checkbox" checked={memoOnly}
        onChange={(event) => navigate(href(tab, 0, event.target.checked), { replace: true, scroll: false })} />{t('요청 사항이 있는 예약만 보기')}</label>
      {visible.length ? <ul className="branch-reservation-list">{visible.map((item, index) => <ReservationItem key={item.id}
        item={detailed?.[index] ?? item} loading={!detailed} branch={branch} now={now} auth={auth} reload={reload}
        spaceName={spaces.find((space) => space.id === item.spaceId)?.name ?? t('공간 #{id}', { id: item.spaceId })} />)}</ul>
        : <div className="console-empty"><strong>{t(page ? '해당 페이지에 내역이 없어요' : memoOnly ? '요청 사항이 있는 예약이 없어요.' : tabs[tab].empty)}</strong>
          {page > 0 && <Link className="button small secondary" to={href(tab)}>{t('목록으로 돌아가기')}</Link>}</div>}
      <Pagination page={page} totalPages={Math.ceil(groups[tab].length / pageSize)} href={(target) => href(tab, target)} />
    </>}
  </section>
}
