import { useEffect, useState } from 'react'
import { deleteAdminReview, getBranchReviewSummary, listBranchReviews, listManagedBranches } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { dateLabel } from '../lib/format'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'
import ReviewComments from './ReviewComments'
import ReviewPhotos from './ReviewPhotos'
import { Link, Notice } from './ui'
import './Reviews.css'

function Stars({ score }) {
  const { t } = useLanguage()
  return <span className="stars" role="img" aria-label={t('별점 {score}/5', { score })} style={{ '--score': score / 5 * 100 + '%' }}>★★★★★</span>
}

export default function BranchReviews({ branchId, auth, loginPath, onSummary }) {
  const { locale, t } = useLanguage()
  const { accessToken, isAdmin } = auth
  const branchAdmin = auth.canManageBranches && !isAdmin
  const [page, setPage] = useState(0)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      getBranchReviewSummary(branchId, accessToken, signal),
      listBranchReviews(branchId, page, accessToken, signal),
      branchAdmin ? listManagedBranches(accessToken, signal).catch(() => []) : [],
    ]).then(([summary, reviews, managed]) => {
      if (signal.aborted) return
      onSummary?.(summary)
      setResult({ summary, ...reviews, canReply: managed.some((branch) => String(branch.id) === String(branchId)) })
    }).catch(() => {
      if (!signal.aborted) setResult({ error: true })
    })
    return () => controller.abort()
  }, [accessToken, branchAdmin, branchId, onSummary, page, attempt])

  function turnPage(next) {
    setResult(null)
    setPage(next)
  }

  return <section className="branch-reviews review-section" aria-labelledby="branch-reviews-heading">
    <div className="review-heading">
      <h2 id="branch-reviews-heading">{t('지점 리뷰')}</h2>
    </div>
    {result?.summary?.reviewCount > 0 && <div className="review-summary">
      <strong>{result.summary.averageScore.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
      <div><Stars score={result.summary.averageScore} /><span>{t('리뷰 {count}개', { count: result.summary.reviewCount.toLocaleString(locale) })}</span></div>
    </div>}
    {!result ? <Notice>{t('리뷰를 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('리뷰를 불러오지 못했어요.')}</Notice>
      <button className="button small secondary" type="button" onClick={() => {
        setResult(null)
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button>
    </> : <>
      {result.content.length ? <ul className="review-list">
        {result.content.map((review) => <li key={review.id}>
          <div className="review-heading">
            <span><strong>{review.mine ? t('내 리뷰') : t(review.authorName)}</strong> · <time dateTime={review.createdAt}>{dateLabel(review.createdAt, locale)}</time></span>
            <Stars score={review.score} />
          </div>
          {review.comment && <p className="review-comment">{review.comment}</p>}
          <ReviewPhotos photos={review.imageUrls} />
          {accessToken && <ReviewComments reviewId={review.id} canWrite={review.mine || result.canReply} isAdmin={isAdmin} accessToken={accessToken} />}
          {isAdmin && <ConfirmButton label="리뷰 삭제" className="text-button" description={t('이 리뷰와 댓글을 모두 삭제할까요?')} action={async () => {
            await deleteAdminReview(review.id, accessToken)
            toast('리뷰를 삭제했어요.')
            setAttempt((value) => value + 1)
          }} />}
        </li>)}
      </ul> : <p className="muted">{t(page ? '이 페이지에 리뷰가 없어요.' : '아직 등록된 리뷰가 없어요.')}</p>}
      {!accessToken && result.content.length > 0 && <Link className="review-login" to={loginPath}>{t('로그인하고 댓글 보기')}</Link>}
      {(page > 0 || result.hasNext) && <div className="review-heading" role="group" aria-label={t('리뷰 페이지')}>
        <button className="button small secondary" type="button" disabled={page === 0} onClick={() => turnPage(page - 1)}>{t('이전 페이지')}</button>
        <span>{page + 1}{result.totalPages >= page + 1 && ` / ${result.totalPages}`}</span>
        <button className="button small secondary" type="button" disabled={!result.hasNext} onClick={() => turnPage(page + 1)}>{t('다음 페이지')}</button>
      </div>}
    </>}
  </section>
}
