const storageKey = 'roomit-auth-v1'
const listeners = new Set()

function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey))
    if (saved?.accessToken && saved.name && Number.isFinite(saved.expiresAt)) return saved
  } catch {
    return null
  }
  return null
}

let session = readSession()
let credentials = session

export function getMemberSession() {
  return session
}

export function subscribeToMemberSession(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setMemberSession(next) {
  if (next) sessionStorage.setItem(storageKey, JSON.stringify(next))
  else sessionStorage.removeItem(storageKey)
  session = next
  credentials = next
  for (const listener of listeners) listener()
}

export function getSessionCredentials(current) {
  return current === session ? credentials : null
}

export function updateSessionCredentials(current, accessToken, expiresAt) {
  if (session !== current) return null

  // Keep the session snapshot stable so token rotation leaves mounted forms and requests intact.
  const next = { ...current, accessToken, expiresAt }
  sessionStorage.setItem(storageKey, JSON.stringify(next))
  credentials = next
  return next
}
