import { useSyncExternalStore } from 'react'

export const demoMode = import.meta.env.VITE_ROOMIT_MODE !== 'api'
const storage = demoMode ? window.localStorage : window.sessionStorage
const storageKey = demoMode ? 'roomit-demo-reservations-v1' : 'roomit-api-reservations-v1'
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

export function useReservations() {
  const raw = useSyncExternalStore(subscribe, snapshot)
  return JSON.parse(raw)
}

export function findReservation(id) {
  return JSON.parse(snapshot())[id]
}

// 데모 내역은 브라우저에, 실제 결제 복귀에 필요한 정보는 현재 탭에 보관한다.
export function saveReservation(reservation) {
  const records = JSON.parse(snapshot())
  records[reservation.id] = reservation
  storage.setItem(storageKey, JSON.stringify(records))
  window.dispatchEvent(new Event(updated))
}
