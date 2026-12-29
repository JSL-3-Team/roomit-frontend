import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n/language'
import { dismissToast, useToasts } from '../lib/toast'
import { Icon } from './ui'

function Toast({ id, text, error }) {
  const { t } = useLanguage()
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const timer = window.setTimeout(() => dismissToast(id), error ? 8_000 : 4_000)
    return () => window.clearTimeout(timer)
  }, [id, error, paused])

  return <div className={'toast' + (error ? ' error' : '')} role={error ? 'alert' : undefined}
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    <div className="toast-icon"><Icon name={error ? 'alert' : 'check'} /></div>
    <span>{t(text)}</span>
    <button type="button" aria-label={t('닫기')} onClick={() => dismissToast(id)}>×</button>
  </div>
}

export default function Toasts() {
  const toasts = useToasts()
  return <div className="toasts" role="status">{toasts.map((item) => <Toast key={item.id} {...item} />)}</div>
}
