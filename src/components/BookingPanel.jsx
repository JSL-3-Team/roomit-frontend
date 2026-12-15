import { useEffect, useRef, useState } from 'react'
import { createReservation } from '../api/roomit'
import { demoMode, findReservation, saveReservation, useReservations } from '../lib/sessionData'
import { navigate } from '../lib/navigation'
import { currentTimestamp, slotAt, slotLabel, today, won } from '../lib/format'
import { bookingTimes, hour, isBookingAvailable } from '../lib/booking'
import { Notice } from './ui'

export default function BookingPanel({ branch, initialDate }) {
  const [roomIndex, setRoomIndex] = useState(0)
  const [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(initialDate ?? '') && initialDate >= today() ? initialDate : today())
  const [range, setRange] = useState(null)
  const [people, setPeople] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])
  const locked = useRef(false)
  const reservations = useReservations()
  const room = branch.rooms[roomIndex]
  const occupied = demoMode ? Object.values(reservations).filter((item) => item.spaceId === room.id) : []
  const awaitingEnd = range !== null && range.end === null
  const complete = range !== null && range.end !== null
  const hours = complete ? (range.end - range.start) / hour : 0

  function available(start, end, currentTime = now) {
    return isBookingAvailable({ date, start, end, now: currentTime, occupied })
  }

  function clearSelection() {
    setRange(null)
    setError('')
  }

  async function reserve(event) {
    event.preventDefault()
    if (locked.current) return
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
      const record = demoMode ? {
        ...request, id: crypto.randomUUID(), status: 'PENDING_PAYMENT', totalPrice: room.price * hours,
        expiresAt: new Date(requestedAt + 10 * 60_000).toISOString(),
      } : await createReservation(request)
      if (!record?.id || findReservation(record.id)) throw new Error('새 예약을 확인할 수 없어요.')
      saveReservation({ ...record, branchId: branch.id, branchName: branch.name, image: branch.image, roomName: room.name })
      navigate('/payments/checkout?reservationId=' + encodeURIComponent(record.id))
    } catch (failure) {
      setError(failure.status === 409 ? '이미 예약된 시간이에요. 다른 시간을 골라 주세요.' : failure.message)
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  return <form className="panel booking" onSubmit={reserve}>
    <h2>예약하기</h2>
    {!demoMode && <Notice>백엔드 테스트용 공간이에요. 최종 금액은 예약 응답에서 확인해요.</Notice>}
    <label>공간 선택<select value={roomIndex} onChange={(event) => { setRoomIndex(Number(event.target.value)); setPeople(1); clearSelection() }}>
      {branch.rooms.map((option, index) => <option key={option.id} value={index}>{option.name} · 최대 {option.capacity}명</option>)}
    </select></label>
    <div className="field-pair">
      <label>이용 날짜<input type="date" min={today()} value={date} required onChange={(event) => { setDate(event.target.value); clearSelection() }} /></label>
      <label>이용 인원<select value={people} onChange={(event) => setPeople(Number(event.target.value))}>{Array.from({ length: room.capacity }, (_, index) => <option key={index} value={index + 1}>{index + 1}명</option>)}</select></label>
    </div>
    <fieldset disabled={busy} aria-describedby="booking-time-help"><legend>이용 시간 <small>1시간 단위</small></legend>
      <div className="booking-time-help">
        <small id="booking-time-help">{awaitingEnd ? '종료 시각을 선택해 주세요.' : '시작 시각과 종료 시각을 차례로 선택해 주세요.'}</small>
        {range && <button type="button" className="clear-time" onClick={clearSelection}>선택 초기화</button>}
      </div>
      <div className="slot-grid">{bookingTimes.map((minutes) => {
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
    <div className="amount-row"><strong>예상 결제 금액</strong><strong>{demoMode ? complete ? won(room.price * hours) : '—' : '예약 후 확인'}</strong></div>
    {error && <Notice error>{error}</Notice>}
    <button className="button full" type="submit" disabled={busy || !complete || !available(range.start, range.end)}>{busy ? '예약을 요청하는 중…' : '예약하기'}</button>
    <p className="fine-print">예약 요청 후 10분 이내에 결제해 주세요.</p>
  </form>
}
