import { useLanguage } from '../i18n/language'
import { useCallback, useState } from 'react'
import { branchCoordinates } from '../api/kakaoMaps'
import { createBranch, getBranch, updateBranch, uploadBranchImages } from '../api/roomit'
import AdminOnly from '../components/AdminOnly'
import BranchAdminForm from '../components/BranchAdminForm'
import BranchOperations from '../components/BranchOperations'
import BranchAddressSearch from '../components/BranchAddressSearch'
import BranchImagesField from '../components/BranchImagesField'
import { Empty, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { getBranchPhotos } from '../lib/branchPhotos'
import { navigate } from '../lib/navigation'

const branchStatuses = { OPEN: '운영 중', CLOSED: '운영 중단', TERMINATED: '운영 종료' }

const branchAccessMessages = {
  loginMessage: '지점을 관리하려면 관리자 계정으로 로그인해 주세요.',
  deniedMessage: '지점 관리는 관리자만 할 수 있어요.',
}

function photoUploadError(error) {
  if (error.status === 404 || error.status === 405) return '서버에서 지점 사진 업로드를 사용할 수 없어요.'
  if (error.status === 413) return '사진 파일이 너무 커요. 용량을 줄여 다시 시도해 주세요.'
  if (error instanceof TypeError) return '사진 업로드 결과를 확인할 수 없어요. 지점 상세에서 사진을 먼저 확인해 주세요.'
  return error.message
}

function BranchImagesForm({ branch, accessToken, initialFiles = [], initialError }) {
  const { t } = useLanguage()
  const [files, setFiles] = useState(initialFiles)
  const [savedPhotos, setSavedPhotos] = useState(() => getBranchPhotos(branch))
  const [feedback, setFeedback] = useState(initialError ? { text: initialError, error: true } : null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy || !files.length) return
    setBusy(true)
    setFeedback(null)
    try {
      await uploadBranchImages(branch.id, files, accessToken)
      setFiles([])
      const updated = await getBranch(branch.id).catch(() => null)
      const photos = updated ? getBranchPhotos(updated) : []
      if (updated && photos.some((photo) => !savedPhotos.includes(photo))) {
        setSavedPhotos(photos)
        setFeedback({ text: '지점 사진을 저장했어요.' })
      } else {
        setFeedback({ text: '업로드는 완료됐지만 저장된 사진을 조회할 수 없어요.', error: true })
      }
    } catch (error) {
      setFeedback({ text: photoUploadError(error), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <BranchImagesField files={files} onChange={setFiles} savedPhotos={savedPhotos} />
      {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
      <button type="submit" className="button full" disabled={!files.length}>{busy ? t('사진 업로드 중…') : t('사진 저장')}</button>
    </fieldset>
  </form>
}

function BranchForm({ auth, branch }) {
  const { t } = useLanguage()
  const [{ address, addressDetail, coordinates }, setLocation] = useState({
    address: branch?.address ?? '',
    addressDetail: branch?.addressDetail ?? '',
    coordinates: branchCoordinates(branch?.latitude, branch?.longitude),
  })
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [createdBranch, setCreatedBranch] = useState(null)
  const [files, setFiles] = useState([])
  const [photoError, setPhotoError] = useState('')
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

      if (!editing) {
        let imageError = ''
        if (files.length) {
          try {
            await uploadBranchImages(saved.id, files, auth.accessToken)
            setFiles([])
          } catch (error) {
            imageError = photoUploadError(error)
            setPhotoError(imageError)
          }
        }
        if (!imageError && detailConfirmed) {
          navigate('/branches/' + saved.id + '/edit', { replace: true })
          return
        }
        setCreatedBranch(saved)
      }
      setLocation((previous) => ({
        address: saved.address,
        addressDetail: detailConfirmed ? savedDetail ?? '' : previous.addressDetail,
        coordinates: branchCoordinates(saved.latitude, saved.longitude) ?? (saved.address === previous.address ? previous.coordinates : null),
      }))
      setFeedback(detailConfirmed ? { text: '지점 정보를 저장했어요.' }
        : { text: '지점 정보는 저장됐지만, 상세주소 저장 여부는 서버 응답에서 확인할 수 없어요.', error: true })
    } catch (error) {
      const text = error.status === 401 ? t('로그인이 만료됐어요. 다시 로그인해 주세요.')
        : error.status === 403 ? t('지점 관리 권한이 없어요.')
          : error.status === 405 && editing ? t('연결된 서버에서 지점 수정 기능을 사용할 수 없어요.')
          : error instanceof TypeError ? t('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.') : error.message
      setFeedback({ text, error: true })
    } finally {
      setBusy(false)
    }
  }

  if (createdBranch) return <>
    <Notice error={feedback?.error}>{feedback?.text}</Notice>
    {photoError && <BranchImagesForm branch={createdBranch} accessToken={auth.accessToken} initialFiles={files} initialError={photoError} />}
    <div className="action-row"><Link className="button" to={'/branches/' + createdBranch.id + '/edit'}>{t('등록한 지점 수정')}</Link></div>
  </>

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <label>{t('지점 이름')}<input name="name" required maxLength={100} defaultValue={branch?.name} /></label>
      <BranchAddressSearch address={address} addressDetail={addressDetail} onSelect={selectAddress}
        onDetailChange={(value) => setLocation((previous) => ({ ...previous, addressDetail: value }))} />
      {address && !coordinates && <Notice>{t('이 주소의 위치를 확인하려면 주소 찾기에서 다시 선택해 주세요.')}</Notice>}
      <label>{t('전화번호 (선택)')}<input name="phoneNumber" type="tel" maxLength={20} defaultValue={branch?.phoneNumber ?? ''} /></label>
      <label>{t('예약 링크 (선택)')}<input name="reservationUrl" type="url" maxLength={500} defaultValue={branch?.reservationUrl ?? ''} /></label>
      {!editing && <BranchImagesField files={files} onChange={setFiles} />}
      {editing && <label>{t('운영 상태')}<select name="status" defaultValue={branch.status}>
        {Object.entries(branchStatuses).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select></label>}
      {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
      <button type="submit" className="button full" disabled={!address || !coordinates}>{busy ? t('저장 중…') : editing ? t('변경 사항 저장') : t('지점 등록')}</button>
    </fieldset>
  </form>
}

function BranchEditor({ id, auth }) {
  const { t } = useLanguage()
  const { branches, loading, error } = useBranches(id)
  if (loading) return <Notice>{t('지점 정보를 불러오는 중이에요.')}</Notice>
  if (error) return <Notice error>{error}</Notice>
  const branch = branches[0]
  if (!branch) return <Empty title={t('지점을 찾을 수 없어요.')} />
  return <div className="admin-operations">
    <section className="panel">
      <div className="section-head"><h2>{t('지점 정보')}</h2><Link to={'/branches/' + id} className="button small secondary">{t('상세 보기')}</Link></div>
      <BranchForm auth={auth} branch={branch} />
    </section>
    <BranchAdminForm branch={branch} accessToken={auth.accessToken} />
    <section className="panel">
      <h2>{t('지점 사진')}</h2>
      <BranchImagesForm branch={branch} accessToken={auth.accessToken} />
    </section>
    <BranchOperations id={id} accessToken={auth.accessToken} />
  </div>
}

function ManagedBranchList() {
  const { t } = useLanguage()
  const { branches, loading, error } = useBranches()
  if (loading) return <Notice>{t('지점을 불러오는 중이에요.')}</Notice>
  if (error) return <Notice error>{error}</Notice>
  if (!branches.length) return <Empty title={t('등록된 지점이 없어요.')} />
  return <ul className="admin-branch-list">{branches.map((branch) => <li className="panel" key={branch.id}>
    <div><h2>{branch.name}</h2><p>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</p><span className="badge gray">{t(branchStatuses[branch.status] ?? branch.status)}</span></div>
    <Link className="button small secondary" to={'/branches/' + branch.id + '/edit'}>{t('수정')}</Link>
  </li>)}</ul>
}

export function AdminBranchesPage({ auth }) {
  const { t } = useLanguage()
  return <div className="container page">
    <div className="section-head">
      <h1>{t('지점 관리')}</h1>
      {auth.isAdmin && <Link className="button" to="/branches/new">{t('지점 등록')}</Link>}
    </div>
    <AdminOnly auth={auth} returnTo="/admin/branches" {...branchAccessMessages}><ManagedBranchList /></AdminOnly>
  </div>
}

export default function BranchRegistrationPage({ auth, id }) {
  const { t } = useLanguage()
  const path = id ? '/branches/' + id + '/edit' : '/branches/new'
  return <div className={'container page' + (id ? ' admin-branch-editor' : '')}>
    <Link className="back-link" to="/admin/branches">{t('← 지점 관리')}</Link>
    <h1>{id ? t('지점 수정') : t('지점 등록')}</h1>
    <AdminOnly auth={auth} returnTo={path} {...branchAccessMessages}>
      {id ? <BranchEditor id={id} auth={auth} /> : <section className="panel auth"><BranchForm auth={auth} /></section>}
    </AdminOnly>
  </div>
}
