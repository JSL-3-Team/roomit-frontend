import { languages, setLanguage, useLanguage } from '../i18n/language'
import { Icon, Link, Notice } from './ui'

export default function Layout({ path, signedIn, canManageReservations, restoring, logoutStatus, onLogout, children }) {
  const { language, t } = useLanguage()
  const managingBranch = path === '/admin/branches' || path === '/branches/new' || /^\/branches\/[^/]+\/edit$/.test(path)
  const searching = path.startsWith('/search/') || (path.startsWith('/branches') && !managingBranch) || path.startsWith('/payments')
  const active = path.startsWith('/mypage') ? '/mypage/profile'
    : searching ? '/search/map' : path
  return <>
    <header className="topbar">
      <div className="container header-inner">
        <Link to="/" className="logo" aria-label={t('룸잇 홈')}><span className="logo-mark"><Icon name="pin" size={18} /></span>roomit<span>.</span></Link>
        <nav className="main-nav" aria-label={t('메인 메뉴')}>
          {[['/', t('홈')], ['/search/map', t('공간 검색')], ['/mypage/profile', t('마이페이지')]].map(([to, label]) =>
            <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>{label}</Link>)}
          {canManageReservations && <Link to="/manager" aria-current={['/manager', '/admin/reservations'].includes(active) ? 'page' : undefined}>{t('관리자')}</Link>}
        </nav>
        <div className="header-actions">
          <Link to="/search/map" className="icon-button header-search" aria-label={t('대여 공간 검색')}><Icon name="search" /></Link>
          <select className="language-select" aria-label={t('언어')} value={language} onChange={(event) => setLanguage(event.target.value)}>
            {Object.entries(languages).map(([code, { name }]) => <option key={code} value={code} lang={code}>{name}</option>)}
          </select>
          {canManageReservations && <Link to="/admin/branches" className="button small" aria-current={managingBranch ? 'page' : undefined}>{t('지점 관리')}</Link>}
          {signedIn && <button type="button" className="button small secondary" onClick={onLogout}
            disabled={logoutStatus === 'pending'}>{t('로그아웃')}</button>}
          {!signedIn && !restoring && <>
            <Link to="/login" className="button small secondary">{t('로그인')}</Link>
            <Link to="/signup" className="button small signup-link">{t('회원가입')}</Link>
          </>}
        </div>
      </div>
    </header>
    <main id="main-content">
      {logoutStatus === 'failed' && <div className="container"><Notice error>로그아웃할 수 없어요. 다시 시도해 주세요.</Notice></div>}
      {children}
    </main>
    <footer className="footer"><div className="container"><strong>roomit.</strong><span>{t('공간 대여 · 예약 서비스')}</span></div></footer>
  </>
}
