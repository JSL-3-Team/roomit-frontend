import { useEffect, useRef, useState } from 'react'
import { createReservation, getAvailability } from '../api/roomit'
import { findReservation, saveReservation } from '../lib/sessionData'
import { navigate } from '../lib/navigation'
import { currentTimestamp, slotAt, slotLabel, today, won } from '../lib/format'
import { bookingTimes, hour, isBookingAvailable } from '../lib/booking'
import { Link, Notice } from './ui'

export default function BookingPanel({ branch, initialDate, auth }) {
  const [roomIndex, setRoomIndex] = useState(0)
  const [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(initialDate ?? '') && initialDate >= today() ? initialDate : today())
  const [range, setRange] = useState(null)
  const [people, setPeople] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [availability, setAvailability] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])
  const locked = useRef(false)
  const room = branch.rooms[roomIndex]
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
    return isBookingAvailable({ date, start, end, now: currentTime, occupied, hours: hoursForDate })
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
      headcount: people, memo: '',
    }
    try {
      const record = await createReservation(request, auth.accessToken)
      if (!record?.id || findReservation(record.id)) throw new Error('새 예약을 확인할 수 없어요.')
      saveReservation({ ...record, memberId: auth.memberId, branchId: branch.id, branchName: branch.name, image: branch.image, roomName: room.name })
      navigate('/payments/checkout?reservationId=' + encodeURIComponent(record.id))
    } catch (failure) {
      if (failure.status === 409) {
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
    <h2>예약하기</h2>
    <label>공간 선택<select value={roomIndex} onChange={(event) => { setRoomIndex(Number(event.target.value)); setPeople(1); clearSelection() }}>
      {branch.rooms.map((option, index) => <option key={option.id} value={index}>{option.name} · 최대 {option.capacity}명</option>)}
    </select></label>
    <div className="field-pair">
      <label>이용 날짜<input type="date" min={today()} value={date} required onChange={(event) => { setDate(event.target.value); clearSelection() }} /></label>
      <label>이용 인원{room.capacity > 30 ? <input type="number" min={1} max={room.capacity} value={people || ''} required onChange={(event) => setPeople(Number(event.target.value))} />
        : <select value={people} onChange={(event) => setPeople(Number(event.target.value))}>{Array.from({ length: room.capacity }, (_, index) => <option key={index} value={index + 1}>{index + 1}명</option>)}</select>}</label>
    </div>
    <fieldset disabled={busy} aria-describedby="booking-time-help"><legend>이용 시간 <small>1시간 단위</small></legend>
      <div className="booking-time-help">
        <small id="booking-time-help">{awaitingEnd ? '종료 시각을 선택해 주세요.' : '시작 시각과 종료 시각을 차례로 선택해 주세요.'}</small>
        {range && <button type="button" className="clear-time" onClick={clearSelection}>선택 초기화</button>}
      </div>
      {date && !current && <Notice>예약 가능 시간을 불러오는 중이에요.</Notice>}
      {current?.error && <><Notice error>{current.error}</Notice><button type="button" className="button secondary small" onClick={() => setRefresh((value) => value + 1)}>다시 조회</button></>}
      {hoursForDate?.closed && <Notice>이 날은 휴무예요.</Notice>}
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
    {range && <Notice>{complete ? slotLabel(range.start) + '–' + slotLabel(range.end) + ' · ' + hours + '시간' : slotLabel(range.start) + ' 시작'}</Notice>}
    <div className="amount-row"><strong>시간당 요금</strong><strong>{won(room.price)}</strong></div>
    {error && <Notice error>{error}</Notice>}
    {canReserve ? <button className="button full" type="submit" disabled={busy || !complete || !available(range.start, range.end)}>{busy ? '예약을 요청하는 중…' : '예약하기'}</button>
      : <Link to={'/login?' + new URLSearchParams({ returnTo: '/branches/' + branch.id + '?' + new URLSearchParams({ date }) })} className="button full">로그인하고 예약하기</Link>}
  </form>
}
