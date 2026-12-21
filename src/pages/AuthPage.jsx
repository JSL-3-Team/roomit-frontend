import { useLanguage } from '../i18n/language'
import { useState } from 'react'
import { login, sendEmailCode, signUp, verifyEmailCode } from '../api/roomit'
import { Link, Notice } from '../components/ui'
import { navigate } from '../lib/navigation'

function Signup() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [token, setToken] = useState('')
  const [sent, setSent] = useState(false)
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [complete, setComplete] = useState(false)

  async function run(action) {
    setBusy(true)
    setStatus(null)
    try {
      await action()
    } catch (error) {
      setStatus({ error: true, text: error.message })
    } finally {
      setBusy(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    run(async () => {
      await signUp({ ...fields, email, verificationToken: token })
      setComplete(true)
    })
  }

  if (complete) return <><Notice>{t('회원가입이 완료됐어요.')}</Notice><Link to="/" className="button full">{t('홈으로')}</Link></>
  return <form onSubmit={submit}>
    <label>{t('이메일')}<input type="email" name="email" value={email} readOnly={busy} required maxLength={100} autoComplete="email" onChange={(event) => {
      setEmail(event.target.value)
      setCode('')
      setSent(false)
      setToken('')
      setStatus(null)
    }} /></label>
    <button type="button" className="button secondary full" disabled={busy || !/^\S+@\S+\.\S+$/.test(email)} onClick={() => run(async () => {
      await sendEmailCode(email)
      setSent(true)
      setToken('')
      setStatus({ text: '이메일에 도착한 인증번호를 입력해 주세요.' })
    })}>{t('인증번호 받기')}</button>
    {sent && <><label>{t('인증번호')}<input inputMode="numeric" maxLength={6} value={code} onChange={(event) => { setCode(event.target.value); setToken('') }} /></label>
      <button type="button" className="button secondary full" disabled={busy || !/^\d{6}$/.test(code)} onClick={() => run(async () => {
        const result = await verifyEmailCode(email, code)
        setToken(result.verificationToken)
        setStatus({ text: '이메일 인증이 완료됐어요.' })
      })}>{t('이메일 인증')}</button></>}
    {status && <Notice error={status.error}>{status.text}</Notice>}
    <label>{t('이름')}<input name="name" required maxLength={100} autoComplete="name" /></label>
    <label>{t('전화번호')}<input name="phoneNumber" type="tel" required maxLength={20} autoComplete="tel" /></label>
    <label>{t('비밀번호')}<input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /><small>{t('8자 이상, 특수문자 1개 이상')}</small></label>
    <button type="submit" className="button full" disabled={busy || !token}>{t('가입하기')}</button>
  </form>
}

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
    <div className="action-row"><Link to="/signup" className="button secondary full">{t('회원가입')}</Link></div>
  </>
}

export default function AuthPage({ signup, memberName, onLogin, returnTo }) {
  const { t } = useLanguage()
  const destination = returnTo?.startsWith('/') && !returnTo.startsWith('//') && !/[\\\s]/.test(returnTo) ? returnTo : '/'
  let content = <Login onLogin={onLogin} returnTo={destination} />
  if (signup) content = <Signup />
  else if (memberName) content = <>
    <Notice>{t('{name}님으로 로그인되어 있어요.', { name: memberName })}</Notice>
    <div className="action-row"><Link to={destination} className="button">{destination === '/' ? t('홈으로') : t('이전 화면으로')}</Link></div>
  </>

  return <div className="container page">
    <section className="panel auth">
      <h1>{signup ? t('회원가입') : t('로그인')}</h1>
      {content}
    </section>
  </div>
}
