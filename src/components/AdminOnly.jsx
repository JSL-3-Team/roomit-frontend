import { useLanguage } from '../i18n/language'
import Redirect from './Redirect'
import { Notice } from './ui'

export default function AdminOnly({ auth, allowed = auth.isAdmin, returnTo, loginMessage, deniedMessage, children }) {
  const { t } = useLanguage()
  if (!auth.memberName) return <Redirect to={'/login?' + new URLSearchParams({ returnTo })} message={loginMessage} />
  if (auth.checkingRole) return <Notice>{t('관리자 권한을 확인하고 있어요.')}</Notice>
  if (auth.roleUnavailable) return <Notice error>{t('관리자 권한을 확인할 수 없어요. 다시 접속해 주세요.')}</Notice>
  if (!allowed) return <Redirect to="/" message={deniedMessage} error />
  return children
}
