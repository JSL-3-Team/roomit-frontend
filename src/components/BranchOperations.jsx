import { useLanguage } from '../i18n/language'
import { useEffect, useState } from 'react'
import { createSpace, getOperatingHours, listSpaces, saveOperatingHours, updateSpace } from '../api/roomit'
import { won } from '../lib/format'
import { Notice } from './ui'

const weekdays = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일']

function SpaceForm({ id, accessToken, space, onSave }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const body = { name: fields.get('name').trim(), capacity: Number(fields.get('capacity')), priceHour: Number(fields.get('priceHour')) }
    setBusy(true)
    setError('')
    try {
      const result = space ? await updateSpace(space.id, { ...body, status: fields.get('status') }, accessToken)
        : await createSpace(id, body, accessToken)
      onSave(result)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>{space ? t('공간 수정') : t('새 공간 등록')}</legend>
      <label>{t('공간 이름')}<input name="name" required maxLength={100} defaultValue={space?.name} /></label>
      <div className="field-pair">
        <label>{t('최대 인원')}<input name="capacity" type="number" min={1} max={2147483647} required defaultValue={space?.capacity} /></label>
        <label>{t('시간당 요금 (원)')}<input name="priceHour" type="number" min={1} max={Number.MAX_SAFE_INTEGER} required defaultValue={space?.priceHour} /></label>
      </div>
      {space && <label>{t('예약 상태')}<select name="status" defaultValue={space.status}>
        <option value="AVAILABLE">{t('예약 받기')}</option><option value="UNAVAILABLE">{t('예약 중단')}</option>
      </select></label>}
      {error && <Notice error>{error}</Notice>}
      <button className="button small" type="submit">{busy ? t('저장 중…') : space ? t('공간 저장') : t('공간 등록')}</button>
    </fieldset>
  </form>
}

function SpaceManager({ id, accessToken }) {
  const { locale, t } = useLanguage()
  const [state, setState] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [formVersion, setFormVersion] = useState(0)
  const [message, setMessage] = useState('')
  const spaces = state?.spaces ?? []
  const selected = spaces.find((space) => space.id === selectedId)

  useEffect(() => {
    const controller = new AbortController()
    listSpaces(id, controller.signal).then((spaces) => {
      if (!controller.signal.aborted) setState({ spaces })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ error: error.message })
    })
    return () => controller.abort()
  }, [id])

  function saved(space) {
    setState((previous) => ({
      spaces: selected ? previous.spaces.map((item) => item.id === space.id ? space : item) : [...previous.spaces, space],
    }))
    setMessage(selected ? '공간을 수정했어요.' : '공간을 등록했어요.')
    setFormVersion((version) => version + 1)
  }

  return <section className="panel">
    <h2>{t('예약 공간')}</h2>
    {!state ? <Notice>{t('공간 목록을 불러오는 중이에요.')}</Notice> : state.error ? <Notice error>{state.error}</Notice> : <>
      {spaces.length > 0 && <ul className="admin-space-list">{spaces.map((space) => <li key={space.id}>
        <div><strong>{space.name}</strong><small>{t('최대 {count}명', { count: space.capacity })} · {t('{amount}/시간', { amount: won(space.priceHour, locale) })} · {space.status === 'AVAILABLE' ? t('예약 가능') : t('예약 중단')}</small></div>
        <button className="button small secondary" type="button" aria-label={t('{name} 수정', { name: space.name })} onClick={() => { setSelectedId(space.id); setMessage('') }}>{t('수정')}</button>
      </li>)}</ul>}
      {selected && <button type="button" className="button small secondary" onClick={() => { setSelectedId(null); setMessage('') }}>{t('새 공간 등록')}</button>}
      {message && <Notice>{message}</Notice>}
      <SpaceForm key={String(selectedId) + '/' + formVersion} id={id} accessToken={accessToken} space={selected} onSave={saved} />
    </>}
  </section>
}

function HoursForm({ id, accessToken, day, hours, onSave }) {
  const { t } = useLanguage()
  const [closed, setClosed] = useState(Boolean(hours?.closed))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const openTime = closed ? null : fields.get('openTime')
    const closeTime = closed ? null : fields.get('closeTime')
    if (!closed && openTime >= closeTime) {
      setError('종료 시간은 시작 시간보다 늦어야 해요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      onSave(await saveOperatingHours(id, { dayOfWeek: day, openTime, closeTime, closed }, accessToken))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <label className="checkbox"><input type="checkbox" checked={closed} onChange={(event) => setClosed(event.target.checked)} /> {t('휴무일')}</label>
      <div className="field-pair">
        <label>{t('시작 시간')}<input type="time" name="openTime" required disabled={closed} defaultValue={hours?.openTime?.slice(0, 5) ?? ''} /></label>
        <label>{t('종료 시간')}<input type="time" name="closeTime" required disabled={closed} defaultValue={hours?.closeTime?.slice(0, 5) ?? ''} /></label>
      </div>
      {error && <Notice error>{error}</Notice>}
      <button type="submit" className="button small">{busy ? t('저장 중…') : t('요일별 운영시간 저장')}</button>
    </fieldset>
  </form>
}

function HoursManager({ id, accessToken }) {
  const { t } = useLanguage()
  const [state, setState] = useState(null)
  const [day, setDay] = useState(1)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getOperatingHours(id, controller.signal).then((hours) => {
      if (!controller.signal.aborted) setState({ hours: Object.fromEntries(hours.map((item) => [item.dayOfWeek, item])) })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ error: error.message })
    })
    return () => controller.abort()
  }, [id])

  return <section className="panel">
    <h2>{t('운영시간')}</h2>
    {!state ? <Notice>{t('운영시간을 불러오는 중이에요.')}</Notice> : state.error ? <Notice error>{state.error}</Notice> : <>
      <label>{t('요일')}<select value={day} onChange={(event) => { setDay(Number(event.target.value)); setMessage('') }}>
        {weekdays.map((name, index) => <option key={name} value={index + 1}>{t(name)}</option>)}
      </select></label>
      {!state.hours[day] && <p className="muted">{t('이 요일에 저장된 운영시간이 없어요.')}</p>}
      {message && <Notice>{t('{day} 운영시간을 저장했어요.', { day: t(message) })}</Notice>}
      <HoursForm key={day} id={id} accessToken={accessToken} day={day} hours={state.hours[day]} onSave={(hours) => {
        setState((previous) => ({ hours: { ...previous.hours, [hours.dayOfWeek]: hours } }))
        setMessage(weekdays[hours.dayOfWeek - 1])
      }} />
    </>}
  </section>
}

export default function BranchOperations({ id, accessToken }) {
  return <div className="admin-operations">
    <SpaceManager id={id} accessToken={accessToken} />
    <HoursManager id={id} accessToken={accessToken} />
  </div>
}
