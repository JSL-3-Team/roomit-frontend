import { useEffect, useState } from 'react'
import { deleteReview, findReservationReview } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { reviewPeriod } from '../lib/booking'
import { dateLabel } from '../lib/format'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'
import ReviewComments from './ReviewComments'
import ReviewForm from './ReviewForm'
import ReviewPhotos from './ReviewPhotos'
import Stars from './Stars'
import { Link, Notice } from './ui'
import './Reviews.css'

export default function ReservationReview({ booking, accessToken, now }) {
  const { locale, t } = useLanguage()
  const { id, endAt } = booking
  const [result, setResult] = useState(null)
  const [editing, setEditing] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const review = result?.review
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

  return <section className="account-panel reservation-review review-section" aria-labelledby="reservation-review-heading">
    <h3 id="reservation-review-heading">{t('예약 리뷰')}</h3>
    {!result ? <Notice>{t('리뷰를 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('리뷰를 불러오지 못했어요.')}</Notice>
      <button type="button" className="button small secondary" onClick={() => {
        setResult(null)
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button>
    </> : <>
      {review && !editing && <div>
        <div className="review-heading">
          <Stars score={review.score} />
          <time className="muted" dateTime={review.createdAt}>{dateLabel(review.createdAt, locale)}</time>
        </div>
        {review.comment && <p className="review-comment">{review.comment}</p>}
        <ReviewPhotos photos={review.imageUrls} />
        <ReviewComments reviewId={review.id} canWrite accessToken={accessToken} />
      </div>}
      {!editing && (review ? <div className="review-actions">
        {canEdit && <button type="button" className="button small secondary" onClick={() => setEditing(true)}>{t('리뷰 수정')}</button>}
        <ConfirmButton label="리뷰 삭제" description={t('리뷰를 삭제하면 이 예약에 다시 작성할 수 없어요. 삭제할까요?')} action={async () => {
          await deleteReview(review.id, accessToken)
          setResult({ deleted: true })
          toast('리뷰를 삭제했어요.')
        }} />
        <Link to={`/branches/${review.branchId}`} className="button small secondary">{t('지점 상세 보기')}</Link>
      </div> : result.deleted ? <p className="muted">{t('삭제한 리뷰는 다시 작성할 수 없어요.')}</p>
        : canCreate ? <button type="button" className="button small" onClick={() => setEditing(true)}>{t('리뷰 작성')}</button>
          : <p className="muted">{t('리뷰는 이용 종료 후 5일 안에 작성할 수 있어요.')}</p>)}
      {editing && <ReviewForm review={review} reservationId={id} accessToken={accessToken}
        onSave={(review) => setResult({ review })} onClose={() => setEditing(false)} />}
    </>}
  </section>
}
