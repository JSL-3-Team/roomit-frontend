import { useLanguage } from '../i18n/language'
import { useEffect, useRef, useState } from 'react'
import { loadHistory, loadPaymentBookings, pageSize } from '../api/reservationHistory'
import { listPayments } from '../api/roomit'
import AccountHistory from '../components/AccountHistory'
import BranchPhoto from '../components/BranchPhoto'
import { Icon, Link, Notice } from '../components/ui'
import { reservationStatus } from '../lib/booking'
import { dateLabel, hoursLabel } from '../lib/format'
import './MyPage.css'

const sections = {
  profile: { title: '내 정보', icon: 'user' },
  reservations: { title: '예약 내역', icon: 'calendar', description: '예약 일정과 진행 상태를 확인해요.' },
  payments: { title: '결제 내역', icon: 'card', description: '결제 금액과 상세 정보를 확인해요.' },
}

function MemberProfile({ auth, onWithdraw }) {
  const { locale, t } = useLanguage()
  const { memberProfile: member, retryMemberProfile, updateMemberProfile, withdrawMember } = auth
  const dialog = useRef(null)
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const editing = action === 'edit'

  useEffect(() => {
    if (action && !dialog.current.open) dialog.current.showModal()
  }, [action])

  function open(action) {
    setSaved(false)
    setError('')
    setAction(action)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    const fields = new FormData(event.currentTarget)
    const currentPassword = fields.get('currentPassword')
    const newPassword = fields.get('newPassword') || undefined
    const name = fields.get('name')?.trim()
    const phoneNumber = fields.get('phoneNumber')?.trim()
    if (editing && (!name || !phoneNumber)) {
      setError('이름과 전화번호를 입력해 주세요.')
      return
    }

    setBusy(true)
    setError('')
    try {
      if (editing) {
        await updateMemberProfile({ currentPassword, name, phoneNumber, newPassword })
        setSaved(true)
        dialog.current?.close()
      } else {
        await withdrawMember(currentPassword)
        onWithdraw()
      }
    } catch (error) {
      setError(error instanceof TypeError ? '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.' : error.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="account-panel" aria-labelledby="member-heading">
    <h2 id="member-heading">{t('내 정보')}</h2>
    {auth.checkingRole ? <Notice>{t('내 정보를 불러오는 중이에요.')}</Notice> : !member ? <>
      <Notice error>{t('내 정보를 불러오지 못했어요.')}</Notice>
      <div className="action-row">
        <button type="button" className="button secondary" onClick={retryMemberProfile}>{t('다시 시도')}</button>
      </div>
    </> : <><dl className="account-fields">
      {[
        ['user', t('이름'), member.name || auth.memberName],
        ['mail', t('이메일'), member.email],
        ['phone', t('전화번호'), member.phoneNumber],
        ['calendar', t('가입일'), Number.isFinite(Date.parse(member.createdAt)) ? dateLabel(member.createdAt, locale) : null],
      ].map(([icon, label, value]) => <div key={label}>
        <span className="account-icon"><Icon name={icon} size={17} /></span>
        <dt>{label}</dt>
        <dd>{value || t('정보 없음')}</dd>
      </div>)}
    </dl>
      {saved && <Notice>{t('회원 정보를 수정했어요.')}</Notice>}
      {auth.canManageProfile && <div className="action-row account-profile-actions">
        <button type="button" className="button small secondary" onClick={() => open('edit')}>{t('정보 수정')}</button>
        <button type="button" className="button small danger" onClick={() => open('withdraw')}>{t('회원탈퇴')}</button>
      </div>}
    </>}
    <dialog ref={dialog} className="account-dialog" aria-labelledby="account-dialog-title"
      aria-describedby={action === 'withdraw' ? 'account-withdraw-description' : undefined}
      onClose={() => setAction(null)} onCancel={(event) => { if (busy) event.preventDefault() }}>
      {action && <form onSubmit={submit} aria-busy={busy}>
        <h2 id="account-dialog-title">{editing ? t('회원 정보 수정') : t('회원탈퇴')}</h2>
        {editing ? <>
          <label>{t('이름')}<input name="name" required maxLength={100} autoComplete="name" readOnly={busy}
            defaultValue={member?.name} /></label>
          <label>{t('전화번호')}<input name="phoneNumber" type="tel" required maxLength={20} autoComplete="tel" readOnly={busy}
            defaultValue={member?.phoneNumber} /></label>
        </> : <p id="account-withdraw-description">{t('탈퇴하면 이 계정으로 다시 로그인할 수 없어요. 계속할까요?')}</p>}
        <label>{t('현재 비밀번호')}<input name="currentPassword" type="password" required maxLength={72}
          autoComplete="current-password" readOnly={busy} /></label>
        {editing && <label>{t('새 비밀번호 (선택)')}<input name="newPassword" type="password" minLength={8} maxLength={72}
          autoComplete="new-password" readOnly={busy} /><small>{t('8자 이상, 특수문자 1개 이상')}</small></label>}
        {error && <Notice error>{error}</Notice>}
        <div className="action-row">
          <button type="button" className="button secondary" disabled={busy} onClick={() => dialog.current.close()}>{t('취소')}</button>
          <button type="submit" className={'button' + (editing ? '' : ' danger')} disabled={busy}>
            {editing ? (busy ? t('저장 중…') : t('저장')) : (busy ? t('탈퇴 중…') : t('탈퇴하기'))}
          </button>
        </div>
      </form>}
    </dialog>
  </section>
}

function AccountBanner({ name, loginPath }) {
  const { t } = useLanguage()
  return <div className="account-banner">
    <div>
      <span className="account-banner-icon"><Icon name="user" size={23} /></span>
      <h2>{name ? t('{name}님, 반가워요!', { name }) : t('룸잇에 오신 것을 환영해요')}</h2>
      <p>{name ? t('예약 일정과 결제 내역을 한곳에서 확인하세요.') : t('로그인하고 예약 일정과 결제 내역을 확인해 보세요.')}</p>
      {loginPath && <div className="account-banner-actions">
        <Link className="button account-banner-primary" to={loginPath}>{t('로그인')} <Icon name="arrow" size={16} /></Link>
        <Link className="button account-banner-secondary" to="/signup">{t('회원가입')}</Link>
      </div>}
    </div>
    {name && <Link className="button account-banner-primary" to="/search/list"><Icon name="search" size={17} /> {t('공간 찾기')}</Link>}
  </div>
}

function ActivityLinks({ reservations, payments }) {
  const { locale, t } = useLanguage()
  return <div className="account-shortcuts">
    {Object.entries({ reservations, payments }).map(([key, count]) => {
      const { title, icon, description } = sections[key]
      return <Link key={key} to={`/mypage/${key}`} className="account-shortcut">
        <span className={'account-icon account-shortcut-icon ' + key}><Icon name={icon} size={22} /></span>
        <span className="account-shortcut-copy">
          <strong>{t(title)}</strong>
          {count == null ? <span>{t(description)}</span> : <strong className="account-count">{t('{count}건', { count: count.toLocaleString(locale) })}</strong>}
        </span>
        <Icon name="chevron" size={18} />
      </Link>
    })}
  </div>
}

function NextBooking({ item, checking, available }) {
  const { locale, t } = useLanguage()
  return <section className="account-panel" aria-labelledby="next-booking">
    <h2 id="next-booking">{t('다음 예약')}</h2>
    {item ? <Link className="account-next-booking" to={`/mypage/reservations/${item.id}`}>
      <BranchPhoto src={item.image} />
      <div className="account-next-booking-body">
        <div><h3>{item.branchName}</h3><p>{item.roomName}</p></div>
        <Icon name="chevron" size={17} />
      </div>
      <p className="account-next-time"><Icon name="calendar" size={16} />{dateLabel(item.startAt, locale)} · {hoursLabel(item.startAt, item.endAt)}</p>
    </Link> : checking ? <Notice>{t('예약을 확인하고 있어요.')}</Notice> : !available
      ? <p className="muted">{t('다음 예약을 불러올 수 없어요.')}</p>
      : <div className="account-empty account-next-empty">
        <span className="account-icon"><Icon name="calendar" size={23} /></span>
        <strong>{t('예정된 예약이 없어요')}</strong>
        <Link to="/search/list" className="button small secondary">{t('공간 둘러보기')} <Icon name="arrow" size={15} /></Link>
      </div>}
  </section>
}

function SignedInAccount({ section, id, auth, onWithdraw, page, sort, filter }) {
  const { t } = useLanguage()
  const [now, setNow] = useState(Date.now)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState(null)
  const { accessToken } = auth
  const profile = section === 'profile'
  const payments = section === 'payments'

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      if (payments) {
        const all = await listPayments(accessToken, signal)
        const selected = id ? all.find((item) => item.orderId === id)
          ?? all.find((item) => String(item.reservationId) === id && item.approvedAt)
          ?? all.find((item) => String(item.reservationId) === id) : null
        const visible = id ? (selected ? [selected] : []) : all.slice(page * pageSize, (page + 1) * pageSize)
        return {
          items: await loadPaymentBookings(visible, accessToken, signal),
          totalElements: all.length,
          totalPages: Math.ceil(all.length / pageSize),
        }
      }
      const history = await loadHistory({ accessToken, id, page, sort, filter, profile }, signal)
      const booking = id && history.items[0]
      if (booking?.status !== 'CONFIRMED') return history

      const all = await listPayments(accessToken, signal).catch(() => [])
      const bookingPayment = all.find((item) =>
        String(item.reservationId) === String(booking.id) && item.status === 'DONE' && item.orderId)
      return { ...history, bookingPayment }
    }
    load().then((data) => {
      if (!signal.aborted) setResult(data)
    }).catch((error) => {
      if (!signal.aborted) setResult(!payments && id && error.status === 404 ? { items: [] } : { error: true })
    })
    return () => controller.abort()
  }, [accessToken, id, page, sort, filter, profile, payments, attempt])

  useEffect(() => {
    if (payments && !id) return
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [payments, id])

  const awaitingApproval = !payments && id && result?.items?.[0]?.status === 'PENDING_APPROVAL'
  useEffect(() => {
    if (!awaitingApproval) return
    const timer = window.setInterval(() => setAttempt((value) => value + 1), 15_000)
    return () => window.clearInterval(timer)
  }, [awaitingApproval])

  useEffect(() => {
    if (!result?.items || payments || id || (!profile && filter === 'all')) return
    const transitions = result.items.map((item) => Date.parse(profile ? item.startAt
      : item.status === 'PENDING_APPROVAL' ? item.startAt
        : item.status === 'PENDING_PAYMENT' ? item.expiresAt : item.endAt))
    const delay = Math.min(...transitions) - Date.now()
    if (delay > 0 && delay < 2_147_483_647) {
      const timer = window.setTimeout(() => setAttempt((value) => value + 1), delay + 100)
      return () => window.clearTimeout(timer)
    }
  }, [profile, payments, id, filter, result])

  if (!profile) {
    const title = id ? (payments ? '결제 상세' : '예약 상세') : sections[section].title
    if (!result || result.error) return <section className="account-panel">
      <h2>{t(title)}</h2>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {result?.error ? <>
        <Notice error>{t(payments ? '결제 내역을 불러올 수 없어요.' : '예약 내역을 불러올 수 없어요.')}</Notice>
        <div className="action-row">
          <button type="button" className="button secondary" onClick={() => {
            setResult(null)
            setAttempt((value) => value + 1)
          }}>{t('다시 시도')}</button>
        </div>
      </> : <Notice>{t(payments ? '결제 내역을 불러오는 중이에요.' : '예약 내역을 불러오는 중이에요.')}</Notice>}
    </section>

    function reload(message, error = false) {
      setNotice({ message, error })
      setResult(null)
      setAttempt((value) => value + 1)
    }

    const items = payments ? result.items : result.items.map((item) => ({ ...item, displayStatus: reservationStatus(item, now) }))
    return <AccountHistory section={section} id={id} items={items} page={page} sort={sort} filter={filter}
      accessToken={accessToken} now={now} notice={notice} reload={reload} bookingPayment={result.bookingPayment}
      totalElements={result.totalElements} totalPages={result.totalPages} />
  }

  const nextBooking = result?.items?.[0]
  return <>
    <AccountBanner name={auth.memberProfile?.name || auth.memberName} />
    <ActivityLinks reservations={result?.totalElements} />
    <div className="account-overview">
      <NextBooking item={Date.parse(nextBooking?.startAt) > now ? nextBooking : null} checking={!result} available={!result?.error} />
      <MemberProfile auth={auth} onWithdraw={onWithdraw} />
    </div>
  </>
}

export default function MyPage({ section, id, auth, params }) {
  const { t } = useLanguage()
  const number = Number(params.get('page'))
  const page = Number.isInteger(number) && number > 0 && number <= 2147483647 ? number - 1 : 0
  const sort = params.get('sort') === 'OLDEST' ? 'OLDEST' : 'LATEST'
  const status = params.get('status')
  const filter = section === 'reservations' && ['CONFIRMED', 'PENDING_APPROVAL', 'PENDING_PAYMENT', 'COMPLETED'].includes(status) ? status : 'all'
  const [withdrawn, setWithdrawn] = useState(false)
  const path = `/mypage/${section}${id ? '/' + id : ''}`
  const loginPath = '/login?' + new URLSearchParams({ returnTo: params.size ? path + '?' + params : path })

  return <div className="container page account-page">
    <header className="account-heading">
      <h1>{t('마이페이지')}</h1>
      <p>{t('내 계정과 공간 이용 내역을 확인하세요.')}</p>
    </header>
    <div className="account-layout">
      <nav className="account-panel account-nav" aria-label={t('마이페이지 메뉴')}>
        {Object.entries(sections).map(([key, item]) => <Link key={key} to={`/mypage/${key}`} aria-current={section === key ? 'page' : undefined}>
          <Icon name={item.icon} size={19} /> <span>{t(item.title)}</span> <Icon name="chevron" size={15} />
        </Link>)}
      </nav>
      <div className="account-main">
        {auth.accessToken ? <SignedInAccount key={JSON.stringify([auth.accessToken, section, id, page, sort, filter])}
          page={page} sort={sort} filter={filter} section={section} id={id} auth={auth}
          onWithdraw={() => setWithdrawn(true)} /> : <>
          {withdrawn && <Notice>{t('회원탈퇴가 완료됐어요.')}</Notice>}
          <AccountBanner loginPath={loginPath} />
          {section === 'profile' ? <ActivityLinks /> : <section className="account-panel account-empty">
            <span className="account-icon"><Icon name={sections[section].icon} size={23} /></span>
            <h2>{t(sections[section].title)}</h2>
            <p>{t(section === 'payments' ? '로그인하면 결제 내역을 확인할 수 있어요.' : '로그인하면 예약 내역을 확인할 수 있어요.')}</p>
          </section>}
        </>}
      </div>
    </div>
  </div>
}
