import { useLanguage } from '../i18n/language'
import { useState } from 'react'
import { login } from '../api/roomit'
import Redirect from '../components/Redirect'
import SignupForm from '../components/SignupForm'
import { Link, Notice } from '../components/ui'
import { navigate } from '../lib/navigation'

function Login({ onLogin, returnTo }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      const result = await login({ email: email.trim(), password })
      onLogin(result)
      navigate(returnTo, { replace: true })
    } catch (error) {
      setError(error instanceof TypeError ? '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.' : error.message)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <form onSubmit={submit}>
      <label>{t('이메일')}<input name="email" type="email" required maxLength={100} autoComplete="username" readOnly={busy} /></label>
      <label>{t('비밀번호')}<input name="password" type="password" required maxLength={72} autoComplete="current-password" readOnly={busy} /></label>
      {error && <Notice error>{error}</Notice>}
      <button type="submit" className="button full" disabled={busy}>{busy ? t('로그인 중…') : t('로그인')}</button>
    </form>
    <div className="action-row"><Link to={'/signup?' + new URLSearchParams({ returnTo })} className="button secondary full">{t('회원가입')}</Link></div>
  </>
}

export default function AuthPage({ signup, memberName, onLogin, returnTo }) {
  const { t } = useLanguage()
  const destination = returnTo?.startsWith('/') && !returnTo.startsWith('//') && !/[\\\s]/.test(returnTo) ? returnTo : '/'
  if (memberName) return <Redirect to={destination} />

  return <div className="container page">
    <section className="panel auth">
      <h1>{signup ? t('회원가입') : t('로그인')}</h1>
      {signup ? <>
        <SignupForm onLogin={onLogin} returnTo={destination} />
        <p className="auth-switch">{t('이미 회원이신가요?')} <Link to={'/login?' + new URLSearchParams({ returnTo: destination })}>{t('로그인')}</Link></p>
      </> : <Login onLogin={onLogin} returnTo={destination} />}
    </section>
  </div>
}
