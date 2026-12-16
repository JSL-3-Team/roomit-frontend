import { Icon, Link, Notice } from '../components/ui'

export default function MyPage({ payments, signedIn }) {
  const title = payments ? '결제 내역' : '예약 내역'
  const path = payments ? '/mypage/payments' : '/mypage/reservations'

  return <div className="container page">
    <h1>마이페이지</h1>
    <div className="account-layout">
      <aside className="panel account-nav" aria-label="마이페이지 메뉴">
        <Link to="/mypage/reservations" aria-current={!payments ? 'page' : undefined}><Icon name="calendar" /> 예약 내역</Link>
        <Link to="/mypage/payments" aria-current={payments ? 'page' : undefined}><Icon name="card" /> 결제 내역</Link>
      </aside>
      <section className="panel account-content">
        <h2>{title}</h2>
        {signedIn ? <Notice>서버에서 {title}을 조회할 수 있게 되면 여기에 표시돼요.</Notice> : <>
          <Notice>내역을 확인하려면 로그인해 주세요.</Notice>
          <Link to={'/login?' + new URLSearchParams({ returnTo: path })} className="button">로그인</Link>
        </>}
      </section>
    </div>
  </div>
}
