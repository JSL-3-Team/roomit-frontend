import { useEffect, useId, useState } from 'react'
import { createReviewComment, deleteAdminReviewComment, deleteReviewComment, listReviewComments, updateReviewComment } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { dateLabel } from '../lib/format'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'
import { Notice } from './ui'

function CommentForm({ initial = '', placeholder = '댓글을 입력해 주세요.', submitLabel, onSubmit, onCancel }) {
  const { t } = useLanguage()
  const [content, setContent] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy || !content.trim()) return
    setBusy(true)
    setError('')
    try {
      await onSubmit(content.trim())
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return <form className="comment-form" onSubmit={submit} aria-busy={busy}>
    <textarea aria-label={t('댓글 내용')} placeholder={t(placeholder)} required maxLength={500} rows={2}
      value={content} readOnly={busy} onChange={(event) => setContent(event.target.value)} />
    {error && <Notice error>{error}</Notice>}
    <div className="review-actions">
      <button type="submit" className="button small" disabled={busy || !content.trim()}>{t(busy ? '저장 중…' : submitLabel)}</button>
      <button type="button" className="button small secondary" disabled={busy} onClick={onCancel}>{t('취소')}</button>
      <small className="muted">{content.length}/500</small>
    </div>
  </form>
}

// 댓글은 리뷰를 쓴 회원과 그 지점의 관리자만 남길 수 있다.
export default function ReviewComments({ reviewId, canWrite, asBranch = false, isAdmin, accessToken }) {
  const { locale, t } = useLanguage()
  const [comments, setComments] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // 'new'는 새 댓글, 숫자는 수정 중인 댓글 번호다.
  const [editing, setEditing] = useState(null)
  // 첫 댓글만 먼저 보여 주고 나머지는 펼쳐서 본다.
  const [expanded, setExpanded] = useState(false)
  const listId = useId()

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listReviewComments(reviewId, accessToken, signal).then((items) => {
      if (signal.aborted) return
      setComments(items)
      setFailed(false)
    }).catch(() => { if (!signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [reviewId, accessToken, attempt])

  function done(message) {
    toast(message)
    setEditing(null)
    setAttempt((value) => value + 1)
  }

  if (failed) return <p className="comment-failed muted">{t('댓글을 불러오지 못했어요.')} <button type="button" className="text-button"
    onClick={() => setAttempt((value) => value + 1)}>{t('다시 시도')}</button></p>
  if (!comments || (!comments.length && !canWrite)) return null

  return <div className="review-comments">
    {comments.length > 0 && <ul id={listId} aria-label={t('댓글')}>
      {(expanded ? comments : comments.slice(0, 1)).map((comment) => <li key={comment.id} className={comment.writerType === 'BRANCH_ADMIN' ? 'from-branch' : undefined}>
        <div className="review-heading">
          <span className="review-author"><strong>{t(comment.writerName)}</strong>{comment.writerType === 'BRANCH_ADMIN' && <span className="badge">{t('지점 답변')}</span>}<time dateTime={comment.createdAt}>{dateLabel(comment.createdAt, locale)}</time></span>
          {editing !== comment.id && (comment.mine || isAdmin) && <span className="review-actions">
            {comment.mine && <button type="button" className="text-button" onClick={() => setEditing(comment.id)}>{t('수정')}</button>}
            <ConfirmButton label="삭제" title="댓글 삭제" className="text-button" description={t('이 댓글을 삭제할까요?')} action={async () => {
              await (comment.mine ? deleteReviewComment : deleteAdminReviewComment)(comment.id, accessToken)
              done('댓글을 삭제했어요.')
            }} />
          </span>}
        </div>
        {editing === comment.id ? <CommentForm initial={comment.content} submitLabel="저장" onCancel={() => setEditing(null)}
          onSubmit={async (content) => {
            await updateReviewComment(comment.id, content, accessToken)
            done('댓글을 수정했어요.')
          }} /> : <p className="review-comment">{comment.content}</p>}
      </li>)}
    </ul>}
    {comments.length > 1 && <button type="button" className="text-button comment-toggle" aria-expanded={expanded} aria-controls={listId}
      disabled={typeof editing === 'number'} onClick={() => setExpanded((value) => !value)}>
      {expanded ? t('댓글 접기') : t('댓글 {count}개 더 보기', { count: (comments.length - 1).toLocaleString(locale) })}</button>}
    {canWrite && (editing === 'new' ? <CommentForm submitLabel={asBranch ? '답변 등록' : '댓글 등록'} placeholder={asBranch ? '손님에게 보일 답변을 입력해 주세요.' : undefined} onCancel={() => setEditing(null)} onSubmit={async (content) => {
      await createReviewComment(reviewId, content, accessToken)
      setExpanded(true)
      done(asBranch ? '답변을 등록했어요.' : '댓글을 등록했어요.')
    }} /> : <button type="button" className="button small secondary" onClick={() => setEditing('new')}>{t(asBranch ? '답변하기' : '댓글 쓰기')}</button>)}
  </div>
}
