import { useSyncExternalStore } from 'react'

const storage = window.sessionStorage
const storageKey = 'roomit-api-reservations-v1'
const updated = 'roomit:reservations'

function subscribe(listener) {
  window.addEventListener(updated, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(updated, listener)
    window.removeEventListener('storage', listener)
  }
}

function snapshot() {
  return storage.getItem(storageKey) ?? '{}'
}

export function useReservations(memberId) {
  const raw = useSyncExternalStore(subscribe, snapshot)
  const reservations = JSON.parse(raw)
  if (memberId == null) return {}
  return Object.fromEntries(Object.entries(reservations).filter(([, reservation]) =>
    String(reservation.memberId) === String(memberId)))
}

export function findReservation(id) {
  return JSON.parse(snapshot())[id]
}

// 토스 결제 화면에서 돌아올 때 주문을 찾을 수 있도록 서버 응답을 현재 탭에 보관한다.
export function saveReservation(reservation) {
  const records = JSON.parse(snapshot())
  records[reservation.id] = reservation
  storage.setItem(storageKey, JSON.stringify(records))
  window.dispatchEvent(new Event(updated))
}
