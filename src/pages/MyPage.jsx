import { useLanguage } from '../i18n/language'
import { useEffect, useRef, useState } from 'react'
import { loadBooking, loadNextBooking, loadPayment, loadPaymentTab, loadReservationTab, paymentTabs } from '../api/reservationHistory'
import { listPayments } from '../api/roomit'
import BranchPhoto from '../components/BranchPhoto'
import ManagerApplication from '../components/ManagerApplication'
import MyReviews from '../components/MyReviews'
import PaymentHistory, { PaymentDetail } from '../components/PaymentHistory'
import ReservationDetail from '../components/ReservationDetail'
import ReservationList from '../components/ReservationList'
import { Icon, Link, Notice } from '../components/ui'
import { reservationStatus, reservationTabs } from '../lib/booking'
import { dateLabel, hoursLabel } from '../lib/format'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'
import './MyPage.css'

const sections = {
  profile: { title: '내 정보', icon: 'user' },
  reservations: { title: '예약 내역', icon: 'calendar', description: '예약 일정과 진행 상태를 확인해요.' },
  payments: { title: '결제 내역', icon: 'card', description: '결제 금액과 상세 정보를 확인해요.' },
  reviews: { title: '내 리뷰', icon: 'star', description: '내가 쓴 리뷰를 보고 고칠 수 있어요.' },
}

const tabsOf = { profile: [''], reservations: reservationTabs, payments: paymentTabs, reviews: [''] }

function MemberProfile({ auth }) {
  const { locale, t } = useLanguage()
  const { memberProfile: member, retryMemberProfile, updateMemberProfile, withdrawMember } = auth
  const dialog = useRef(null)
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const editing = action === 'edit'

  useEffect(() => {
    if (action && !dialog.current.open) dialog.current.showModal()
  }, [action])

  function open(action) {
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
        dialog.current?.close()
        toast('회원 정보를 수정했어요.')
      } else {
        await withdrawMember(currentPassword)
        toast('회원탈퇴가 완료됐어요.')
        navigate('/', { replace: true })
      }
    } catch (error) {
      setError(error.message)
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

function ActivityLinks() {
  const { t } = useLanguage()
  return <div className="account-shortcuts">
    {['reservations', 'payments', 'reviews'].map((key) => {
      const { title, icon, description } = sections[key]
      return <Link key={key} to={`/mypage/${key}`} className="account-shortcut">
        <span className={'account-icon account-shortcut-icon ' + key}><Icon name={icon} size={22} /></span>
        <span className="account-shortcut-copy">
          <strong>{t(title)}</strong>
          <span>{t(description)}</span>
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

function SignedInAccount({ section, id, auth, page, tab }) {
  const { t } = useLanguage()
  const [now, setNow] = useState(Date.now)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const { accessToken } = auth
  const profile = section === 'profile'
  const payments = section === 'payments'

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      if (profile) return loadNextBooking(accessToken, signal)
      if (payments) return id ? { items: await loadPayment(id, accessToken, signal) } : loadPaymentTab({ accessToken, tab, page }, signal)
      if (!id) return loadReservationTab({ accessToken, tab, page }, signal)
      const booking = await loadBooking(id, accessToken, signal)
      const items = [booking]
      if (['PENDING_PAYMENT', 'EXPIRED'].includes(booking.status)) return { items }

      const all = await listPayments(accessToken, signal).catch(() => null)
      const paid = all?.filter((item) => String(item.reservationId) === String(booking.id) && item.approvedAt)
      return { items, paymentError: !all, payment: paid?.find((item) => item.status === 'DONE') ?? paid?.[0] }
    }
    load().then((data) => {
      if (!signal.aborted) setResult(data)
    }).catch((error) => {
      if (!signal.aborted) setResult(!payments && id && error.status === 404 ? { items: [] } : { error: true })
    })
    return () => controller.abort()
  }, [accessToken, id, page, tab, profile, payments, attempt])

  useEffect(() => {
    if (payments && !id) return
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [payments, id])

  useEffect(() => {
    if (!result?.items || payments || id) return
    const transitions = result.items.map((item) => Date.parse(profile ? item.startAt
      : item.status === 'PENDING_PAYMENT' ? item.expiresAt : item.endAt))
    const delay = Math.min(...transitions) - Date.now()
    if (delay > 0 && delay < 2_147_483_647) {
      const timer = window.setTimeout(() => setAttempt((value) => value + 1), delay + 100)
      return () => window.clearTimeout(timer)
    }
  }, [profile, payments, id, result])

  if (!profile) {
    const title = id ? (payments ? '결제 상세' : '예약 상세') : sections[section].title
    if (!result || result.error) return <section className="account-panel">
      <h2>{t(title)}</h2>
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
      toast(message, { error })
      setResult(null)
      setAttempt((value) => value + 1)
    }

    const href = (tab, page = 0, id) => {
      const params = new URLSearchParams()
      if (tab !== tabsOf[section][0]) params.set('tab', tab)
      if (page > 0) params.set('page', page + 1)
      return `/mypage/${section}${id ? '/' + id : ''}${params.size ? '?' + params : ''}`
    }
    const shared = { now, accessToken, reload, backUrl: href(tab, page) }
    if (id && !result.items.length) return <section className="account-panel account-history">
      <h2>{t(title)}</h2>
      <div className="account-empty">
        <span className="account-icon"><Icon name={sections[section].icon} size={24} /></span>
        <strong>{t(payments ? '결제 내역을 찾을 수 없어요' : '예약 내역을 찾을 수 없어요')}</strong>
        <Link className="button secondary" to={shared.backUrl}>{t('목록으로 돌아가기')}</Link>
      </div>
    </section>
    if (payments) return id ? <PaymentDetail payment={result.items[0]} {...shared} />
      : <PaymentHistory {...result} tab={tab} page={page} href={href} />

    const items = result.items.map((item) => ({ ...item, displayStatus: reservationStatus(item, now) }))
    return id ? <ReservationDetail booking={items[0]} status={items[0].displayStatus} payment={result.payment} paymentError={result.paymentError} {...shared} />
      : <ReservationList {...result} items={items} tab={tab} page={page} now={now} href={href} />
  }

  const nextBooking = result?.items?.[0]
  return <>
    <AccountBanner name={auth.memberProfile?.name || auth.memberName} />
    <ActivityLinks />
    <div className="account-overview">
      <NextBooking item={Date.parse(nextBooking?.startAt) > now ? nextBooking : null} checking={!result} available={!result?.error} />
      <MemberProfile auth={auth} />
    </div>
    {auth.memberProfile?.role === 'USER' && <ManagerApplication accessToken={accessToken} />}
  </>
}

export default function MyPage({ section, id, auth, params }) {
  const { t } = useLanguage()
  const number = Number(params.get('page'))
  const page = Number.isInteger(number) && number > 0 && number <= 2147483647 ? number - 1 : 0
  const tab = tabsOf[section].includes(params.get('tab')) ? params.get('tab') : tabsOf[section][0]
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
        {auth.accessToken ? section === 'reviews' ? <MyReviews key={page} accessToken={auth.accessToken} page={page} /> : <SignedInAccount key={JSON.stringify([auth.accessToken, section, id, page, tab])}
          page={page} tab={tab} section={section} id={id} auth={auth} /> : <>
          <AccountBanner loginPath={loginPath} />
          {section === 'profile' ? <ActivityLinks /> : <section className="account-panel account-empty">
            <span className="account-icon"><Icon name={sections[section].icon} size={23} /></span>
            <h2>{t(sections[section].title)}</h2>
            <p>{t(section === 'reviews' ? '로그인하면 내가 쓴 리뷰를 확인할 수 있어요.' : section === 'payments' ? '로그인하면 결제 내역을 확인할 수 있어요.' : '로그인하면 예약 내역을 확인할 수 있어요.')}</p>
          </section>}
        </>}
      </div>
    </div>
  </div>
}
