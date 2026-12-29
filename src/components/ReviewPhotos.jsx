import { useLanguage } from '../i18n/language'

export default function ReviewPhotos({ photos }) {
  const { t } = useLanguage()
  if (!photos?.length) return null
  return <ul className="review-photos" aria-label={t('리뷰 사진')}>
    {photos.map((url, index) => <li key={url}>
      <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={t('리뷰 사진 {number}', { number: index + 1 })} loading="lazy" /></a>
    </li>)}
  </ul>
}
