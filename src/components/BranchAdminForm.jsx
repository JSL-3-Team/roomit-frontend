import { useEffect, useState } from 'react'
import { getAdminMember, getBranchAdmin, updateBranchAdmin } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { memberRequestError } from '../lib/memberRequestError'
import { toast } from '../lib/toast'
import BranchMemberSearch from './BranchMemberSearch'
import { Notice } from './ui'

export default function BranchAdminForm({ branch, accessToken, initialMember, initialError }) {
  const { t } = useLanguage()
  // undefined는 현재 담당자를 아직 모르는 상태, null은 담당자가 없는 상태다.
  const [savedMember, setSavedMember] = useState(undefined)
  const [loadFailed, setLoadFailed] = useState(false)
  const [pendingMember, setPendingMember] = useState(initialMember)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(initialError ? { text: initialError, error: true } : null)
  const loading = savedMember === undefined && !loadFailed
  const hasPendingChange = pendingMember !== undefined
  const displayedMember = hasPendingChange ? pendingMember : savedMember

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    getBranchAdmin(branch.id, accessToken, signal).then(async ({ branchAdminMemberId: id }) => {
      if (signal.aborted) return
      setSavedMember(id == null ? null : { id })
      if (id == null) return
      // 회원 정보를 못 불러오면 회원 ID만 보여준다.
      const member = await getAdminMember(id, accessToken, signal).catch(() => null)
      if (member && !signal.aborted) setSavedMember((previous) => previous?.id === id ? member : previous)
    }).catch(() => {
      if (!signal.aborted) setLoadFailed(true)
    })
    return () => controller.abort()
  }, [branch.id, accessToken])

  function selectMember(member) {
    setPendingMember(savedMember !== undefined && member?.id === savedMember?.id ? undefined : member)
    setFeedback(null)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || loading || !hasPendingChange) return
    const memberId = pendingMember?.id ?? null
    setBusy(true)
    setFeedback(null)
    try {
      await updateBranchAdmin(branch.id, memberId, accessToken)
      setSavedMember(pendingMember)
      setPendingMember(undefined)
      toast(memberId === null ? '지점 관리자 지정을 해제했어요.' : '지점 관리자 지정을 저장했어요.')
    } catch (error) {
      setFeedback({ text: memberRequestError(error, '연결된 서버에서 지점 관리자를 지정할 수 없어요.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <section className="console-panel branch-admin-panel">
    <h2>{t('지점 관리자 지정')}</h2>
    <BranchMemberSearch accessToken={accessToken} selectedMemberId={displayedMember?.id}
      onSelect={selectMember} busy={busy} />
    <form className="branch-admin-assignment" onSubmit={submit}>
      <fieldset disabled={busy || loading}>
        <div className="branch-admin-selection">
          <div aria-live="polite">
            <strong>{hasPendingChange ? t('변경할 관리자') : t('현재 지점 관리자')}</strong>
            {displayedMember
              ? <p>{displayedMember.email ? [displayedMember.name, displayedMember.email].filter(Boolean).join(' · ')
                : t('회원 ID {id}', { id: displayedMember.id })}</p>
              : <p>{hasPendingChange ? t('지정 해제 예정') : loading ? t('지점 관리자를 불러오는 중이에요.')
                : savedMember === undefined ? t('현재 지점 관리자를 불러오지 못했어요.') : t('지정된 관리자가 없어요.')}</p>}
          </div>
          {hasPendingChange && <button type="button" className="button small secondary" onClick={() => selectMember(undefined)}>{t('변경 취소')}</button>}
          {!hasPendingChange && savedMember && <button type="button" className="button small secondary" onClick={() => selectMember(null)}>{t('지정 해제')}</button>}
        </div>
        {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
        <div className="console-save"><button type="submit" className="button" disabled={!hasPendingChange}>{busy ? t('저장 중…') : t('저장')}</button></div>
      </fieldset>
    </form>
  </section>
}
