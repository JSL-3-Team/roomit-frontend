import { useLanguage } from '../i18n/language'
import { useState } from 'react'
import { login } from '../api/roomit'
import PasswordResetForm from '../components/PasswordResetForm'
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
      setError(error.message)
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
    <p className="auth-switch"><Link to={'/password-reset?' + new URLSearchParams({ returnTo })}>{t('비밀번호를 잊으셨나요?')}</Link></p>
    <div className="action-row"><Link to={'/signup?' + new URLSearchParams({ returnTo })} className="button secondary full">{t('회원가입')}</Link></div>
  </>
}

const titles = { login: '로그인', signup: '회원가입', 'password-reset': '비밀번호 찾기' }

export default function AuthPage({ mode, memberName, onLogin, returnTo }) {
  const { t } = useLanguage()
  const destination = returnTo?.startsWith('/') && !returnTo.startsWith('//') && !/[\\\s]/.test(returnTo) ? returnTo : '/'
  const loginPath = '/login?' + new URLSearchParams({ returnTo: destination })
  if (memberName) return <Redirect to={destination} />

  return <div className="container page">
    <section className="panel auth">
      <h1>{t(titles[mode])}</h1>
      {mode === 'signup' ? <>
        <SignupForm onLogin={onLogin} returnTo={destination} />
        <p className="auth-switch">{t('이미 회원이신가요?')} <Link to={loginPath}>{t('로그인')}</Link></p>
      </> : mode === 'password-reset' ? <PasswordResetForm loginPath={loginPath} />
        : <Login onLogin={onLogin} returnTo={destination} />}
    </section>
  </div>
}
