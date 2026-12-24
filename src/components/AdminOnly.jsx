import { useLanguage } from '../i18n/language'
import { Link, Notice } from './ui'

export default function AdminOnly({ auth, allowed = auth.isAdmin, returnTo, loginMessage, deniedMessage, children }) {
  const { t } = useLanguage()
  if (!auth.memberName) return <>
    <Notice>{t(loginMessage)}</Notice>
    <div className="action-row"><Link to={'/login?' + new URLSearchParams({ returnTo })} className="button">{t('로그인')}</Link></div>
  </>
  if (auth.checkingRole) return <Notice>{t('관리자 권한을 확인하고 있어요.')}</Notice>
  if (auth.roleUnavailable) return <Notice error>{t('관리자 권한을 확인할 수 없어요. 다시 접속해 주세요.')}</Notice>
  if (!allowed) return <Notice error>{t(deniedMessage)}</Notice>
  return children
}
