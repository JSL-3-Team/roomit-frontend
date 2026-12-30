import { useLanguage } from '../i18n/language'
import { useEffect, useRef, useState } from 'react'
import { createReservation, getAvailability } from '../api/roomit'
import { navigate } from '../lib/navigation'
import { currentTimestamp, lastBookingDate, slotAt, slotLabel, today, won } from '../lib/format'
import { bookingTimes, hour, isBookingAvailable } from '../lib/booking'
import { Link, Notice } from './ui'

// 결제 대기 예약이 너무 많을 때의 서버 메시지. 응답에 별도 코드가 없어 메시지로 구분한다.
const pendingLimitMessage = '결제 대기 중인 예약은 3개까지만 가능합니다.'

const isBookingDate = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') && date >= today() && date <= lastBookingDate()

export default function BookingPanel({ branch, rooms, room, onSelectRoom, initialDate, auth }) {
  const { locale, t } = useLanguage()
  const [date, setDate] = useState(() => isBookingDate(initialDate) ? initialDate : today())
  const [range, setRange] = useState(null)
  const [people, setPeople] = useState(1)
  const [memo, setMemo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [availability, setAvailability] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [shownRoomId, setShownRoomId] = useState(room.id)
  // 공간 목록이나 아래 선택 상자에서 공간을 바꾸면 이전 공간에 맞춘 선택을 비운다.
  if (shownRoomId !== room.id) {
    setShownRoomId(room.id)
    setPeople(1)
    setRange(null)
    setError('')
  }
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])
  const locked = useRef(false)
  const availabilityKey = [room.id, date, refresh].join('/')
  const current = availability?.key === availabilityKey ? availability : null
  const hoursForDate = current?.data ?? null
  const occupied = current?.data?.occupied ?? []
  const awaitingEnd = range !== null && range.end === null
  const complete = range !== null && range.end !== null
  const hours = complete ? (range.end - range.start) / hour : 0
  const canReserve = Boolean(auth.accessToken && auth.memberId)

  useEffect(() => {
    if (!date) return
    const controller = new AbortController()
    getAvailability(room.id, date, controller.signal).then((data) => {
      if (!controller.signal.aborted) setAvailability({ key: availabilityKey, data })
    }).catch((failure) => {
      if (!controller.signal.aborted) setAvailability({ key: availabilityKey, error: failure.message })
    })
    return () => controller.abort()
  }, [room.id, date, availabilityKey])

  function available(start, end, currentTime = now) {
    return isBookingDate(date) && isBookingAvailable({ date, start, end, now: currentTime, occupied, hours: hoursForDate })
  }

  function clearSelection() {
    setRange(null)
    setError('')
  }

  async function reserve(event) {
    event.preventDefault()
    if (locked.current || !canReserve || !Number.isInteger(people) || people < 1 || people > room.capacity) return
    const requestedAt = currentTimestamp()
    if (!complete || !available(range.start, range.end, requestedAt)) {
      setError('예약할 수 있는 시작 시각과 종료 시각을 선택해 주세요.')
      return
    }
    locked.current = true
    setBusy(true)
    setError('')
    const request = {
      spaceId: room.id, startAt: slotAt(date, range.start), endAt: slotAt(date, range.end),
      headcount: people, memo: memo.trim(),
    }
    try {
      const record = await createReservation(request, auth.accessToken)
      if (!record?.id || record.status !== 'PENDING_PAYMENT') throw new Error('예약 결과를 확인할 수 없어요. 예약 내역을 확인해 주세요.')
      navigate('/payments/checkout?reservationId=' + encodeURIComponent(record.id))
    } catch (failure) {
      if (failure.status === 409 && failure.message !== pendingLimitMessage) {
        setRange(null)
        setRefresh((value) => value + 1)
      }
      setError(failure.message)
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  return <form className="panel booking" onSubmit={reserve}>
    <h2 className="sr-only">{t('공간 예약')}</h2>
    <p className="booking-price"><strong>{won(room.price, locale)}</strong> / {t('시간')}</p>
    <label>{t('공간 선택')}<select value={room.id} onChange={(event) => onSelectRoom(Number(event.target.value))}>
      {rooms.map((option) => <option key={option.id} value={option.id}>{option.name} · {t('최대 {count}명', { count: option.capacity })}</option>)}
    </select></label>
    <div className="field-pair">
      <label>{t('이용 날짜')}<input type="date" min={today()} max={lastBookingDate()} value={date} required onChange={(event) => { setDate(event.target.value); clearSelection() }} /></label>
      <label>{t('이용 인원')}{room.capacity > 30 ? <input type="number" min={1} max={room.capacity} value={people || ''} required onChange={(event) => setPeople(Number(event.target.value))} />
        : <select value={people} onChange={(event) => setPeople(Number(event.target.value))}>{Array.from({ length: room.capacity }, (_, index) => <option key={index} value={index + 1}>{t('{count}명', { count: index + 1 })}</option>)}</select>}</label>
    </div>
    <p className="booking-period">{t('예약은 오늘부터 4주 이내만 가능해요.')}</p>
    <fieldset disabled={busy} aria-describedby="booking-time-help"><legend>{t('이용 시간')} <small>{t('1시간 단위')}</small></legend>
      <div className="booking-time-help">
        <small id="booking-time-help">{awaitingEnd ? t('종료 시각을 선택해 주세요.') : t('시작 시각과 종료 시각을 차례로 선택해 주세요.')}</small>
        {range && <button type="button" className="clear-time" onClick={clearSelection}>{t('선택 초기화')}</button>}
      </div>
      {date && !current && <Notice>{t('예약 가능 시간을 불러오는 중이에요.')}</Notice>}
      {current?.error && <><Notice error>{current.error}</Notice><button type="button" className="button secondary small" onClick={() => setRefresh((value) => value + 1)}>{t('다시 조회')}</button></>}
      {hoursForDate?.closed && <Notice>{t('이 날은 휴무예요.')}</Notice>}
      <div className="slot-grid">{bookingTimes(hoursForDate).map((minutes) => {
        // 시작과 종료 사이를 한 번에 강조하고, 중간에 다른 예약이 있으면 종료 시각을 막는다.
        const selected = range !== null && minutes >= range.start && minutes <= (range.end ?? range.start)
        const enabled = awaitingEnd ? minutes === range.start || available(range.start, minutes) : available(minutes, minutes + hour)
        return <button type="button" className={selected ? 'chosen' : ''} key={minutes} disabled={!enabled}
          aria-pressed={selected} onClick={() => {
            if (awaitingEnd && minutes === range.start) {
              clearSelection()
              return
            }
            setRange(awaitingEnd ? { start: range.start, end: minutes } : { start: minutes, end: null })
            setError('')
          }}>{slotLabel(minutes)}</button>
      })}</div>
    </fieldset>
    {range && <Notice>{complete ? slotLabel(range.start) + '–' + slotLabel(range.end) + ' · ' + t('{hours}시간', { hours }) : t('{time} 시작', { time: slotLabel(range.start) })}</Notice>}
    <label className="booking-memo">{t('요청 사항 (선택)')}<textarea value={memo} maxLength={255} rows={2} placeholder={t('지점에 전달할 내용을 적어 주세요.')}
      onChange={(event) => setMemo(event.target.value)} /></label>
    {complete && <dl className="booking-total">
      <div><dt>{won(room.price, locale)} × {t('{hours}시간', { hours })}</dt><dd>{won(room.price * hours, locale)}</dd></div>
      <div className="total"><dt>{t('결제할 금액')}</dt><dd>{won(room.price * hours, locale)}</dd></div>
    </dl>}
    {error && <Notice error>{error}</Notice>}
    {error === pendingLimitMessage && <Link to="/mypage/reservations" className="button secondary full">{t('결제 대기 예약 보기')}</Link>}
    {canReserve ? <button className="button full" type="submit" disabled={busy || !complete || !available(range.start, range.end)}>{busy ? t('예약하는 중…') : t('예약하고 결제하기')}</button>
      : <Link to={'/login?' + new URLSearchParams({ returnTo: '/branches/' + branch.id + '?' + new URLSearchParams({ date }) })} className="button full">{t('로그인하고 예약하기')}</Link>}
    <p className="fine-print">{t('이용 시작 24시간 전까지 전액 환불돼요.')}</p>
  </form>
}
