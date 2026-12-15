import { useState } from 'react'
import { sendEmailCode, signUp, verifyEmailCode } from '../api/roomit'
import { Link, Notice } from '../components/ui'
import { demoMode } from '../lib/sessionData'

function Signup() {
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
      if (!demoMode) await signUp({ ...fields, email, verificationToken: token })
      setComplete(true)
    })
  }

  if (complete) return <><Notice>{demoMode ? '데모 회원가입 화면을 완료했어요.' : '회원가입이 완료됐어요.'}</Notice><Link to="/" className="button full">홈으로</Link></>
  return <form onSubmit={submit}>
    <label>이메일<input type="email" name="email" value={email} readOnly={busy} required maxLength={100} autoComplete="email" onChange={(event) => {
      setEmail(event.target.value)
      setCode('')
      setSent(false)
      setToken('')
      setStatus(null)
    }} /></label>
    <button type="button" className="button secondary full" disabled={busy || !/^\S+@\S+\.\S+$/.test(email)} onClick={() => run(async () => {
      if (!demoMode) await sendEmailCode(email)
      setSent(true)
      setToken('')
      setStatus({ text: demoMode ? '데모 인증번호는 123456이에요.' : '이메일에 도착한 인증번호를 입력해 주세요.' })
    })}>인증번호 받기</button>
    {sent && <><label>인증번호<input inputMode="numeric" maxLength={6} value={code} onChange={(event) => { setCode(event.target.value); setToken('') }} /></label>
      <button type="button" className="button secondary full" disabled={busy || !/^\d{6}$/.test(code)} onClick={() => run(async () => {
        if (demoMode && code !== '123456') throw new Error('인증번호를 다시 확인해 주세요.')
        const result = demoMode ? { verificationToken: 'demo' } : await verifyEmailCode(email, code)
        setToken(result.verificationToken)
        setStatus({ text: '이메일 인증이 완료됐어요.' })
      })}>이메일 인증</button></>}
    {status && <Notice error={status.error}>{status.text}</Notice>}
    <label>이름<input name="name" required maxLength={100} autoComplete="name" /></label>
    <label>전화번호<input name="phoneNumber" type="tel" required maxLength={20} autoComplete="tel" /></label>
    <label>비밀번호<input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /><small>8자 이상, 특수문자 1개 이상</small></label>
    <button type="submit" className="button full" disabled={busy || !token}>가입하기</button>
  </form>
}

export default function AuthPage({ signup }) {
  return <div className="container page">
    <section className="panel auth">
      <h1>{signup ? '회원가입' : '로그인'}</h1>
      {signup ? <Signup /> : <>
        <Notice>{demoMode ? '데모에서는 로그인 없이 공간 예약과 결제를 체험할 수 있어요.' : '현재 백엔드에 로그인 API가 준비되어 있지 않아요.'}</Notice>
        <div className="action-row"><Link to={demoMode ? '/search/list' : '/signup'} className="button">{demoMode ? '데모 둘러보기' : '회원가입'}</Link></div>
      </>}
    </section>
  </div>
}
