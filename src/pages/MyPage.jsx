import { useEffect, useState } from 'react'
import AccountHistory from '../components/AccountHistory'
import BranchPhoto from '../components/BranchPhoto'
import { Icon, Link, Notice } from '../components/ui'
import { reservationStatus } from '../lib/booking'
import { dateLabel, hoursLabel } from '../lib/format'
import { useReservations } from '../lib/sessionData'
import './MyPage.css'

const sections = {
  profile: { title: '내 정보', icon: 'user' },
  reservations: { title: '예약 내역', icon: 'calendar' },
  payments: { title: '결제 내역', icon: 'card' },
}

function MemberProfile({ auth }) {
  const { memberProfile: member, retryMemberProfile } = auth
  return <section className="account-panel" aria-labelledby="member-heading">
    <h2 id="member-heading">내 정보</h2>
    {auth.checkingRole ? <Notice>내 정보를 불러오는 중이에요.</Notice> : !member ? <>
      <Notice error>내 정보를 불러오지 못했어요.</Notice>
      <div className="action-row">
        <button type="button" className="button secondary" onClick={retryMemberProfile}>다시 시도</button>
      </div>
    </> : <dl className="account-fields account-profile-fields">
      {[
        ['user', '이름', member.name || auth.memberName],
        ['mail', '이메일', member.email],
        ['phone', '전화번호', member.phoneNumber],
        ['calendar', '가입일', Number.isFinite(Date.parse(member.createdAt)) ? dateLabel(member.createdAt) : null],
      ].map(([icon, label, value]) => <div key={label}>
        <span className="account-icon"><Icon name={icon} size={17} /></span>
        <dt>{label}</dt>
        <dd>{value || '정보 없음'}</dd>
      </div>)}
    </dl>}
  </section>
}

function GuestAccount({ section, loginPath }) {
  return <section className="account-panel account-guest">
    <span className="account-icon"><Icon name={sections[section].icon} size={24} /></span>
    <h2>로그인이 필요해요</h2>
    <p>{section === 'profile'
      ? '로그인하면 회원 정보와 예약·결제 내역을 확인할 수 있어요.'
      : `로그인하면 ${sections[section].title}을 확인할 수 있어요.`}</p>
    <div className="action-row">
      <Link className="button" to={loginPath}>로그인</Link>
      <Link className="button secondary" to="/signup">회원가입</Link>
    </div>
  </section>
}

function ActivityLinks({ reservations, payments }) {
  return <div className="account-shortcuts">
    {Object.entries({ reservations, payments }).map(([key, count]) => {
      const { title, icon } = sections[key]
      return <Link key={key} to={`/mypage/${key}`} className="account-shortcut">
        <Icon name={icon} size={18} /> <strong>{title}</strong>
        {count != null && <span className="account-count">{count.toLocaleString('ko-KR')}건</span>}
        <Icon name="chevron" size={15} />
      </Link>
    })}
  </div>
}

function NextBooking({ item, checking, available, reservationCount, paymentCount }) {
  return <section className="account-panel" aria-labelledby="next-booking">
    <h2 id="next-booking">다음 예약</h2>
    {item ? <Link className="account-next-booking" to={`/mypage/reservations/${item.id}`}>
      <BranchPhoto src={item.image} />
      <div className="account-next-booking-body">
        <h3>{item.branchName} · {item.roomName}</h3>
        <p className="account-next-time"><Icon name="calendar" size={16} />{dateLabel(item.startAt)} · {hoursLabel(item.startAt, item.endAt)}</p>
      </div>
      <Icon name="chevron" size={17} />
    </Link> : checking ? <Notice>회원 정보를 확인하고 있어요.</Notice> : !available
      ? <p className="muted">회원 정보를 확인할 수 없어요.</p>
      : <div className="account-next-empty">
        <span className="account-icon"><Icon name="calendar" size={22} /></span>
        <strong>예정된 예약이 없어요</strong>
        <Link to="/search/list" className="button small secondary">공간 찾기 <Icon name="arrow" size={15} /></Link>
      </div>}
    {available && <>
      <ActivityLinks reservations={reservationCount} payments={paymentCount} />
      <p className="account-history-scope">현재 브라우저 탭에 저장된 내역이에요.</p>
    </>}
  </section>
}

function SignedInAccount({ section, id, auth }) {
  const records = useReservations(auth.memberId)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (section === 'payments') return
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [section])

  const reservations = Object.values(records)
    .map((item) => ({ ...item, displayStatus: reservationStatus(item, now) }))
    .sort((first, second) => second.id - first.id)
  const payments = reservations.filter((item) => item.status === 'CONFIRMED')
  const available = auth.memberId != null

  if (section !== 'profile') {
    return <AccountHistory key={`${section}/${id ?? ''}`} section={section} id={id}
      items={section === 'payments' ? payments : reservations} available={available} checkingMember={auth.checkingRole} />
  }

  const nextBooking = reservations.filter((item) => item.displayStatus === 'CONFIRMED' && Date.parse(item.startAt) > now)
    .sort((first, second) => Date.parse(first.startAt) - Date.parse(second.startAt))[0]

  return <>
    <NextBooking item={nextBooking} checking={auth.checkingRole} available={available}
      reservationCount={reservations.length} paymentCount={payments.length} />
    <MemberProfile auth={auth} />
  </>
}

export default function MyPage({ section, id, auth }) {
  const path = `/mypage/${section}${id ? '/' + id : ''}`
  const loginPath = '/login?' + new URLSearchParams({ returnTo: path })
  const name = auth.memberProfile?.name || auth.memberName

  return <div className="container page account-page">
    <header className="account-heading">
      <h1>마이페이지</h1>
    </header>
    <div className="account-layout">
      <div className="account-panel account-sidebar">
        {name && <div className="account-identity">
          <span className="account-icon"><Icon name="user" size={22} /></span>
          <strong>{name}</strong>
        </div>}
        <nav className="account-nav" aria-label="마이페이지 메뉴">
          {Object.entries(sections).map(([key, item]) => <Link key={key} to={`/mypage/${key}`} aria-current={section === key ? 'page' : undefined}>
            <Icon name={item.icon} size={19} /> <span>{item.title}</span> <Icon name="chevron" size={15} />
          </Link>)}
        </nav>
      </div>
      <div className="account-main">
        {auth.accessToken ? <SignedInAccount section={section} id={id} auth={auth} />
          : <GuestAccount section={section} loginPath={loginPath} />}
      </div>
    </div>
  </div>
}
