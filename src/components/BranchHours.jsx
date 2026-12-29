import { useState } from 'react'
import { saveOperatingHours } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { weekdays } from '../lib/branchAdmin'
import { toast } from '../lib/toast'
import { Notice } from './ui'

// 자정 마감은 24:00으로 보여주고, 서버와 정한 대로 23:59:59로 저장한다.
const midnightClose = '23:59:59'
const hourTimes = Array.from({ length: 25 }, (_, index) => String(index).padStart(2, '0') + ':00')

function HourSelect({ label, value, options, onChange }) {
  // 1시간 단위가 아닌 기존 값도 바꾸기 전까지는 그대로 보여준다.
  const times = options.includes(value) ? options : [...options, value].sort()
  return <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
    {times.map((time) => <option key={time} value={time}>{time}</option>)}
  </select>
}

const unset = { state: '', openTime: '', closeTime: '' }

function toDraft(item) {
  if (!item) return unset
  return { state: item.closed ? 'closed' : 'open', openTime: item.openTime?.slice(0, 5) ?? '', closeTime: item.closeTime === midnightClose ? '24:00' : item.closeTime?.slice(0, 5) ?? '' }
}

function sameHours(first, second) {
  return first.state === second.state && (first.state !== 'open' ||
    (first.openTime === second.openTime && first.closeTime === second.closeTime))
}

export default function BranchHours({ branchId, auth, setup }) {
  const { t } = useLanguage()
  const { hours = {}, saveHours } = setup
  const [drafts, setDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const rows = weekdays.map((name, index) => {
    const day = index + 1
    const saved = toDraft(hours[day])
    const value = drafts[day] ?? saved
    return { day, name, value, changed: !sameHours(value, saved) }
  })
  const changes = rows.filter((row) => row.changed)

  function change(day, value) {
    setFeedback(null)
    setDrafts((previous) => ({ ...previous, [day]: value }))
  }

  function applyToAll(value) {
    setFeedback(null)
    setDrafts(Object.fromEntries(weekdays.map((_, index) => [index + 1, value])))
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || !changes.length) return
    const invalid = changes.find(({ value }) => value.state === 'open' && !(value.openTime && value.closeTime && value.openTime < value.closeTime))
    if (invalid) {
      setFeedback({ text: t('{day}의 종료 시간은 시작 시간보다 늦어야 해요.', { day: t(invalid.name) }), error: true })
      return
    }
    setBusy(true)
    setFeedback(null)
    let current
    try {
      // 서버가 요일별로 저장하므로 저장된 요일만 바로 반영하고, 실패하면 나머지 입력은 남겨둔다.
      for (current of changes) {
        const { day, value } = current
        const closed = value.state === 'closed'
        const saved = await saveOperatingHours(branchId, {
          dayOfWeek: day, openTime: closed ? null : value.openTime, closeTime: closed ? null : value.closeTime === '24:00' ? midnightClose : value.closeTime, closed,
        }, auth.accessToken)
        saveHours(saved)
        setDrafts((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== String(day))))
      }
      toast('운영시간을 저장했어요.')
    } catch (error) {
      setFeedback({ text: t(current.name) + ': ' + t(error.message), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <section className="console-panel">
    <div className="console-panel-head"><div><h2>{t('운영시간')}</h2><p>{t('1시간 단위로 설정해요. 운영시간이 없는 요일에는 예약을 받을 수 없어요.')}</p></div></div>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <ul className="hours-list">{rows.map(({ day, name, value, changed }) => <li key={day} data-changed={changed || undefined}>
          <strong>{t(name)}</strong>
          <select aria-label={t('{day} 영업 여부', { day: t(name) })} value={value.state} onChange={(event) => {
            const state = event.target.value
            change(day, { state, openTime: value.openTime || '09:00', closeTime: value.closeTime || '18:00' })
          }}>
            {!value.state && <option value="">{t('미설정')}</option>}
            <option value="open">{t('영업')}</option>
            <option value="closed">{t('휴무')}</option>
          </select>
          {value.state === 'open' && <span className="hours-range">
            <HourSelect label={t('{day} 시작 시간', { day: t(name) })} value={value.openTime} options={hourTimes.slice(0, -1)}
              onChange={(openTime) => change(day, { ...value, openTime,
                closeTime: value.closeTime > openTime ? value.closeTime : hourTimes.find((time) => time > openTime) })} />
            <span aria-hidden="true">–</span>
            <HourSelect label={t('{day} 종료 시간', { day: t(name) })} value={value.closeTime} options={hourTimes.filter((time) => time > value.openTime)}
              onChange={(closeTime) => change(day, { ...value, closeTime })} />
          </span>}
          {value.state && <button type="button" className="console-link" aria-label={t('{day} 설정을 모든 요일에 적용', { day: t(name) })} onClick={() => applyToAll(value)}>{t('모든 요일에 적용')}</button>}
        </li>)}</ul>
      </fieldset>
      {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
      <div className="console-save">
        <span>{changes.length > 0 && t('저장하지 않은 요일 {count}개', { count: changes.length })}</span>
        <button type="button" className="button secondary" disabled={busy || !changes.length} onClick={() => { setDrafts({}); setFeedback(null) }}>{t('되돌리기')}</button>
        <button type="submit" className="button" disabled={busy || !changes.length}>{busy ? t('저장 중…') : t('저장')}</button>
      </div>
    </form>
  </section>
}
