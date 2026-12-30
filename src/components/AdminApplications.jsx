import { useEffect, useState } from 'react'
import { approveBranchApplication, listBranchApplications, rejectBranchApplication } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { applicationStatuses, businessNumberLabel } from '../lib/branchAdmin'
import { dateLabel } from '../lib/format'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'
import Pagination from './Pagination'
import { Empty, Link, Notice } from './ui'

const filters = { PENDING: '심사 중', APPROVED: '승인됨', REJECTED: '거절됨', ALL: '전체' }

function applicationsUrl(status, page = 0) {
  const params = new URLSearchParams({ tab: 'applications' })
  if (status !== 'PENDING') params.set('status', status)
  if (page > 0) params.set('page', page + 1)
  return '/manager?' + params
}

export default function AdminApplications({ accessToken, page, params }) {
  const { locale, t } = useLanguage()
  const status = Object.hasOwn(filters, params.get('status')) ? params.get('status') : 'PENDING'
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listBranchApplications(accessToken, { status: status === 'ALL' ? '' : status, page, size: 10 }, signal)
      .then((data) => { if (!signal.aborted) setResult(data) })
      .catch((failure) => { if (!signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [accessToken, status, page, attempt])

  function done(message) {
    toast(message)
    setAttempt((value) => value + 1)
  }

  return <section className="account-panel account-history" aria-labelledby="applications-heading">
    <h2 id="applications-heading">{t('지점 관리자 신청')}</h2>
    <nav className="reservation-tabs" aria-label={t('신청 상태')}>
      {Object.entries(filters).map(([value, label]) => <Link key={value} to={applicationsUrl(value)}
        aria-current={status === value ? 'page' : undefined}>{t(label)}{status === value && result && <> <span>{result.totalElements.toLocaleString(locale)}</span></>}</Link>)}
    </nav>
    {error ? <>
      <Notice error>{error}</Notice>
      <div className="action-row"><button type="button" className="button secondary" onClick={() => {
        setError('')
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button></div>
    </> : !result ? <Notice>{t('신청 내역을 불러오는 중이에요.')}</Notice>
      : result.content.length ? <ul className="application-list">
        {result.content.map((item) => <li key={item.id}>
          <div className="receipt-heading">
            <h3>{item.memberName}</h3>
            <span className={'badge ' + (applicationStatuses[item.status]?.tone ?? 'gray')}>{t(applicationStatuses[item.status]?.label ?? item.status)}</span>
          </div>
          <p className="muted">{[item.memberEmail, item.memberPhoneNumber].filter(Boolean).join(' · ')}</p>
          <dl>
            {/* 예전에 기존 지점을 골라 신청한 건은 승인하면 바로 담당자가 되므로 지점을 보여준다. */}
            {item.branchId != null && <div><dt>{t('맡을 지점')}</dt><dd>{item.branchName ?? t('지점 #{id}', { id: item.branchId })}</dd></div>}
            <div><dt>{t('사업자번호')}</dt><dd>{businessNumberLabel(item.businessNumber)}</dd></div>
            <div><dt>{t('신청일')}</dt><dd>{dateLabel(item.createdAt, locale)}</dd></div>
            <div><dt>{t('신청 사유')}</dt><dd>{item.reason}</dd></div>
            {item.rejectReason && <div><dt>{t('거절 사유')}</dt><dd>{item.rejectReason}</dd></div>}
          </dl>
          {item.status === 'PENDING' && <div className="review-actions">
            <ConfirmButton label="승인" ariaLabel={t('{name} 신청 승인', { name: item.memberName })} title="신청 승인" danger={false}
              description={t('승인하면 지점 관리자 권한이 생기고, 이 회원은 다시 로그인해야 해요.')}
              action={async () => { await approveBranchApplication(item.id, accessToken); done('신청을 승인했어요.') }} />
            <ConfirmButton label="거절" ariaLabel={t('{name} 신청 거절', { name: item.memberName })} title="신청 거절"
              description={t('입력한 사유는 신청한 회원에게 보여요.')} reasonLabel="거절 사유"
              action={async (reason) => { await rejectBranchApplication(item.id, reason, accessToken); done('신청을 거절했어요.') }} />
          </div>}
        </li>)}
      </ul> : <Empty title={t(page ? '해당 페이지에 내역이 없어요' : '신청 내역이 없어요.')}>
        {page > 0 && <Link to={applicationsUrl(status)}>{t('목록으로 돌아가기')}</Link>}
      </Empty>}
    {result && !error && <Pagination page={page} totalPages={result.totalPages} href={(target) => applicationsUrl(status, target)} />}
  </section>
}
