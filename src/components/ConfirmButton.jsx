import { useId, useRef, useState } from 'react'
import { useLanguage } from '../i18n/language'
import { Notice } from './ui'

// 되돌리기 어려운 작업을 한 번 더 확인한다. reasonLabel을 넘기면 사유를 입력받아 action에 전달한다.
export default function ConfirmButton({ label, ariaLabel, title = label, description, reasonLabel, danger = true, className = 'button small', disabled, action }) {
  const { t } = useLanguage()
  const id = useId()
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tone = danger ? ' danger' : ''

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const reason = reasonLabel && new FormData(event.currentTarget).get('reason').trim()
    if (reasonLabel && !reason) {
      setError('사유를 입력해 주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await action(reason)
      dialog.current?.close()
    } catch (failure) {
      setError(failure instanceof TypeError ? '처리 결과를 확인할 수 없어요. 새로고침해서 확인해 주세요.' : failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button type="button" className={className + tone} aria-label={ariaLabel} disabled={disabled} onClick={() => {
      setError('')
      dialog.current.querySelector('form').reset()
      dialog.current.showModal()
    }}>{t(label)}</button>
    <dialog className="account-dialog confirm-dialog" ref={dialog} aria-labelledby={id + '-title'} aria-describedby={id + '-description'}
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <form onSubmit={submit} aria-busy={busy}>
        <h2 id={id + '-title'}>{t(title)}</h2>
        <p id={id + '-description'}>{description}</p>
        {reasonLabel && <label>{t(reasonLabel)}<textarea name="reason" required maxLength={500} rows={3} readOnly={busy} /></label>}
        {error && <Notice error>{error}</Notice>}
        <div className="action-row">
          <button type="button" className="button secondary" disabled={busy} onClick={() => dialog.current.close()}>{t('돌아가기')}</button>
          <button type="submit" className={'button' + tone} disabled={busy}>{t(busy ? '처리 중…' : label)}</button>
        </div>
      </form>
    </dialog>
  </>
}
