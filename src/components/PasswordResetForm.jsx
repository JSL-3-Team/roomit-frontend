import { useState } from 'react'
import { resetPassword } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { Link, Notice } from './ui'

// 서버는 가입 여부가 드러나지 않도록 회원 정보가 달라도 같은 응답을 준다. 화면도 메일을 보냈다고 단정하지 않는다.
export default function PasswordResetForm({ loginPath }) {
  const { t } = useLanguage()
  const [values, setValues] = useState({ email: '', name: '' })
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const field = (name) => ({
    name, value: values[name], required: true, maxLength: 100, readOnly: busy,
    onChange: (event) => setValues((previous) => ({ ...previous, [name]: event.target.value })),
  })

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const email = values.email.trim()
    const name = values.name.trim()
    if (!name) {
      setError('이름을 입력해 주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await resetPassword({ email, name })
      setSent(true)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  if (sent) return <div className="password-reset-sent">
    <Notice>{t('입력한 정보가 회원 정보와 일치하면 {email}로 임시 비밀번호를 보내드려요.', { email: values.email.trim() })}</Notice>
    <p className="muted">{t('메일이 보이지 않으면 스팸함도 확인해 주세요.')} {t('로그인한 뒤에는 마이페이지에서 새 비밀번호로 바꿔 주세요.')}</p>
    <Link to={loginPath} className="button full">{t('로그인하기')}</Link>
    <button type="button" className="button secondary full" onClick={() => setSent(false)}>{t('다시 입력하기')}</button>
  </div>

  return <form onSubmit={submit} aria-busy={busy}>
    <p className="muted">{t('가입한 이메일과 이름을 입력하면 임시 비밀번호를 메일로 보내드려요.')}</p>
    <label>{t('이메일')}<input {...field('email')} type="email" autoComplete="username" /></label>
    <label>{t('이름')}<input {...field('name')} autoComplete="name" /></label>
    {error && <Notice error>{error}</Notice>}
    <button type="submit" className="button full" disabled={busy}>{t(busy ? '보내는 중…' : '임시 비밀번호 받기')}</button>
    <p className="auth-switch"><Link to={loginPath}>{t('로그인으로 돌아가기')}</Link></p>
  </form>
}
