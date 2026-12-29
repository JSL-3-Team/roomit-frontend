import { useEffect, useState } from 'react'
import { createReview, deleteReview, deleteReviewImage, findReservationReview, updateReview, uploadReviewImages } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { reviewPeriod } from '../lib/booking'
import { dateLabel } from '../lib/format'
import { maxPhotos, savePhotos } from '../lib/imageFiles'
import { toast } from '../lib/toast'
import BranchImagesField from './BranchImagesField'
import ReviewComments from './ReviewComments'
import ReviewPhotos from './ReviewPhotos'
import { Link, Notice } from './ui'
import './Reviews.css'

export default function ReservationReview({ booking, accessToken, now }) {
  const { locale, t } = useLanguage()
  const { id, endAt } = booking
  const [result, setResult] = useState(null)
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [files, setFiles] = useState([])
  const [removed, setRemoved] = useState([])
  const review = result?.review
  const savedPhotos = (review?.imageUrls ?? []).filter((url) => !removed.includes(url))
  const canCreate = now <= Date.parse(endAt) + reviewPeriod
  const canEdit = review && now <= Date.parse(review.createdAt) + reviewPeriod

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    findReservationReview(id, accessToken, signal).then((review) => {
      if (!signal.aborted) setResult({ review })
    }).catch(() => {
      if (!signal.aborted) setResult({ error: true })
    })
    return () => controller.abort()
  }, [id, accessToken, attempt])

  function open(nextAction) {
    setError('')
    setFiles([])
    setRemoved([])
    setAction(nextAction)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const body = { score: Number(fields.get('score')), comment: fields.get('comment')?.trim() || null }
    setBusy(true)
    setError('')
    try {
      if (action === 'delete') {
        await deleteReview(review.id, accessToken)
        setResult({ deleted: true })
        toast('리뷰를 삭제했어요.')
      } else {
        const saved = review ? await updateReview(review.id, body, accessToken)
          : await createReview({ reservationId: id, ...body }, accessToken)
        const photos = await savePhotos({
          photos: saved.imageUrls ?? [], removed, files,
          remove: (imageId) => deleteReviewImage(saved.id, imageId, accessToken),
          upload: (images) => uploadReviewImages(saved.id, images, accessToken),
        })
        setResult({ review: { ...saved, imageUrls: photos.photos } })
        if (photos.error) {
          // 리뷰는 이미 저장됐으므로 수정 화면에서 사진만 다시 시도하게 한다.
          setRemoved(removed.filter((url) => photos.photos.includes(url)))
          setAction('edit')
          setError(t('리뷰는 저장했지만 사진을 저장하지 못했어요. {reason}', { reason: t(photos.error) }))
          return
        }
        toast(review ? '리뷰를 수정했어요.' : '리뷰를 등록했어요.')
      }
      setAction(null)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="account-panel reservation-review review-section" aria-labelledby="reservation-review-heading">
    <h3 id="reservation-review-heading">{t('예약 리뷰')}</h3>
    {!result ? <Notice>{t('리뷰를 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('리뷰를 불러오지 못했어요.')}</Notice>
      <button type="button" className="button small secondary" onClick={() => {
        setResult(null)
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button>
    </> : <>
      {review && action !== 'edit' && <div>
        <div className="review-heading">
          <strong><span className="star" aria-hidden="true">★ </span>{t('별점 {score}/5', { score: review.score })}</strong>
          <time className="muted" dateTime={review.createdAt}>{dateLabel(review.createdAt, locale)}</time>
        </div>
        {review.comment && <p className="review-comment">{review.comment}</p>}
        <ReviewPhotos photos={review.imageUrls} />
        <ReviewComments reviewId={review.id} canWrite accessToken={accessToken} />
      </div>}
      {!action && (review ? <div className="review-actions">
        {canEdit && <button type="button" className="button small secondary" onClick={() => open('edit')}>{t('리뷰 수정')}</button>}
        <button type="button" className="button small danger" onClick={() => open('delete')}>{t('리뷰 삭제')}</button>
        <Link to={`/branches/${review.branchId}`} className="button small secondary">{t('지점 상세 보기')}</Link>
      </div> : result.deleted ? <p className="muted">{t('삭제한 리뷰는 다시 작성할 수 없어요.')}</p>
        : canCreate ? <button type="button" className="button small" onClick={() => open('create')}>{t('리뷰 작성')}</button>
          : <p className="muted">{t('리뷰는 이용 종료 후 5일 안에 작성할 수 있어요.')}</p>)}
      {action && <form onSubmit={submit} aria-busy={busy}>
        {action === 'delete' ? <p>{t('리뷰를 삭제하면 이 예약에 다시 작성할 수 없어요. 삭제할까요?')}</p> : <>
          <label>{t('별점')}
            <select name="score" required defaultValue={review?.score ?? ''} disabled={busy}>
              <option value="" disabled>{t('별점을 선택해 주세요.')}</option>
              {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{t('별점 {score}/5', { score })}</option>)}
            </select>
          </label>
          <label>{t('리뷰 내용 (선택)')}
            <textarea name="comment" maxLength={500} defaultValue={review?.comment ?? ''} readOnly={busy} />
            <small>{t('최대 500자')}</small>
          </label>
          <fieldset className="review-photo-field" disabled={busy}>
            <legend>{t('리뷰 사진 (선택)')} <small>{t('최대 {count}장, 한 장에 5MB', { count: maxPhotos })}</small></legend>
            <BranchImagesField label={t('리뷰 사진')} files={files} onChange={setFiles} savedPhotos={savedPhotos}
              onRemoveSaved={(url) => setRemoved((previous) => [...previous, url])}
              limit={maxPhotos - savedPhotos.length} allowGif={false} showCover={false} />
          </fieldset>
        </>}
        {error && <Notice error>{error}</Notice>}
        <div className="action-row">
          <button type="button" className="button small secondary" disabled={busy} onClick={() => open(null)}>{t('취소')}</button>
          <button type="submit" className={'button small' + (action === 'delete' ? ' danger' : '')} disabled={busy}>
            {t(action === 'delete' ? (busy ? '삭제 중…' : '삭제') : (busy ? '저장 중…' : '저장'))}
          </button>
        </div>
      </form>}
    </>}
  </section>
}
