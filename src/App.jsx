import Layout from './components/Layout'
import { useLanguage } from './i18n/language'
import { Empty, Link, Notice } from './components/ui'
import { useAuthSession } from './lib/authSession'
import { useLocation } from './lib/navigation'
import AdminReservationsPage from './pages/AdminReservationsPage'
import AuthPage from './pages/AuthPage'
import BranchPage from './pages/BranchPage'
import AdminBranchesPage from './pages/AdminBranchesPage'
import BranchRegistrationPage from './pages/BranchRegistrationPage'
import HomePage from './pages/HomePage'
import MyPage from './pages/MyPage'
import { CheckoutPage, CompletePage, PaymentReturnPage } from './pages/PaymentPages'
import SearchPage from './pages/SearchPage'

// 메뉴와 결제 복귀 주소가 같은 진입점으로 들어와 URL에 맞는 화면을 렌더링한다.
function screen(path, params, auth, t) {
  if (path === '/') return <HomePage />
  if (path === '/search/map' || path === '/search/list') return <SearchPage params={params} />
  if (path === '/admin/branches') return <AdminBranchesPage auth={auth} />
  if (path === '/manager' || path === '/admin/reservations') return <AdminReservationsPage auth={auth} params={params} />
  if (path === '/branches/new') return <BranchRegistrationPage auth={auth} params={params} />
  const editBranch = path.match(/^\/branches\/(\d+)\/edit$/)
  if (editBranch) return <BranchRegistrationPage key={editBranch[1]} id={editBranch[1]} auth={auth} params={params} />
  const branch = path.match(/^\/branches\/([\w-]+)$/)
  if (branch) return <BranchPage id={branch[1]} params={params} auth={auth} />
  if (path === '/payments/checkout') return <CheckoutPage id={params.get('reservationId')} auth={auth} />
  if (path === '/payments/success' || path === '/payments/fail') return <PaymentReturnPage key={JSON.stringify([path, params.toString(), auth.accessToken])} params={params} success={path.endsWith('/success')} auth={auth} />
  const complete = path.match(/^\/payments\/([\w-]+)\/complete$/)
  if (complete) return <CompletePage id={complete[1]} auth={auth} />
  const history = path.match(/^\/mypage\/(reservations|payments)(?:\/([\w-]+))?$/)
  if (path === '/mypage/reviews') return <MyPage params={params} section="reviews" auth={auth} />
  if (history || path === '/mypage' || path === '/mypage/profile') return <MyPage params={params} section={history?.[1] ?? 'profile'} id={history?.[2]} auth={auth} />
  if (path === '/signup' || path === '/login' || path === '/password-reset') return <AuthPage mode={path.slice(1)} memberName={auth.memberName} onLogin={auth.login} returnTo={params.get('returnTo')} />
  return <div className="container page"><Empty title={t('페이지를 찾을 수 없어요.')}><Link to="/">{t('홈으로 돌아가기')}</Link></Empty></div>
}

export default function App() {
  const { t } = useLanguage()
  const { path, params } = useLocation()
  const auth = useAuthSession()
  return <Layout path={path} signedIn={Boolean(auth.memberName)} isAdmin={auth.isAdmin} canManageBranches={auth.canManageBranches}
    restoring={auth.restoring} loggingOut={auth.loggingOut} onLogout={auth.logout}>
    {auth.restoring
      ? <div className="container page"><Notice>로그인 상태를 확인하고 있어요.</Notice></div>
      : screen(path, params, auth, t)}
  </Layout>
}
