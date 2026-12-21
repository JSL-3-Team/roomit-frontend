import { useSyncExternalStore } from 'react'
import messages from './messages'

export const languages = {
  ko: { name: '한국어', locale: 'ko-KR' },
  ja: { name: '日本語', locale: 'ja-JP' },
  en: { name: 'English', locale: 'en-US' },
}

const storageKey = 'roomit-language'
const listeners = new Set()
const localeData = Object.fromEntries(Object.entries(languages).map(([language, { locale }]) => [
  language, { language, locale, t: (text, values) => translate(language, text, values) },
]))

function readLanguage() {
  try {
    const saved = window.localStorage.getItem(storageKey)
    if (Object.hasOwn(languages, saved)) return saved
  } catch {
    // The selector still works for this tab when storage is unavailable.
  }
  return 'ko'
}

let currentLanguage = readLanguage()

function applyDocumentLanguage(language) {
  document.documentElement.lang = language
  document.title = translate(language, '룸잇 · 공간 대여와 예약')
}

export function translate(language, text, values) {
  const translations = Object.hasOwn(messages, text) ? messages[text] : undefined
  const message = (language === 'ja' ? translations?.[0] : language === 'en' ? translations?.[1] : undefined) ?? text
  return values ? message.replace(/\{(\w+)\}/g, (placeholder, name) => values[name] ?? placeholder) : message
}

export function setLanguage(language) {
  if (!Object.hasOwn(languages, language) || currentLanguage === language) return
  currentLanguage = language
  applyDocumentLanguage(language)
  try {
    window.localStorage.setItem(storageKey, language)
  } catch {
    // A storage restriction does not prevent changing the current language.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useLanguage() {
  return localeData[useSyncExternalStore(subscribe, () => currentLanguage, () => 'ko')]
}

if (typeof document !== 'undefined') applyDocumentLanguage(currentLanguage)
