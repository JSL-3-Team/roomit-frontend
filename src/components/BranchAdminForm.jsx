import { useEffect, useState } from 'react'
import { getAdminMember, updateBranchAdmin } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { memberRequestError } from '../lib/memberRequestError'
import BranchMemberSearch from './BranchMemberSearch'
import { Notice } from './ui'

export default function BranchAdminForm({ branch, accessToken, initialMember, initialError }) {
  const { t } = useLanguage()
  const [savedMember, setSavedMember] = useState(() => branch.branchAdminMemberId == null
    ? null : { id: branch.branchAdminMemberId })
  const [pendingMember, setPendingMember] = useState(initialMember)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(initialError ? { text: initialError, error: true } : null)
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
      await updateBranchAdmin(branch.id, memberId, accessToken)
      setSavedMember(pendingMember)
      setPendingMember(undefined)
      setFeedback({ text: memberId === null ? '지점 관리자 지정을 해제했어요.' : '지점 관리자 지정을 저장했어요.' })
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
        <div className="console-save"><button type="submit" className="button" disabled={!hasPendingChange}>{busy ? t('저장 중…') : t('저장')}</button></div>
      </fieldset>
    </form>
  </section>
}
