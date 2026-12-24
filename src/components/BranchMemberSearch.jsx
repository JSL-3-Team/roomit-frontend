import { useId, useState } from 'react'
import { searchAdminMembersByEmail } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { memberRequestError } from '../lib/memberRequestError'
import { Notice } from './ui'

// 서버는 활성 상태의 지점 관리자만 담당자로 받는다.
const canManageBranch = (member) => member.role === 'BRANCH_ADMIN' && member.state === 'ACTIVE'

export default function BranchMemberSearch({ accessToken, selectedMemberId, onSelect, busy }) {
  const { t } = useLanguage()
  const emailId = useId()
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')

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

  return <>
    <form onSubmit={(event) => { event.preventDefault(); search(0) }}>
      <fieldset disabled={searching || busy}>
        <label htmlFor={emailId}>{t('회원 이메일')}</label>
        <div className="branch-admin-search">
          <input id={emailId} type="search" inputMode="email" required maxLength={100} value={keyword}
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
          <div><strong>{member.name}</strong><small>{member.email}</small>
            {!canManageBranch(member) && <small>{t('지점 관리자 권한이 있는 활성 회원만 지정할 수 있어요.')}</small>}</div>
          <button type="button" className="button small secondary" aria-label={t('{email} 선택', { email: member.email })}
            disabled={busy || searching || selectedMemberId === member.id || !canManageBranch(member)} onClick={() => onSelect(member)}>
            {selectedMemberId === member.id ? t('선택됨') : t('선택')}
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
  </>
}
