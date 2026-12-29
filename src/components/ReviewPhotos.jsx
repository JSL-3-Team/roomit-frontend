import { useState } from 'react'
import { useLanguage } from '../i18n/language'
import PhotoViewer from './PhotoViewer'

export default function ReviewPhotos({ photos }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(null)
  if (!photos?.length) return null
  return <>
    <ul className="review-photos" aria-label={t('리뷰 사진')}>
      {photos.map((url, index) => <li key={url}>
        <button type="button" onClick={() => setOpen(index)}><img src={url} alt={t('리뷰 사진 {number}', { number: index + 1 })} loading="lazy" /></button>
      </li>)}
    </ul>
    {open !== null && <PhotoViewer photos={photos} start={open} title={t('리뷰 사진')} onClose={() => setOpen(null)} />}
  </>
}
