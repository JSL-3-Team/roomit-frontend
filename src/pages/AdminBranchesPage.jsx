import { useState } from 'react'
import AdminOnly from '../components/AdminOnly'
import BranchPhoto from '../components/BranchPhoto'
import { Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import useBranchSetup from '../data/useBranchSetup'
import { useLanguage } from '../i18n/language'
import { branchAccessMessages, branchStatuses, branchStatusTones } from '../lib/branchAdmin'
import './BranchAdmin.css'

const step = 20

function BranchRow({ branch }) {
  const { t } = useLanguage()
  const setup = useBranchSetup(branch.id)
  const path = '/branches/' + branch.id + '/edit'
  const unknown = setup.loading ? '…' : '-'
  const ready = !setup.loading && !setup.error
  return <tr>
    <td data-main><Link to={path} className="branch-cell">
      <BranchPhoto src={branch.image} loading="lazy" />
      <span><strong>{branch.name}</strong><small>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</small></span>
    </Link></td>
    <td data-label={t('상태')}><span className={'badge ' + (branchStatusTones[branch.status] ?? 'gray')}>{t(branchStatuses[branch.status] ?? branch.status)}</span></td>
    <td data-label={t('공간')}>{!ready ? unknown : setup.spaces.length ? t('{count}개', { count: setup.spaces.length })
      : <Link className="console-warning" to={path + '?menu=spaces'}>{t('등록 필요')}</Link>}</td>
    <td data-label={t('운영시간')}>{!ready ? unknown : setup.openDays ? t('주 {count}일', { count: setup.openDays })
      : <Link className="console-warning" to={path + '?menu=hours'}>{t('설정 필요')}</Link>}</td>
    <td data-label={t('전화번호')}>{branch.phoneNumber || '-'}</td>
    <td data-action>{branch.status !== 'PENDING' && <Link className="button small secondary" to={path + '?menu=reservations'} aria-label={t('{name} 예약 보기', { name: branch.name })}>{t('예약 보기')}</Link>}<Link className="button small secondary" to={path} aria-label={t('{name} 관리', { name: branch.name })}>{t('관리')}</Link></td>
  </tr>
}

function BranchTable({ auth }) {
  const { locale, t } = useLanguage()
  const { branches, loading, error } = useBranches(undefined, auth.accessToken)
  const [status, setStatus] = useState('')
  const [keyword, setKeyword] = useState('')
  const [limit, setLimit] = useState(step)
  if (loading) return <Notice>{t('지점을 불러오는 중이에요.')}</Notice>
  if (error) return <Notice error>{error}</Notice>

  if (!auth.isAdmin && !branches.length) return <div className="console-empty">
    <strong>{t('아직 맡은 지점이 없어요.')}</strong>
    <p>{t('운영할 지점을 신청해 주세요. 전체 관리자가 승인하면 손님에게 보여요.')}</p>
    <Link className="button" to="/branches/new">{t('새 지점 등록 신청')}</Link>
  </div>

  const query = keyword.trim().toLowerCase()
  const found = branches.filter((branch) => [branch.name, branch.address].join(' ').toLowerCase().includes(query))
  const filtered = found.filter((branch) => !status || branch.status === status)

  return <>
    <div className="console-toolbar">
      <div className="console-tabs" role="group" aria-label={t('운영 상태')}>
        {[['', '전체'], ...Object.entries(branchStatuses)].map(([value, label]) => <button key={value} type="button" aria-pressed={status === value}
          onClick={() => { setStatus(value); setLimit(step) }}>{t(label)} <span>{found.filter((branch) => !value || branch.status === value).length.toLocaleString(locale)}</span></button>)}
      </div>
      <input type="search" aria-label={t('지점 검색')} placeholder={t('지점 이름, 주소')} value={keyword}
        onChange={(event) => { setKeyword(event.target.value); setLimit(step) }} />
    </div>
    {filtered.length ? <table className="console-table branch-table">
      <thead><tr><th>{t('지점')}</th><th>{t('상태')}</th><th>{t('공간')}</th><th>{t('운영시간')}</th><th>{t('전화번호')}</th><th><span className="sr-only">{t('관리')}</span></th></tr></thead>
      <tbody>{filtered.slice(0, limit).map((branch) => <BranchRow key={branch.id} branch={branch} />)}</tbody>
    </table> : <div className="console-empty"><strong>{t(branches.length ? '조건에 맞는 지점이 없어요.' : '등록된 지점이 없어요.')}</strong></div>}
    {filtered.length > limit && <button type="button" className="button secondary full console-more" onClick={() => setLimit(limit + step)}>{t('더 보기')}</button>}
  </>
}

export default function AdminBranchesPage({ auth }) {
  const { t } = useLanguage()
  return <div className="container page console">
    <header className="console-head">
      <h1>{t('지점 관리')}</h1>
      {auth.canManageBranches && <Link className="button" to="/branches/new">{t(auth.isAdmin ? '지점 등록' : '새 지점 등록 신청')}</Link>}
    </header>
    <AdminOnly auth={auth} allowed={auth.canManageBranches} returnTo="/admin/branches" {...branchAccessMessages}><BranchTable auth={auth} /></AdminOnly>
  </div>
}
