import { useEffect, useState } from 'react'
import { loadMyReviews } from '../api/reservationHistory'
import { deleteReview } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { reviewPeriod } from '../lib/booking'
import { dateLabel, dayLabel } from '../lib/format'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'
import BranchPhoto from './BranchPhoto'
import ConfirmButton from './ConfirmButton'
import Pagination from './Pagination'
import ReviewComments from './ReviewComments'
import ReviewForm from './ReviewForm'
import ReviewPhotos from './ReviewPhotos'
import Stars from './Stars'
import { Icon, Link, Notice } from './ui'
import './Reviews.css'

const href = (page) => '/mypage/reviews' + (page > 0 ? '?page=' + (page + 1) : '')

function MyReview({ review, accessToken, now, onSave, onDelete }) {
  const { locale, t } = useLanguage()
  const [editing, setEditing] = useState(false)
  const { booking } = review
  const editUntil = Date.parse(review.createdAt) + reviewPeriod

  return <li>
    <Link className="my-review-place" to={'/mypage/reservations/' + review.reservationId}>
      <BranchPhoto src={booking.image} loading="lazy" />
      <span><strong>{booking.branchName}</strong><span>{booking.roomName} · {t('{date} 이용', { date: dayLabel(booking.startAt, locale) })}</span></span>
      <Icon name="chevron" size={17} />
    </Link>
    {editing ? <ReviewForm review={review} accessToken={accessToken} onSave={onSave} onClose={() => setEditing(false)} /> : <>
      <div className="review-meta"><Stars score={review.score} /><time dateTime={review.createdAt}>{dateLabel(review.createdAt, locale)}</time></div>
      {review.comment ? <p className="review-comment">{review.comment}</p> : <p className="review-comment muted">{t('별점만 남긴 리뷰예요.')}</p>}
      <ReviewPhotos photos={review.imageUrls} />
      <ReviewComments reviewId={review.id} canWrite accessToken={accessToken} />
      <div className="review-actions my-review-actions">
        {now <= editUntil && <button type="button" className="button small secondary" onClick={() => setEditing(true)}>{t('수정')}</button>}
        <ConfirmButton label="삭제" title="리뷰 삭제" description={t('리뷰를 삭제하면 이 예약에 다시 작성할 수 없어요. 삭제할까요?')} action={async () => {
          await deleteReview(review.id, accessToken)
          toast('리뷰를 삭제했어요.')
          onDelete()
        }} />
        <small>{now <= editUntil ? t('{date}까지 수정할 수 있어요.', { date: dateLabel(editUntil, locale) }) : t('작성한 지 5일이 지나 수정할 수 없어요.')}</small>
      </div>
    </>}
  </li>
}

// 내가 쓴 리뷰를 최신순으로 모아 보고, 수정하거나 삭제한다.
export default function MyReviews({ accessToken, page }) {
  const { locale, t } = useLanguage()
  const [now] = useState(Date.now)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadMyReviews({ accessToken, page }, signal).then((data) => {
      if (signal.aborted) return
      // 마지막 페이지의 리뷰를 모두 삭제했으면 앞 페이지로 돌아간다.
      if (page > 0 && !data.items.length && data.totalPages) navigate(href(data.totalPages - 1), { replace: true })
      else setResult(data)
    }).catch(() => {
      if (!signal.aborted) setResult({ error: true })
    })
    return () => controller.abort()
  }, [accessToken, page, attempt])

  function save(saved) {
    setResult((previous) => ({ ...previous, items: previous.items.map((item) => item.id === saved.id ? { ...item, ...saved } : item) }))
  }

  return <section className="account-panel account-history review-section">
    <div className="my-review-head"><h2>{t('내 리뷰')}</h2>
      {result?.items?.length > 0 && <span className="muted">{t('리뷰 {count}개', { count: result.totalElements.toLocaleString(locale) })}</span>}</div>
    {!result ? <Notice>{t('리뷰를 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('리뷰를 불러오지 못했어요.')}</Notice>
      <button type="button" className="button small secondary" onClick={() => {
        setResult(null)
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button>
    </> : !result.items.length ? <div className="account-empty my-review-empty">
      <span className="account-icon"><Icon name="star" size={24} /></span>
      <strong>{t('작성한 리뷰가 없어요')}</strong>
      <p>{t('리뷰는 이용 종료 후 5일 안에 작성할 수 있어요.')}</p>
      <Link className="button small secondary" to="/mypage/reservations?tab=past">{t('지난 예약 보기')}</Link>
    </div> : <>
      <ul className="review-list my-review-list">{result.items.map((review) => <MyReview key={review.id} review={review} accessToken={accessToken} now={now}
        onSave={save} onDelete={() => setAttempt((value) => value + 1)} />)}</ul>
      <Pagination page={page} totalPages={result.totalPages} href={href} />
    </>}
  </section>
}
