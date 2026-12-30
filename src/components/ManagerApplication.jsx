import { useEffect, useRef, useState } from 'react'
import { applyForBranchAdmin, listMyBranchApplications } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { applicationStatuses, businessNumberLabel } from '../lib/branchAdmin'
import { dateLabel } from '../lib/format'
import { toast } from '../lib/toast'
import { Notice } from './ui'

function ApplicationDialog({ accessToken, onClose, onSaved }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const businessNumber = fields.get('businessNumber').replace(/[\s-]/g, '')
    const reason = fields.get('reason').trim()
    if (!/^\d{10}$/.test(businessNumber)) {
      setError('사업자번호 10자리를 확인해 주세요.')
      return
    }
    if (!reason) {
      setError('신청 사유를 입력해 주세요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      onSaved(await applyForBranchAdmin({ businessNumber, reason }, accessToken))
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return <dialog className="account-dialog" aria-labelledby="manager-application-title" ref={(element) => { if (element && !element.open) element.showModal() }}
    onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault() }}>
    <form onSubmit={submit} aria-busy={busy}>
      <h2 id="manager-application-title">{t('지점 관리자 신청')}</h2>
      <p className="muted">{t('승인되면 다시 로그인한 뒤 지점 이름, 주소, 사진을 입력해 지점 등록을 신청할 수 있어요.')}</p>
      <fieldset disabled={busy}>
        <label>{t('사업자번호')}<input name="businessNumber" inputMode="numeric" required maxLength={12} placeholder="000-00-00000" autoComplete="off" /></label>
        <label>{t('신청 사유')}<textarea name="reason" required maxLength={500} rows={4} /><small>{t('최대 500자')}</small></label>
      </fieldset>
      {error && <Notice error>{error}</Notice>}
      <div className="action-row">
        <button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('취소')}</button>
        <button type="submit" className="button" disabled={busy}>{t(busy ? '신청 중…' : '신청하기')}</button>
      </div>
    </form>
  </dialog>
}

export default function ManagerApplication({ accessToken }) {
  const { locale, t } = useLanguage()
  const [state, setState] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [open, setOpen] = useState(false)
  const opener = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listMyBranchApplications(accessToken, signal).then((applications) => {
      if (!signal.aborted) setState({ application: applications[0] })
    }).catch(() => { if (!signal.aborted) setState({ error: true }) })
    return () => controller.abort()
  }, [accessToken, attempt])

  const application = state?.application
  const status = applicationStatuses[application?.status]
  const pending = application?.status === 'PENDING'

  function close() {
    setOpen(false)
    opener.current?.focus()
  }

  return <section className="account-panel manager-application" aria-labelledby="manager-application-heading">
    <div className="receipt-heading">
      <h2 id="manager-application-heading">{t('지점 관리자 신청')}</h2>
      {status && <span className={'badge ' + status.tone}>{t(status.label)}</span>}
    </div>
    {!state ? <Notice>{t('신청 내역을 불러오는 중이에요.')}</Notice> : state.error ? <>
      <Notice error>{t('신청 내역을 불러오지 못했어요.')}</Notice>
      <div className="action-row"><button type="button" className="button small secondary" onClick={() => {
        setState(null)
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button></div>
    </> : <>
      <p className="muted">{t(pending ? '신청을 확인하고 있어요. 승인되면 다시 로그인한 뒤 지점 등록을 신청할 수 있어요.'
        : application?.status === 'REJECTED' ? '신청이 거절됐어요. 사유를 확인하고 다시 신청할 수 있어요.'
          : '룸잇에 새 지점을 열고 싶다면 신청해 주세요. 승인되면 지점을 등록하고 공간과 예약 시간을 직접 관리할 수 있어요.')}</p>
      {application && application.status !== 'APPROVED' && <dl className="account-fields">
        <div><dt>{t('사업자번호')}</dt><dd>{businessNumberLabel(application.businessNumber)}</dd></div>
        <div><dt>{t('신청일')}</dt><dd>{dateLabel(application.createdAt, locale)}</dd></div>
        {application.rejectReason && <div><dt>{t('거절 사유')}</dt><dd>{application.rejectReason}</dd></div>}
      </dl>}
      {!pending && <div className="action-row"><button type="button" ref={opener} className="button small" onClick={() => setOpen(true)}>
        {t(application?.status === 'REJECTED' ? '다시 신청' : '신청하기')}</button></div>}
    </>}
    {open && <ApplicationDialog accessToken={accessToken} onClose={close} onSaved={(saved) => {
      setState({ application: saved })
      setOpen(false)
      toast('지점 관리자 신청을 접수했어요.')
    }} />}
  </section>
}
