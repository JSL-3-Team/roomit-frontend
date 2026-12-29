import { useEffect } from 'react'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'

// 이 화면에 머물 수 없을 때 이유를 토스트로 알리고 다른 화면으로 보낸다.
export default function Redirect({ to, message, error = false }) {
  useEffect(() => {
    if (message) toast(message, { error })
    navigate(to, { replace: true })
  }, [to, message, error])
  return null
}
