import { useSyncExternalStore } from 'react'

const listeners = new Set()
let toasts = []
let nextId = 0

function update(next) {
  toasts = next
  for (const listener of listeners) listener()
}

export function dismissToast(id) {
  update(toasts.filter((item) => item.id !== id))
}

// 화면 밖에 저장하므로 다른 화면으로 이동해도 알림이 남는다. 같은 알림은 겹쳐 쌓지 않는다.
export function toast(text, { error = false } = {}) {
  update([...toasts.filter((item) => item.text !== text), { id: ++nextId, text, error }].slice(-3))
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts)
