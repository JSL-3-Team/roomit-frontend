import { demoMode } from '../lib/sessionData'
import { Icon, Link } from './ui'

export default function Layout({ path, signedIn, canRegisterBranch, onLogout, children }) {
  const active = path.startsWith('/mypage') ? '/mypage/reservations'
    : path === '/search/map' ? path
      : path.startsWith('/branches') || path.startsWith('/payments') ? '/search/list' : path
  return <>
    <header className="topbar">
      <div className="container header-inner">
        <Link to="/" className="logo" aria-label="룸잇 홈"><span className="logo-mark"><Icon name="pin" size={18} /></span>roomit<span>.</span></Link>
        <nav className="main-nav" aria-label="메인 메뉴">
          {[['/', '홈'], ['/search/map', '지도 검색'], ['/search/list', '목록 보기'], ['/mypage/reservations', '마이페이지']].map(([to, label]) =>
            <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>{label}</Link>)}
        </nav>
        <div className="header-actions">
          {demoMode && <span className="badge demo-label">데모</span>}
          <Link to="/search/map" className="icon-button header-search" aria-label="스터디룸 검색"><Icon name="search" /></Link>
          {canRegisterBranch && <Link to="/branches/new" className="button small" aria-current={path === '/branches/new' ? 'page' : undefined}>지점 등록</Link>}
          {signedIn ? <button type="button" className="button small secondary" onClick={onLogout}>로그아웃</button> : <>
            <Link to="/login" className="button small secondary">로그인</Link>
            <Link to="/signup" className="button small signup-link">회원가입</Link>
          </>}
        </div>
      </div>
    </header>
    <main id="main-content">{children}</main>
    <footer className="footer"><div className="container"><strong>roomit.</strong><span>스터디룸 검색 · 예약 서비스</span></div></footer>
  </>
}
