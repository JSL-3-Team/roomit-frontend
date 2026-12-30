import { useState } from 'react'
import { createReview, deleteReviewImage, updateReview, uploadReviewImages } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { maxPhotos, savePhotos } from '../lib/imageFiles'
import { toast } from '../lib/toast'
import BranchImagesField from './BranchImagesField'
import { StarPicker } from './Stars'
import { Notice } from './ui'

// review가 있으면 수정하고, 없으면 reservationId의 예약에 새로 작성한다.
// 저장된 내용은 onSave로 알리고, 사진까지 모두 저장했거나 취소하면 onClose를 부른다.
export default function ReviewForm({ review, reservationId, accessToken, onSave, onClose }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [score, setScore] = useState(review?.score ?? 0)
  const [files, setFiles] = useState([])
  const [removed, setRemoved] = useState([])
  const savedPhotos = (review?.imageUrls ?? []).filter((url) => !removed.includes(url))

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const body = { score, comment: new FormData(event.currentTarget).get('comment').trim() || null }
    setBusy(true)
    setError('')
    try {
      const saved = review ? await updateReview(review.id, body, accessToken)
        : await createReview({ reservationId, ...body }, accessToken)
      const photos = await savePhotos({
        photos: saved.imageUrls ?? [], removed, files,
        remove: (imageId) => deleteReviewImage(saved.id, imageId, accessToken),
        upload: (images) => uploadReviewImages(saved.id, images, accessToken),
      })
      onSave({ ...saved, imageUrls: photos.photos })
      if (photos.error) {
        // 리뷰는 이미 저장됐으므로 폼을 열어 둔 채 사진만 다시 시도하게 한다.
        setRemoved(removed.filter((url) => photos.photos.includes(url)))
        setError(t('리뷰는 저장했지만 사진을 저장하지 못했어요. {reason}', { reason: t(photos.error) }))
        return
      }
      toast(review ? '리뷰를 수정했어요.' : '리뷰를 등록했어요.')
      onClose()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <form className="review-form" onSubmit={submit} aria-busy={busy}>
    <StarPicker value={score} onChange={setScore} disabled={busy} />
    <label>{t('리뷰 내용 (선택)')}
      <textarea name="comment" maxLength={500} defaultValue={review?.comment ?? ''} readOnly={busy} />
      <small>{t('최대 500자')}</small>
    </label>
    <fieldset className="review-photo-field" disabled={busy}>
      <legend>{t('리뷰 사진 (선택)')} <small>{t('최대 {count}장, 한 장에 5MB', { count: maxPhotos })}</small></legend>
      <BranchImagesField label={t('리뷰 사진')} files={files} onChange={setFiles} savedPhotos={savedPhotos}
        onRemoveSaved={(url) => setRemoved((previous) => [...previous, url])}
        showCover={false} />
    </fieldset>
    {error && <Notice error>{error}</Notice>}
    <div className="action-row">
      <button type="button" className="button small secondary" disabled={busy} onClick={onClose}>{t('취소')}</button>
      <button type="submit" className="button small" disabled={busy}>{t(busy ? '저장 중…' : '저장')}</button>
    </div>
  </form>
}
