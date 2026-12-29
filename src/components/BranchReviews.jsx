import { useEffect, useRef, useState } from 'react'
import { deleteAdminReview, getBranchReviewSummary, listBranchReviews, listManagedBranches } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { dateLabel } from '../lib/format'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'
import ReviewComments from './ReviewComments'
import ReviewPhotos from './ReviewPhotos'
import Stars from './Stars'
import { Link, Notice } from './ui'
import './Reviews.css'

export default function BranchReviews({ branchId, auth, loginPath, onSummary }) {
  const { locale, t } = useLanguage()
  const { accessToken, isAdmin } = auth
  const branchAdmin = auth.canManageBranches && !isAdmin
  const [page, setPage] = useState(0)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const section = useRef(null)
  // 다음 페이지를 받는 동안에는 이전 목록을 흐리게 남겨 화면이 출렁이지 않게 한다.
  const turning = Boolean(result?.content) && result.page !== page

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      getBranchReviewSummary(branchId, accessToken, signal),
      listBranchReviews(branchId, page, accessToken, signal),
      branchAdmin ? listManagedBranches(accessToken, signal).catch(() => []) : [],
    ]).then(([summary, reviews, managed]) => {
      if (signal.aborted) return
      // 마지막 페이지의 리뷰를 모두 삭제했으면 앞 페이지로 돌아간다.
      if (page > 0 && !reviews.content.length) {
        setPage(page - 1)
        return
      }
      onSummary?.(summary)
      setResult({ summary, ...reviews, canReply: managed.some((branch) => String(branch.id) === String(branchId)) })
    }).catch(() => {
      if (!signal.aborted) setResult({ error: true })
    })
    return () => controller.abort()
  }, [accessToken, branchAdmin, branchId, onSummary, page, attempt])

  function turnPage(next) {
    setPage(next)
    section.current?.scrollIntoView({ block: 'start' })
  }

  const { summary, content, totalPages = 0 } = result ?? {}
  const firstPage = Math.max(0, Math.min(page - 2, totalPages - 5))

  return <section ref={section} className="branch-reviews review-section" aria-labelledby="branch-reviews-heading">
    <h2 id="branch-reviews-heading">{t('지점 리뷰')}</h2>
    {!result ? <Notice>{t('리뷰를 불러오는 중이에요.')}</Notice> : result.error ? <>
      <Notice error>{t('리뷰를 불러오지 못했어요.')}</Notice>
      <button className="button small secondary" type="button" onClick={() => {
        setResult(null)
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button>
    </> : !content.length ? <div className="review-empty">
      <strong>{t('아직 등록된 리뷰가 없어요.')}</strong>
      <p>{t('이용을 마친 회원이 리뷰를 남기면 여기에 표시돼요.')}</p>
    </div> : <>
      <div className="review-summary">
        <strong>{summary.averageScore.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
        <div><Stars score={summary.averageScore} /><span>{t('리뷰 {count}개', { count: summary.reviewCount.toLocaleString(locale) })}</span></div>
        <p>{t('실제로 이용을 마친 회원만 작성할 수 있어요.')}</p>
      </div>
      <div className="review-list-head"><span>{t('최신순')}</span>
        {!accessToken && <Link className="review-login" to={loginPath}>{t('로그인하고 댓글 보기')}</Link>}</div>
      <ul className="review-list" aria-busy={turning}>
        {content.map((review) => <li key={review.id}>
          <div className="review-heading">
            <span className="review-author"><strong>{t(review.authorName)}</strong>{review.mine && <span className="badge">{t('내 리뷰')}</span>}</span>
            {isAdmin && <ConfirmButton label="삭제" title="리뷰 삭제" ariaLabel={t('{name} 리뷰 삭제', { name: t(review.authorName) })} className="text-button"
              description={t('이 리뷰와 댓글을 모두 삭제할까요?')} action={async () => {
                await deleteAdminReview(review.id, accessToken)
                toast('리뷰를 삭제했어요.')
                setAttempt((value) => value + 1)
              }} />}
          </div>
          <div className="review-meta"><Stars score={review.score} /><time dateTime={review.createdAt}>{dateLabel(review.createdAt, locale)}</time></div>
          {review.comment ? <p className="review-comment">{review.comment}</p> : <p className="review-comment muted">{t('별점만 남긴 리뷰예요.')}</p>}
          <ReviewPhotos photos={review.imageUrls} />
          {accessToken && <ReviewComments reviewId={review.id} canWrite={review.mine || result.canReply} asBranch={!review.mine} isAdmin={isAdmin} accessToken={accessToken} />}
        </li>)}
      </ul>
      {totalPages > 1 && <nav className="pagination" aria-label={t('리뷰 페이지')}>
        {page > 0 && <button type="button" aria-label={t('이전 페이지')} onClick={() => turnPage(page - 1)}>‹</button>}
        {Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index).map((target) => <button key={target} type="button"
          aria-current={target === page ? 'page' : undefined} onClick={() => turnPage(target)}>{target + 1}</button>)}
        {page + 1 < totalPages && <button type="button" aria-label={t('다음 페이지')} onClick={() => turnPage(page + 1)}>›</button>}
      </nav>}
    </>}
  </section>
}
