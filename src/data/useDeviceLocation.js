import { useEffect, useState } from 'react'

const positionOptions = { timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }

function readPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject({ code: 1 })
      return
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      resolve({ latitude: coords.latitude, longitude: coords.longitude })
    }, reject, positionOptions)
  })
}

function positionError(error) {
  return error.code === 1 ? '현재 위치를 사용할 수 없어요. 브라우저의 위치 권한을 확인해 주세요.'
    : '현재 위치를 찾을 수 없어요. 잠시 후 다시 시도해 주세요.'
}

// ask는 사용자가 '내 주변'을 고른 경우다. 이때만 브라우저에 위치 권한을 요청한다.
export default function useDeviceLocation(autoLocate, ask) {
  const [position, setPosition] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')

  useEffect(() => {
    if (!autoLocate || position) return
    let active = true

    async function locateOnLoad() {
      if (!ask) {
        const permission = await navigator.permissions?.query({ name: 'geolocation' })
        if (!active || permission?.state !== 'granted') return
      }
      const coords = await readPosition()
      if (active) setPosition(coords)
    }

    locateOnLoad().catch((error) => { if (active && ask) setLocationError(positionError(error)) })
    return () => { active = false }
  }, [autoLocate, ask, position])

  async function locate() {
    if (locating) return false
    setLocating(true)
    setLocationError('')
    try {
      setPosition(await readPosition())
      return true
    } catch (error) {
      setLocationError(positionError(error))
      return false
    } finally {
      setLocating(false)
    }
  }

  return { position, locating, locationError, locate }
}
