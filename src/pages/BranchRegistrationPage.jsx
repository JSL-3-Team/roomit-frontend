import { useState } from 'react'
import { createBranch } from '../api/roomit'
import { Link, Notice } from '../components/ui'
import { demoMode } from '../lib/sessionData'

function RegistrationForm({ accessToken }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [branch, setBranch] = useState(null)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const body = {
      name: fields.get('name').trim(),
      address: fields.get('address').trim(),
      latitude: Number(fields.get('latitude')),
      longitude: Number(fields.get('longitude')),
      phoneNumber: fields.get('phoneNumber').trim() || null,
      googlePlaceId: fields.get('googlePlaceId').trim() || null,
      reservationUrl: fields.get('reservationUrl').trim() || null,
    }
    setError('')
    setBusy(true)
    try {
      setBranch(await createBranch(body, accessToken))
    } catch (error) {
      if (error.status === 401) setError('로그인이 만료됐어요. 다시 로그인해 주세요.')
      else if (error.status === 403) setError('지점 등록은 관리자만 할 수 있어요.')
      else if (error instanceof TypeError) setError('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.')
      else setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (branch) return <>
    <Notice>{branch.name} 지점을 등록했어요.</Notice>
    <div className="action-row"><Link to={`/branches/${branch.id}`} className="button">등록한 지점 보기</Link></div>
  </>

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <label>지점 이름<input name="name" required maxLength={100} /></label>
      <label>주소<input name="address" required maxLength={300} /></label>
      <label>위도<input name="latitude" type="number" required min={-90} max={90} step="any" /></label>
      <label>경도<input name="longitude" type="number" required min={-180} max={180} step="any" /></label>
      <label>전화번호 (선택)<input name="phoneNumber" type="tel" maxLength={20} /></label>
      <label>Google 장소 ID (선택)<input name="googlePlaceId" maxLength={300} /></label>
      <label>예약 링크 (선택)<input name="reservationUrl" type="url" maxLength={500} /></label>
      {error && <Notice error>{error}</Notice>}
      <button type="submit" className="button full">{busy ? '등록 중…' : '지점 등록'}</button>
    </fieldset>
  </form>
}

export default function BranchRegistrationPage({ auth }) {
  let content
  if (demoMode) content = <Notice>지점 등록은 API 모드에서 사용할 수 있어요.</Notice>
  else if (!auth.memberName) content = <>
    <Notice>지점을 등록하려면 관리자 계정으로 로그인해 주세요.</Notice>
    <div className="action-row"><Link to="/login" className="button">로그인</Link></div>
  </>
  else if (auth.checkingRole) content = <Notice>관리자 권한을 확인하고 있어요.</Notice>
  else if (auth.roleUnavailable) content = <Notice error>관리자 권한을 확인할 수 없어요. 페이지를 새로고침해 주세요.</Notice>
  else if (!auth.canRegisterBranch) content = <Notice error>지점 등록은 관리자만 할 수 있어요.</Notice>
  else content = <RegistrationForm accessToken={auth.accessToken} />

  return <div className="container page">
    <section className="panel auth">
      <h1>지점 등록</h1>
      {content}
    </section>
  </div>
}
