import { useEffect, useState } from 'react'
import { getAdminMember, getBranchAdmin } from '../api/roomit'
import { useBranches } from '../data/useBranches'
import useBranchSetup from '../data/useBranchSetup'
import { useLanguage } from '../i18n/language'
import { branchStatuses, branchStatusTones } from '../lib/branchAdmin'
import BranchApproveButton from './BranchApproveButton'
import { Empty, Link, Notice } from './ui'

function PendingBranch({ branch, accessToken, onApproved }) {
  const { t } = useLanguage()
  const setup = useBranchSetup(branch.id)
  // undefined는 불러오는 중, null은 확인할 수 없는 상태다.
  const [applicant, setApplicant] = useState(undefined)
  const ready = !setup.loading && !setup.error
  const unknown = setup.loading ? '…' : '-'

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    getBranchAdmin(branch.id, accessToken, signal)
      .then(({ branchAdminMemberId: id }) => id == null ? null : getAdminMember(id, accessToken, signal))
      .catch(() => null)
      .then((member) => { if (!signal.aborted) setApplicant(member) })
    return () => controller.abort()
  }, [branch.id, accessToken])

  return <li>
    <div className="receipt-heading">
      <h3>{branch.name}</h3>
      <span className={'badge ' + branchStatusTones.PENDING}>{t(branchStatuses.PENDING)}</span>
    </div>
    <dl>
      <div><dt>{t('신청한 회원')}</dt><dd>{applicant ? [applicant.name, applicant.email].filter(Boolean).join(' · ') : applicant === null ? '-' : '…'}</dd></div>
      <div><dt>{t('주소')}</dt><dd>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</dd></div>
      <div><dt>{t('전화번호')}</dt><dd>{branch.phoneNumber || '-'}</dd></div>
      <div><dt>{t('사진')}</dt><dd>{t('{count}장', { count: branch.images.length })}</dd></div>
      <div><dt>{t('공간')}</dt><dd>{ready ? t('{count}개', { count: setup.spaces.length }) : unknown}</dd></div>
      <div><dt>{t('운영시간')}</dt><dd>{!ready ? unknown : setup.openDays ? t('주 {count}일', { count: setup.openDays }) : t('미설정')}</dd></div>
    </dl>
    <div className="review-actions">
      <Link className="button small secondary" to={'/branches/' + branch.id + '/edit'} aria-label={t('{name} 관리', { name: branch.name })}>{t('자세히 보기')}</Link>
      <BranchApproveButton branch={branch} notReady={ready && !(setup.spaces.length && setup.openDays)} accessToken={accessToken} onApproved={onApproved} />
    </div>
  </li>
}

export default function AdminBranchApprovals({ accessToken }) {
  const { locale, t } = useLanguage()
  const { branches, loading, error } = useBranches(undefined, accessToken)
  const [approved, setApproved] = useState([])
  const pending = branches.filter((branch) => branch.status === 'PENDING' && !approved.includes(branch.id))

  return <section className="account-panel account-history" aria-labelledby="branch-approvals-heading">
    <div className="account-history-heading">
      <h2 id="branch-approvals-heading">{t('지점 등록 신청')}</h2>
      {!loading && !error && <strong>{t('전체 {count}건', { count: pending.length.toLocaleString(locale) })}</strong>}
    </div>
    {loading ? <Notice>{t('신청 내역을 불러오는 중이에요.')}</Notice> : error ? <Notice error>{error}</Notice>
      : pending.length ? <ul className="application-list">
        {pending.map((branch) => <PendingBranch key={branch.id} branch={branch} accessToken={accessToken}
          onApproved={() => setApproved((previous) => [...previous, branch.id])} />)}
      </ul> : <Empty title={t('승인을 기다리는 지점이 없어요.')} />}
  </section>
}
