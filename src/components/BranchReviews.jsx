import { useEffect, useState } from 'react'
import { getBranchReviewSummary, listBranchReviews } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { dateLabel } from '../lib/format'
import ReviewPhotos from './ReviewPhotos'
import { Link, Notice } from './ui'
import './Reviews.css'

export default function BranchReviews({ branchId, accessToken, loginPath }) {
  const { locale, t } = useLanguage()
  const [page, setPage] = useState(0)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!accessToken) return
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      getBranchReviewSummary(branchId, accessToken, signal),
      listBranchReviews(branchId, page, accessToken, signal),
    ]).then(([summary, reviews]) => {
      if (!signal.aborted) setResult({ summary, ...reviews })
    }).catch(() => {
      if (!signal.aborted) setResult({ error: true })
    })
    return () => controller.abort()
  }, [accessToken, branchId, page, attempt])

  function turnPage(next) {
    setResult(null)
    setPage(next)
  }

  return <section className="branch-reviews review-section" aria-labelledby="branch-reviews-heading">
    <div className="review-heading">
      <h2 className="accent-heading" id="branch-reviews-heading">{t('지점 리뷰')}</h2>
      {result?.summary?.reviewCount > 0 && <span>
        <span className="star" aria-hidden="true">★ </span>
        {t('평균 {score}점 · 리뷰 {count}개', {
          score: result.summary.averageScore.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
          count: result.summary.reviewCount.toLocaleString(locale),
        })}
      </span>}
    </div>
    {!accessToken ? <Notice>
      <Link to={loginPath}>{t('로그인하고 리뷰 보기')}</Link>
    </Notice> : !result ? <Notice>{t('리뷰를 불러오는 중이에요.')}</Notice> : result.error ? <>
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
            <span><span className="star" aria-hidden="true">★ </span>{t('별점 {score}/5', { score: review.score })}</span>
          </div>
          {review.comment && <p className="review-comment">{review.comment}</p>}
          <ReviewPhotos photos={review.imageUrls} />
        </li>)}
      </ul> : <p className="muted">{t(page ? '이 페이지에 리뷰가 없어요.' : '아직 등록된 리뷰가 없어요.')}</p>}
      {(page > 0 || result.hasNext) && <div className="review-heading" role="group" aria-label={t('리뷰 페이지')}>
        <button className="button small secondary" type="button" disabled={page === 0} onClick={() => turnPage(page - 1)}>{t('이전 페이지')}</button>
        <span>{page + 1}{result.totalPages >= page + 1 && ` / ${result.totalPages}`}</span>
        <button className="button small secondary" type="button" disabled={!result.hasNext} onClick={() => turnPage(page + 1)}>{t('다음 페이지')}</button>
      </div>}
    </>}
  </section>
}
