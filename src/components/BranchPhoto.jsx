import { useLanguage } from '../i18n/language'
import { useState } from 'react'

const fallbackPhoto = import.meta.env.BASE_URL + 'images/gallery-hall.jpg'

export default function BranchPhoto({ src, alt = '', className, loading }) {
  const { t } = useLanguage()
  const [failedSrc, setFailedSrc] = useState(null)
  const showFallback = !src || src === failedSrc || src === fallbackPhoto

  return <img
    src={showFallback ? fallbackPhoto : src}
    alt={showFallback && alt ? t('공간 예시 사진') : alt}
    className={className}
    loading={loading}
    onError={showFallback ? undefined : () => setFailedSrc(src)}
  />
}
