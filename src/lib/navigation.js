import { useSyncExternalStore } from 'react'

const eventName = 'roomit:navigate'

function subscribe(listener) {
  window.addEventListener('popstate', listener)
  window.addEventListener(eventName, listener)
  return () => {
    window.removeEventListener('popstate', listener)
    window.removeEventListener(eventName, listener)
  }
}

function readLocation() {
  return window.location.pathname + window.location.search
}

// 내부 링크에서는 React를 다시 시작하지 않고 URL과 화면을 함께 변경한다.
export function navigate(path, { replace = false, scroll = true } = {}) {
  if (readLocation() === path) return
  window.history[replace ? 'replaceState' : 'pushState'](null, '', path)
  window.dispatchEvent(new Event(eventName))
  if (scroll) window.scrollTo(0, 0)
}

export function useLocation() {
  const url = new URL(useSyncExternalStore(subscribe, readLocation), window.location.origin)
  return { path: url.pathname, params: url.searchParams }
}
