import { useEffect, useState } from 'react'
import { getAdminMember, searchAdminMembersByEmail, updateBranchAdmin } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { Notice } from './ui'

function memberRequestError(error, unavailableMessage) {
  if (error.status === 401) return '로그인이 만료됐어요. 다시 로그인해 주세요.'
  if (error.status === 403) return '지점 관리 권한이 없어요.'
  if (error.status === 405) return unavailableMessage
  if (error instanceof TypeError) return '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
  return error.message
}

export default function BranchAdminForm({ branch, accessToken }) {
  const { t } = useLanguage()
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [savedMember, setSavedMember] = useState(() => branch.branchAdminMemberId == null
    ? null : { id: branch.branchAdminMemberId })
  const [pendingMember, setPendingMember] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const assignedId = branch.branchAdminMemberId
  const hasPendingChange = pendingMember !== undefined
  const displayedMember = hasPendingChange ? pendingMember : savedMember

  useEffect(() => {
    if (assignedId == null) return
    const controller = new AbortController()
    getAdminMember(assignedId, accessToken, controller.signal).then((member) => {
      if (!controller.signal.aborted) {
        setSavedMember((previous) => previous?.id === assignedId ? member : previous)
      }
    }).catch(() => {
      // The member ID remains visible if the member details are unavailable.
    })
    return () => controller.abort()
  }, [assignedId, accessToken])

  async function search(page) {
    const email = keyword.trim()
    if (searching || busy || !email) return
    setSearching(true)
    setSearchError('')
    try {
      setResults(await searchAdminMembersByEmail(email, page, accessToken))
    } catch (error) {
      setSearchError(memberRequestError(error, '연결된 서버에서 회원을 검색할 수 없어요.'))
    } finally {
      setSearching(false)
    }
  }

  function selectMember(member) {
    setPendingMember(member?.id === savedMember?.id ? undefined : member)
    setFeedback(null)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || !hasPendingChange) return
    const memberId = pendingMember?.id ?? null
    setBusy(true)
    setFeedback(null)
    try {
      const saved = await updateBranchAdmin(branch.id, memberId, accessToken)
      if (saved === null || saved?.branchAdminMemberId === memberId) {
        setSavedMember(pendingMember)
        setPendingMember(undefined)
        setFeedback({ text: memberId === null ? '지점 관리자 지정을 해제했어요.' : '지점 관리자 지정을 저장했어요.' })
      } else {
        setFeedback({ text: '지점 관리자 지정 결과를 서버 응답에서 확인할 수 없어요.', error: true })
      }
    } catch (error) {
      setFeedback({ text: memberRequestError(error, '연결된 서버에서 지점 관리자를 지정할 수 없어요.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel branch-admin-panel">
    <h2>{t('지점 관리자 지정')}</h2>
    <form onSubmit={(event) => { event.preventDefault(); search(0) }}>
      <fieldset disabled={searching || busy}>
        <label htmlFor="branch-admin-email">{t('회원 이메일')}</label>
        <div className="branch-admin-search">
          <input id="branch-admin-email" type="search" inputMode="email" required maxLength={100} value={keyword}
            onChange={(event) => {
              setKeyword(event.target.value)
              setResults(null)
              setSearchError('')
            }} />
          <button className="button secondary" type="submit" disabled={!keyword.trim()}>
            {searching ? t('검색 중') : t('검색')}
          </button>
        </div>
      </fieldset>
    </form>
    {searchError && <Notice error>{searchError}</Notice>}
    {results && <>
      {results.content.length ? <ul className="admin-member-results">
        {results.content.map((member) => <li key={member.id}>
          <div><strong>{member.name}</strong><small>{member.email}</small></div>
          <button type="button" className="button small secondary" aria-label={t('{email} 선택', { email: member.email })}
            disabled={busy || searching || displayedMember?.id === member.id} onClick={() => selectMember(member)}>
            {displayedMember?.id === member.id ? t('선택됨') : t('선택')}
          </button>
        </li>)}
      </ul> : <Notice>{t('검색 결과가 없어요.')}</Notice>}
      {(results.page > 0 || results.hasNext) && <div className="action-row" role="group" aria-label={t('회원 검색 결과 페이지')}>
        <button type="button" className="button small secondary" disabled={busy || searching || results.page === 0}
          onClick={() => search(results.page - 1)}>{t('이전 페이지')}</button>
        <button type="button" className="button small secondary" disabled={busy || searching || !results.hasNext}
          onClick={() => search(results.page + 1)}>{t('다음 페이지')}</button>
      </div>}
    </>}
    <form className="branch-admin-assignment" onSubmit={submit}>
      <fieldset disabled={busy}>
        <div className="branch-admin-selection">
          <div aria-live="polite">
            <strong>{hasPendingChange ? t('변경할 관리자') : t('현재 지점 관리자')}</strong>
            {displayedMember
              ? <p>{displayedMember.email ? [displayedMember.name, displayedMember.email].filter(Boolean).join(' · ')
                : t('회원 ID {id}', { id: displayedMember.id })}</p>
              : <p>{hasPendingChange ? t('지정 해제 예정') : t('지정된 관리자가 없어요.')}</p>}
          </div>
          {hasPendingChange && <button type="button" className="button small secondary" onClick={() => selectMember(undefined)}>{t('변경 취소')}</button>}
          {!hasPendingChange && savedMember && <button type="button" className="button small secondary" onClick={() => selectMember(null)}>{t('지정 해제')}</button>}
        </div>
        {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
        <button type="submit" className="button full" disabled={!hasPendingChange}>{busy ? t('저장 중…') : t('지점 관리자 저장')}</button>
      </fieldset>
    </form>
  </section>
}
