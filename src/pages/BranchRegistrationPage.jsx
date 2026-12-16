import { useCallback, useState } from 'react'
import { branchCoordinates } from '../api/kakaoMaps'
import { createBranch, updateBranch } from '../api/roomit'
import BranchOperations from '../components/BranchOperations'
import BranchAddressSearch from '../components/BranchAddressSearch'
import { Empty, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { navigate } from '../lib/navigation'

const branchStatuses = { OPEN: '운영 중', CLOSED: '운영 중단', TERMINATED: '운영 종료' }

function AdminOnly({ auth, returnTo, children }) {
  if (!auth.memberName) return <>
    <Notice>지점을 관리하려면 관리자 계정으로 로그인해 주세요.</Notice>
    <div className="action-row"><Link to={'/login?' + new URLSearchParams({ returnTo })} className="button">로그인</Link></div>
  </>
  if (auth.checkingRole) return <Notice>관리자 권한을 확인하고 있어요.</Notice>
  if (auth.roleUnavailable) return <Notice error>관리자 권한을 확인할 수 없어요. 다시 접속해 주세요.</Notice>
  if (!auth.canRegisterBranch) return <Notice error>지점 관리는 관리자만 할 수 있어요.</Notice>
  return children
}

function BranchForm({ auth, branch }) {
  const [{ address, addressDetail, coordinates }, setLocation] = useState({
    address: branch?.address ?? '',
    addressDetail: branch?.addressDetail ?? '',
    coordinates: branchCoordinates(branch?.latitude, branch?.longitude),
  })
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [createdId, setCreatedId] = useState(null)
  const editing = Boolean(branch)
  const selectAddress = useCallback(({ address, latitude, longitude }) => {
    setLocation((previous) => ({
      address,
      addressDetail: previous.address && previous.address !== address ? '' : previous.addressDetail,
      coordinates: { latitude, longitude },
    }))
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy || !address || !coordinates) return
    const fields = new FormData(event.currentTarget)
    const body = {
      name: fields.get('name').trim(),
      address,
      addressDetail: addressDetail.trim() || null,
      ...coordinates,
      phoneNumber: fields.get('phoneNumber').trim() || null,
      reservationUrl: fields.get('reservationUrl').trim() || null,
    }

    setFeedback(null)
    setBusy(true)
    try {
      const saved = editing
        ? await updateBranch(branch.id, { ...body, status: fields.get('status') }, auth.accessToken)
        : await createBranch(body, auth.accessToken)
      const savedDetail = saved.addressDetail?.trim() || null
      const detailConfirmed = savedDetail === body.addressDetail && (!branch?.addressDetail || Object.hasOwn(saved, 'addressDetail'))

      if (!editing && detailConfirmed) {
        navigate('/branches/' + saved.id + '/edit', { replace: true })
        return
      }
      setLocation((previous) => ({
        address: saved.address,
        addressDetail: detailConfirmed ? savedDetail ?? '' : previous.addressDetail,
        coordinates: branchCoordinates(saved.latitude, saved.longitude) ?? (saved.address === previous.address ? previous.coordinates : null),
      }))
      if (!editing) setCreatedId(saved.id)
      setFeedback(detailConfirmed ? { text: '지점 정보를 저장했어요.' }
        : { text: '지점 정보는 저장됐지만, 상세주소 저장 여부는 서버 응답에서 확인할 수 없어요.', error: true })
    } catch (error) {
      const text = error.status === 401 ? '로그인이 만료됐어요. 다시 로그인해 주세요.'
        : error.status === 403 ? '지점 관리 권한이 없어요.'
          : error.status === 405 && editing ? '연결된 서버에서 지점 수정 기능을 사용할 수 없어요.'
          : error instanceof TypeError ? '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.' : error.message
      setFeedback({ text, error: true })
    } finally {
      setBusy(false)
    }
  }

  if (createdId) return <>
    <Notice error={feedback?.error}>{feedback?.text}</Notice>
    <div className="action-row"><Link className="button" to={'/branches/' + createdId + '/edit'}>등록한 지점 수정</Link></div>
  </>

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <label>지점 이름<input name="name" required maxLength={100} defaultValue={branch?.name} /></label>
      <BranchAddressSearch address={address} addressDetail={addressDetail} onSelect={selectAddress}
        onDetailChange={(value) => setLocation((previous) => ({ ...previous, addressDetail: value }))} />
      {address && !coordinates && <Notice>이 주소의 위치를 확인하려면 주소 찾기에서 다시 선택해 주세요.</Notice>}
      <label>전화번호 (선택)<input name="phoneNumber" type="tel" maxLength={20} defaultValue={branch?.phoneNumber ?? ''} /></label>
      <label>예약 링크 (선택)<input name="reservationUrl" type="url" maxLength={500} defaultValue={branch?.reservationUrl ?? ''} /></label>
      {editing && <label>운영 상태<select name="status" defaultValue={branch.status}>
        {Object.entries(branchStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>}
      {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
      <button type="submit" className="button full" disabled={!address || !coordinates}>{busy ? '저장 중…' : editing ? '변경 사항 저장' : '지점 등록'}</button>
    </fieldset>
  </form>
}

function BranchEditor({ id, auth }) {
  const { branches, loading, error } = useBranches(id)
  if (loading) return <Notice>지점 정보를 불러오는 중이에요.</Notice>
  if (error) return <Notice error>{error}</Notice>
  const branch = branches[0]
  if (!branch) return <Empty title="지점을 찾을 수 없어요." />
  return <div className="admin-branch-grid">
    <section className="panel">
      <div className="section-head"><h2>지점 정보</h2><Link to={'/branches/' + id} className="button small secondary">상세 보기</Link></div>
      <BranchForm auth={auth} branch={branch} />
    </section>
    <BranchOperations id={id} accessToken={auth.accessToken} />
  </div>
}

function ManagedBranchList() {
  const { branches, loading, error } = useBranches()
  if (loading) return <Notice>지점을 불러오는 중이에요.</Notice>
  if (error) return <Notice error>{error}</Notice>
  if (!branches.length) return <Empty title="등록된 지점이 없어요." />
  return <ul className="admin-branch-list">{branches.map((branch) => <li className="panel" key={branch.id}>
    <div><h2>{branch.name}</h2><p>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</p><span className="badge gray">{branchStatuses[branch.status] ?? branch.status}</span></div>
    <Link className="button small secondary" to={'/branches/' + branch.id + '/edit'}>수정</Link>
  </li>)}</ul>
}

export function AdminBranchesPage({ auth }) {
  return <div className="container page">
    <div className="section-head">
      <h1>지점 관리</h1>
      {auth.canRegisterBranch && <Link className="button" to="/branches/new">지점 등록</Link>}
    </div>
    <AdminOnly auth={auth} returnTo="/admin/branches"><ManagedBranchList /></AdminOnly>
  </div>
}

export default function BranchRegistrationPage({ auth, id }) {
  const path = id ? '/branches/' + id + '/edit' : '/branches/new'
  return <div className="container page">
    <Link className="back-link" to="/admin/branches">← 지점 관리</Link>
    <h1>{id ? '지점 수정' : '지점 등록'}</h1>
    <AdminOnly auth={auth} returnTo={path}>
      {id ? <BranchEditor id={id} auth={auth} /> : <section className="panel auth"><BranchForm auth={auth} /></section>}
    </AdminOnly>
  </div>
}
