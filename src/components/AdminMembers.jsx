import { useEffect, useId, useRef, useState } from 'react'
import { listAdminMembers, updateAdminMember, withdrawAdminMember } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { dateLabel } from '../lib/format'
import { navigate } from '../lib/navigation'
import ConfirmButton from './ConfirmButton'
import Pagination from './Pagination'
import { toast } from '../lib/toast'
import { Empty, Link, Notice } from './ui'

const roles = { USER: '일반 회원', BRANCH_ADMIN: '지점 관리자', ADMIN: '관리자' }
const states = { ACTIVE: '활성', SUSPENDED: '정지', WITHDRAWN: '탈퇴' }

function membersUrl(page, keyword, state) {
  const params = new URLSearchParams({ tab: 'members' })
  if (page > 0) params.set('page', page + 1)
  if (keyword) params.set('keyword', keyword)
  if (state) params.set('state', state)
  return '/manager?' + params
}

function MemberEditor({ member, accessToken, onSave }) {
  const { t } = useLanguage()
  const headingId = useId()
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const name = fields.get('name').trim()
    const phoneNumber = fields.get('phoneNumber').trim()
    if (!name || (member.phoneNumber && !phoneNumber)) {
      setError('이름과 기존 전화번호는 공백으로 저장할 수 없어요.')
      return
    }
    const changes = {}
    if (name !== member.name) changes.name = name
    if (phoneNumber && phoneNumber !== member.phoneNumber) changes.phoneNumber = phoneNumber
    for (const key of ['role', 'state']) {
      const value = fields.get(key)
      if (value !== member[key]) changes[key] = value
    }
    if (!Object.keys(changes).length) {
      dialog.current.close()
      return
    }
    setBusy(true)
    setError('')
    try {
      const updated = await updateAdminMember(member.id, changes, accessToken)
      if (updated?.id !== member.id) throw new Error('회원 정보 저장 결과를 확인할 수 없어요.')
      dialog.current?.close()
      onSave(updated)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button type="button" className="button small secondary" aria-label={t('{name} 회원 수정', { name: member.name })}
      onClick={() => {
        setError('')
        dialog.current.querySelector('form').reset()
        dialog.current.showModal()
      }}>{t('수정')}</button>
    <dialog className="account-dialog" ref={dialog} aria-labelledby={headingId}
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <form onSubmit={save} aria-busy={busy}>
        <h2 id={headingId}>{t('회원 정보 수정')}</h2>
        <p>{member.email}</p>
        <fieldset disabled={busy}>
          <label>{t('이름')}<input name="name" required maxLength={100} defaultValue={member.name} /></label>
          <label>{t('전화번호')}<input name="phoneNumber" type="tel" required={Boolean(member.phoneNumber)}
            maxLength={20} defaultValue={member.phoneNumber ?? ''} /></label>
          <div className="field-pair">
            <label>{t('권한')}<select name="role" defaultValue={member.role}>
              {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select></label>
            <label>{t('회원 상태')}<select name="state" defaultValue={member.state}>
              {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select></label>
          </div>
          <p className="fine-print">{t('권한을 바꾸면 이 회원은 로그아웃되고, 다시 로그인해야 해요.')}</p>
        </fieldset>
        {error && <Notice error>{error}</Notice>}
        <div className="action-row">
          <button type="button" className="button secondary" disabled={busy} onClick={() => dialog.current.close()}>{t('닫기')}</button>
          <button type="submit" className="button" disabled={busy}>{busy ? t('저장 중…') : t('변경 사항 저장')}</button>
        </div>
      </form>
    </dialog>
  </>
}

export default function AdminMembers({ auth, params }) {
  const { locale, t } = useLanguage()
  const { accessToken, memberId, retryMemberProfile } = auth
  const number = Number(params.get('page'))
  const page = Number.isInteger(number) && number > 0 && number <= 2_147_483_647 ? number - 1 : 0
  const keyword = params.get('keyword')?.trim().slice(0, 100) ?? ''
  const stateParam = params.get('state')
  const state = Object.hasOwn(states, stateParam) ? stateParam : ''
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listAdminMembers(accessToken, { page, size: 10, keyword, state }, signal)
      .then((data) => { if (!signal.aborted) setResult(data) })
      .catch((failure) => { if (!signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [accessToken, page, keyword, state, attempt])

  function filter(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    navigate(membersUrl(0, fields.get('keyword').trim(), fields.get('state')))
  }

  function onSave(updated) {
    toast('회원 변경 사항을 저장했어요.')
    setResult((previous) => ({ ...previous, content: previous.content.map((member) => member.id === updated.id ? updated : member) }))
    setAttempt((value) => value + 1)
    if (updated.id === memberId) retryMemberProfile()
  }

  return <section className="account-panel account-history" aria-labelledby="admin-members-heading">
    <div className="account-history-heading">
      <h2 id="admin-members-heading">{t('회원 관리')}</h2>
      {result && <strong>{t('전체 {count}건', { count: result.totalElements.toLocaleString(locale) })}</strong>}
    </div>
    <form className="admin-reservation-filters admin-member-filters" onSubmit={filter}>
      <label>{t('검색어')}<input name="keyword" type="search" maxLength={100} defaultValue={keyword}
        placeholder={t('이름, 이메일, 전화번호')} /></label>
      <label>{t('회원 상태')}<select name="state" defaultValue={state}>
        <option value="">{t('전체')}</option>
        {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select></label>
      <button className="button small secondary" type="submit">{t('검색')}</button>
      {(keyword || state) && <Link to={membersUrl(0)} className="button small secondary">{t('필터 초기화')}</Link>}
    </form>
    {error ? <>
      <Notice error>{error}</Notice>
      <div className="action-row"><button type="button" className="button secondary" onClick={() => {
        setError('')
        setAttempt((value) => value + 1)
      }}>{t('다시 시도')}</button></div>
    </> : !result ? <Notice>{t('회원 목록을 불러오는 중이에요.')}</Notice>
      : result.content.length ? <ul className="account-history-list admin-member-list">
        {result.content.map((member) => <li key={member.id}>
          <div className="account-history-space">
            <h3>{member.name}</h3>
            <p>{member.email}{member.phoneNumber && ' · ' + member.phoneNumber}</p>
            {member.createdAt && <p>{t('가입일')} {dateLabel(member.createdAt, locale)}</p>}
          </div>
          <div className="account-history-actions">
            <div className="admin-member-badges">
              <span className="badge gray">{t(roles[member.role] ?? member.role)}</span>
              <span className={'badge ' + (member.state === 'ACTIVE' ? 'green' : 'gray')}>{t(states[member.state] ?? member.state)}</span>
            </div>
            <MemberEditor member={member} accessToken={accessToken} onSave={onSave} />
            {member.state !== 'WITHDRAWN' && member.id !== memberId && <ConfirmButton label="탈퇴 처리" title="회원 탈퇴 처리"
              ariaLabel={t('{name} 회원 탈퇴 처리', { name: member.name })}
              description={t('{name}님을 탈퇴 처리할까요? 이 회원은 더 이상 로그인할 수 없어요.', { name: member.name })} action={async () => {
                await withdrawAdminMember(member.id, accessToken)
                toast('회원을 탈퇴 처리했어요.')
                setAttempt((value) => value + 1)
              }} />}
          </div>
        </li>)}
      </ul> : <Empty title={t('검색 결과가 없어요.')}>
        {page > 0 && <Link to={membersUrl(0, keyword, state)}>{t('목록으로 돌아가기')}</Link>}
      </Empty>}
    {result && !error && <Pagination page={page} totalPages={result.totalPages}
      href={(target) => membersUrl(target, keyword, state)} />}
  </section>
}
