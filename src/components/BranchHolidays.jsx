import { useEffect, useState } from 'react'
import { createHoliday, deleteHoliday, listHolidays } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { dateLabel, today } from '../lib/format'
import { toast } from '../lib/toast'
import { Notice } from './ui'

function oneYearLater(date) {
  const [year, ...rest] = date.split('-')
  return [Number(year) + 1, ...rest].join('-').replace(/-02-29$/, '-02-28')
}

const byDate = (first, second) => first.date.localeCompare(second.date)

export default function BranchHolidays({ branchId, auth }) {
  const { locale, t } = useLanguage()
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [addError, setAddError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const from = today()
    listHolidays(branchId, { from, to: oneYearLater(from) }, controller.signal).then((holidays) => {
      if (!controller.signal.aborted) setState({ holidays })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ error: error.message })
    })
    return () => controller.abort()
  }, [branchId])

  async function run(action, message, showError) {
    if (busy) return
    setBusy(true)
    setAddError('')
    try {
      await action()
      toast(message)
    } catch (error) {
      showError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    run(async () => {
      const saved = await createHoliday(branchId, { date: fields.get('date'), reason: fields.get('reason').trim() || null }, auth.accessToken)
      setState(({ holidays }) => ({ holidays: [...holidays, saved].sort(byDate) }))
      form.reset()
    }, '휴무일을 등록했어요.', setAddError)
  }

  return <section className="console-panel">
    <div className="console-panel-head"><div><h2>{t('휴무일')}</h2><p>{t('공휴일이나 공사처럼 하루만 쉬는 날을 등록해요.')}</p></div></div>
    {!state ? <Notice>{t('휴무일을 불러오는 중이에요.')}</Notice> : state.error ? <Notice error>{state.error}</Notice> : <>
      <form className="holiday-form" onSubmit={add}>
        <label>{t('날짜')}<input type="date" name="date" min={today()} max={oneYearLater(today())} required disabled={busy} /></label>
        <label>{t('사유 (선택)')}<input name="reason" maxLength={255} disabled={busy} /></label>
        <button type="submit" className="button" disabled={busy}>{t('추가')}</button>
      </form>
      {addError && <Notice error>{addError}</Notice>}
      {state.holidays.length ? <ul className="holiday-list">{state.holidays.map((holiday) => <li key={holiday.id}>
        <strong>{dateLabel(holiday.date, locale)}</strong><span>{holiday.reason}</span>
        <button type="button" className="console-link" disabled={busy} aria-label={t('{date} 휴무 삭제', { date: dateLabel(holiday.date, locale) })}
          onClick={() => run(async () => {
            await deleteHoliday(branchId, holiday.id, auth.accessToken)
            setState(({ holidays }) => ({ holidays: holidays.filter((item) => item.id !== holiday.id) }))
          }, '휴무일을 삭제했어요.', (message) => toast(message, { error: true }))}>{t('삭제')}</button>
      </li>)}</ul> : <div className="console-empty"><strong>{t('등록된 휴무일이 없어요.')}</strong></div>}
    </>}
  </section>
}
