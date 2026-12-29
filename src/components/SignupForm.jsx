import { useEffect, useRef, useState } from 'react'
import { login, sendEmailCode, signUp, verifyEmailCode } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'
import { Icon } from './ui'

const connectionError = '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
const errorText = (error) => error instanceof TypeError ? connectionError : error.message
const isEmail = (value) => /^\S+@\S+\.\S+$/.test(value)

// 백엔드 비밀번호 규칙과 같다: 8자 이상, ASCII 특수문자 포함, UTF-8 72바이트 이하
const passwordRules = [
  { label: '8자 이상', test: (value) => value.length >= 8 },
  { label: '특수문자 포함', test: (value) => /[!-/:-@[-`{-~]/.test(value) },
]
const fitsPasswordLimit = (value) => new TextEncoder().encode(value).length <= 72

const checks = {
  name: (value) => value.trim() ? '' : '이름을 입력해 주세요.',
  phoneNumber: (value) => /^\+?[\d\s()-]{8,20}$/.test(value.trim()) ? '' : '전화번호를 정확히 입력해 주세요.',
  password: (value) => !passwordRules.every(({ test }) => test(value)) ? '비밀번호 조건을 확인해 주세요.'
    : fitsPasswordLimit(value) ? '' : '비밀번호가 너무 길어요.',
  passwordCheck: (value, { password }) => value && value === password ? '' : '비밀번호가 서로 달라요.',
}

function formatPhone(value) {
  const digits = value.replace(/[\s-]/g, '')
  return /^0\d{8,10}$/.test(digits) ? digits.replace(/^(02|0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3') : value.trim()
}

function clock(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function Field({ label, error, children, ...props }) {
  const { t } = useLanguage()
  const errorId = props.name + '-error'
  return <div className="signup-field">
    <label>{t(label)}<input {...props} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} /></label>
    {children}
    {error && <p className="field-error" id={errorId}>{t(error)}</p>}
  </div>
}

export default function SignupForm({ onLogin, returnTo }) {
  const { t } = useLanguage()
  const form = useRef(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [issued, setIssued] = useState(null)
  const [verified, setVerified] = useState(null)
  const [emailRequired, setEmailRequired] = useState(false)
  const [values, setValues] = useState({ name: '', phoneNumber: '', password: '', passwordCheck: '' })
  const [touched, setTouched] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState('')
  const [now, setNow] = useState(0)

  const ticking = Boolean(issued || verified)
  useEffect(() => {
    if (!ticking) return
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [ticking])

  const verifiedNow = Boolean(verified && now < verified.expiresAt)
  const verificationExpired = Boolean(verified && !verifiedNow)
  const codeLeft = issued ? issued.expiresAt - now : 0
  const resendLeft = issued ? Math.ceil((issued.resendAt - now) / 1000) : 0
  const emailError = verificationExpired ? '인증 후 시간이 오래 지났어요. 이메일 인증을 다시 해 주세요.'
    : issued && codeLeft <= 0 ? '인증번호가 만료됐어요. 재발송을 눌러 새 번호를 받아 주세요.'
      : emailRequired && !verifiedNow ? '이메일 인증을 먼저 완료해 주세요.' : ''
  const canSend = !busy && isEmail(email) && resendLeft <= 0
  const errorOf = (name) => touched[name] ? checks[name](values[name], values) : ''

  function resetEmail(next) {
    setEmail(next)
    setCode('')
    setIssued(null)
    setVerified(null)
    setEmailRequired(false)
  }

  async function sendCode() {
    if (!canSend) return
    setBusy('send')
    setEmailRequired(false)
    setVerified(null)
    if (codeLeft <= 0) setIssued(null)
    try {
      const { expiresInSeconds, resendAfterSeconds } = await sendEmailCode(email)
      const sentAt = Date.now()
      setNow(sentAt)
      setCode('')
      setIssued({ sentAt, expiresAt: sentAt + expiresInSeconds * 1000, resendAt: sentAt + resendAfterSeconds * 1000 })
      toast('인증번호를 보냈어요. 이메일을 확인해 주세요.')
    } catch (error) {
      toast(errorText(error), { error: true })
    } finally {
      setBusy('')
    }
  }

  async function verifyCode() {
    if (busy || code.length !== 6 || codeLeft <= 0) return
    setBusy('verify')
    setEmailRequired(false)
    try {
      const { verificationToken, expiresInSeconds } = await verifyEmailCode(email, code)
      const verifiedAt = Date.now()
      setNow(verifiedAt)
      setVerified({ token: verificationToken, expiresAt: verifiedAt + expiresInSeconds * 1000 })
      setIssued(null)
      toast('이메일 인증이 완료됐어요.')
      form.current?.elements.name.focus()
    } catch (error) {
      toast(errorText(error), { error: true })
    } finally {
      setBusy('')
    }
  }

  // 인증 단계에서 Enter를 누르면 가입 대신 해당 단계만 진행한다.
  function onEnter(event, action) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    action()
  }

  const field = (name) => ({
    name,
    value: values[name],
    error: errorOf(name),
    readOnly: busy === 'signup',
    onChange: (event) => setValues((current) => ({ ...current, [name]: event.target.value })),
    onBlur: () => {
      if (values[name]) setTouched((current) => ({ ...current, [name]: true }))
    },
  })
  const phone = field('phoneNumber')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setTouched({ name: true, phoneNumber: true, password: true, passwordCheck: true })
    const { elements } = event.currentTarget
    if (!verifiedNow) {
      setEmailRequired(true)
      const target = issued ? elements.code : elements.email
      target.focus()
      return
    }
    const invalid = Object.keys(checks).find((name) => checks[name](values[name], values))
    if (invalid) {
      elements[invalid].focus()
      return
    }

    setBusy('signup')
    const { password } = values
    try {
      await signUp({ email, name: values.name.trim(), phoneNumber: formatPhone(values.phoneNumber), password, verificationToken: verified.token })
    } catch (error) {
      toast(errorText(error), { error: true })
      setBusy('')
      return
    }
    // 가입은 끝났으므로 자동 로그인에 실패해도 가입 오류로 보여주지 않고 로그인 화면으로 보낸다.
    try {
      onLogin(await login({ email, password }))
      toast('회원가입이 완료됐어요. 환영합니다!')
      navigate(returnTo, { replace: true })
    } catch {
      toast('회원가입이 완료됐어요. 로그인해 주세요.')
      navigate('/login?' + new URLSearchParams({ returnTo }), { replace: true })
    }
  }

  return <form className="signup-form" ref={form} onSubmit={submit} noValidate>
    <fieldset>
      <legend>{t('이메일 인증')}</legend>
      <div className="input-row">
        <label><span className="sr-only">{t('이메일')}</span><input type="email" name="email" value={email} placeholder="name@example.com" readOnly={Boolean(busy) || verifiedNow}
          maxLength={100} autoComplete="email" onChange={(event) => resetEmail(event.target.value)} onKeyDown={(event) => onEnter(event, () => { if (!verifiedNow) sendCode() })} /></label>
        {verifiedNow ? <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => resetEmail('')}>{t('이메일 변경')}</button>
          : <button type="button" className="button secondary" disabled={!canSend} onClick={sendCode}>
            {busy === 'send' ? t('보내는 중…') : resendLeft > 0 ? t('재발송 ({seconds}초)', { seconds: resendLeft }) : t(issued ? '재발송' : '인증번호 받기')}
          </button>}
      </div>
      {issued && <div className="input-row">
        <label className="code-field"><span className="sr-only">{t('인증번호')}</span><input key={issued.sentAt} autoFocus name="code" inputMode="numeric" autoComplete="one-time-code" placeholder={t('숫자 6자리')}
          value={code} readOnly={Boolean(busy)} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(event) => onEnter(event, verifyCode)} />
          <span className={'code-timer' + (codeLeft <= 30_000 ? ' ending' : '')} role="timer" aria-label={t('남은 시간')}>{clock(codeLeft)}</span></label>
        <button type="button" className="button" disabled={Boolean(busy) || code.length !== 6 || codeLeft <= 0} onClick={verifyCode}>{t(busy === 'verify' ? '확인 중…' : '확인')}</button>
      </div>}
      {verifiedNow && <p className="verified-mark"><Icon name="check" size={17} />{t('인증 완료')}</p>}
      {emailError && <p className="field-error" role="alert">{t(emailError)}</p>}
      {issued && codeLeft > 0 && <p className="field-help">{t('메일이 보이지 않으면 스팸함도 확인해 주세요.')}</p>}
    </fieldset>

    <fieldset>
      <legend>{t('회원 정보')}</legend>
      <Field label="이름" {...field('name')} maxLength={100} autoComplete="name" />
      <Field label="전화번호" {...phone} type="tel" maxLength={20} autoComplete="tel" placeholder="010-1234-5678" onBlur={() => {
        setValues((current) => ({ ...current, phoneNumber: formatPhone(current.phoneNumber) }))
        phone.onBlur()
      }} />
    </fieldset>

    <fieldset>
      <legend>{t('비밀번호 설정')}</legend>
      <Field label="비밀번호" {...field('password')} type={showPassword ? 'text' : 'password'} autoComplete="new-password">
        <ul className="password-rules">{passwordRules.map(({ label, test }) => {
          const met = test(values.password)
          return <li key={label} className={met ? 'met' : undefined}>{met ? <Icon name="check" size={14} /> : <span className="rule-dot" />}{t(label)}<span className="sr-only">{t(met ? '충족' : '미충족')}</span></li>
        })}</ul>
      </Field>
      <Field label="비밀번호 확인" {...field('passwordCheck')} type={showPassword ? 'text' : 'password'} autoComplete="new-password" />
      <label className="checkbox"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />{t('비밀번호 표시')}</label>
    </fieldset>

    <button type="submit" className="button full" disabled={Boolean(busy)}>{t(busy === 'signup' ? '가입하는 중…' : '가입하기')}</button>
  </form>
}
