import { useLanguage } from '../i18n/language'
import { useCallback, useId, useState } from 'react'
import { branchCoordinates } from '../api/kakaoMaps'
import { createBranch, getBranch, updateBranch, updateBranchAdmin, updateBranchStatus, uploadBranchImages } from '../api/roomit'
import AdminOnly from '../components/AdminOnly'
import BranchAdminForm from '../components/BranchAdminForm'
import BranchHolidays from '../components/BranchHolidays'
import BranchHours from '../components/BranchHours'
import BranchPhoto from '../components/BranchPhoto'
import BranchSpaces from '../components/BranchSpaces'
import BranchAddressSearch from '../components/BranchAddressSearch'
import BranchImagesField from '../components/BranchImagesField'
import BranchMemberSearch from '../components/BranchMemberSearch'
import { Empty, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import useBranchSetup from '../data/useBranchSetup'
import { branchAccessMessages, branchStatuses, branchStatusTones } from '../lib/branchAdmin'
import { getBranchPhotos } from '../lib/branchPhotos'
import { memberRequestError } from '../lib/memberRequestError'
import { navigate } from '../lib/navigation'
import './BranchAdmin.css'
import './MyPage.css'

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
      <div className="console-save"><button type="submit" className="button" disabled={!files.length}>{busy ? t('사진 업로드 중…') : t('사진 저장')}</button></div>
    </fieldset>
  </form>
}

function BranchForm({ auth, branch, onSave }) {
  const { t } = useLanguage()
  const formId = useId()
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
  const [manager, setManager] = useState(null)
  const [managerError, setManagerError] = useState('')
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
    if (busy || !address || !coordinates || (!editing && !manager)) return
    const fields = new FormData(event.currentTarget)
    const body = {
      name: fields.get('name').trim(),
      address,
      addressDetail: addressDetail.trim() || null,
      ...coordinates,
      phoneNumber: fields.get('phoneNumber').trim() || null,
    }
    setFeedback(null)
    setBusy(true)
    try {
      const saved = editing
        ? await updateBranch(branch.id, { ...body, status: branch.status }, auth.accessToken)
        : await createBranch(body, auth.accessToken)
      const savedDetail = saved.addressDetail?.trim() || null
      const detailConfirmed = savedDetail === body.addressDetail && (!branch?.addressDetail || Object.hasOwn(saved, 'addressDetail'))

      if (!editing) {
        let assignmentError = ''
        try {
          await updateBranchAdmin(saved.id, manager.id, auth.accessToken)
        } catch (error) {
          assignmentError = memberRequestError(error, '연결된 서버에서 지점 관리자를 지정할 수 없어요.')
          setManagerError(assignmentError)
        }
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
        if (!assignmentError && !imageError && detailConfirmed) {
          navigate('/branches/' + saved.id + '/edit?menu=spaces', { replace: true })
          return
        }
        setCreatedBranch(saved)
      }
      setLocation((previous) => ({
        address: saved.address,
        addressDetail: detailConfirmed ? savedDetail ?? '' : previous.addressDetail,
        coordinates: branchCoordinates(saved.latitude, saved.longitude) ?? (saved.address === previous.address ? previous.coordinates : null),
      }))
      onSave?.(saved)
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
    {managerError && <BranchAdminForm branch={createdBranch} accessToken={auth.accessToken}
      initialMember={manager} initialError={managerError} />}
    {photoError && <BranchImagesForm branch={createdBranch} accessToken={auth.accessToken} initialFiles={files} initialError={photoError} />}
    <div className="action-row"><Link className="button" to={'/branches/' + createdBranch.id + '/edit'}>{t('등록한 지점 수정')}</Link></div>
  </>

  const info = <form id={formId} onSubmit={submit}>
    <fieldset disabled={busy}>
      <label>{t('지점 이름')}<input name="name" required maxLength={100} defaultValue={branch?.name} /></label>
      <BranchAddressSearch address={address} addressDetail={addressDetail} onSelect={selectAddress}
        onDetailChange={(value) => setLocation((previous) => ({ ...previous, addressDetail: value }))} />
      {address && !coordinates && <Notice>{t('이 주소의 위치를 확인하려면 주소 찾기에서 다시 선택해 주세요.')}</Notice>}
      <label>{t('전화번호 (선택)')}<input name="phoneNumber" type="tel" maxLength={20} defaultValue={branch?.phoneNumber ?? ''} /></label>
    </fieldset>
  </form>
  const save = <>
    {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
    <div className="console-save"><button type="submit" form={formId} className="button" disabled={busy || !address || !coordinates || (!editing && !manager)}>
      {busy ? t('저장 중…') : editing ? t('변경 사항 저장') : t('지점 등록')}
    </button></div>
  </>

  if (editing) return <section className="console-panel">
    <div className="console-panel-head"><div><h2>{t('기본 정보')}</h2><p>{t('손님에게 보이는 지점 이름과 위치, 연락처예요.')}</p></div></div>
    {info}{save}
  </section>

  return <div className="console-form">
    <section className="console-panel"><h2>{t('기본 정보')}</h2>{info}</section>
    <section className="console-panel"><h2>{t('지점 사진')}</h2>
      <fieldset disabled={busy}><BranchImagesField files={files} onChange={setFiles} /></fieldset>
    </section>
    <section className="console-panel"><h2>{t('지점 관리자')}</h2>
      <BranchMemberSearch accessToken={auth.accessToken} selectedMemberId={manager?.id} onSelect={setManager} busy={busy} />
      {manager && <div className="branch-admin-selection branch-admin-assignment">
        <div aria-live="polite"><strong>{manager.name}</strong><p>{manager.email}</p></div>
        <button type="button" className="button small secondary" disabled={busy} onClick={() => setManager(null)}>{t('선택 취소')}</button>
      </div>}
    </section>
    {!manager && <p className="muted">{t('지점을 등록하려면 지점 관리자를 선택해 주세요.')}</p>}
    {save}
  </div>
}

const menus = [
  { key: 'info', title: '기본 정보', adminOnly: true },
  { key: 'photos', title: '지점 사진', adminOnly: true },
  { key: 'spaces', title: '공간·요금' },
  { key: 'hours', title: '운영시간' },
  { key: 'holidays', title: '휴무일' },
  { key: 'manager', title: '지점 관리자', adminOnly: true },
]

function StatusControl({ branch, accessToken, onSave }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function change(status) {
    if (status !== 'OPEN' && !window.confirm(t("지점을 '{status}' 상태로 바꾸면 새 예약을 받지 않아요. 바꿀까요?", { status: t(branchStatuses[status]) }))) return
    setBusy(true)
    setError('')
    try {
      onSave(await updateBranchStatus(branch.id, status, accessToken))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="branch-status">
    <select aria-label={t('운영 상태')} value={branch.status} disabled={busy} data-status={branch.status} onChange={(event) => change(event.target.value)}>
      {Object.entries(branchStatuses).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
    </select>
    {error && <Notice error>{error}</Notice>}
  </div>
}

function BranchConsole({ initialBranch, auth, params }) {
  const { t } = useLanguage()
  const [branch, setBranch] = useState(initialBranch)
  const setup = useBranchSetup(branch.id)
  const visible = menus.filter((menu) => auth.isAdmin || !menu.adminOnly)
  const active = (visible.find((menu) => menu.key === params.get('menu')) ?? visible[0]).key
  const path = '/branches/' + branch.id + '/edit?menu='
  const ready = !setup.loading && !setup.error
  const missing = { spaces: ready && !setup.spaces.length, hours: ready && !setup.openDays }
  const merge = (saved) => setBranch((previous) => ({ ...previous, ...saved, id: previous.id }))
  const setupPanel = (panel) => setup.loading ? <Notice>{t('지점 정보를 불러오는 중이에요.')}</Notice>
    : setup.error ? <Notice error>{setup.error}</Notice> : panel
  const panels = {
    info: <BranchForm auth={auth} branch={branch} onSave={merge} />,
    photos: <section className="console-panel">
      <div className="console-panel-head"><div><h2>{t('지점 사진')}</h2><p>{t('첫 번째 사진이 목록과 지도에 대표로 보여요.')}</p></div></div>
      <BranchImagesForm branch={initialBranch} accessToken={auth.accessToken} />
    </section>,
    spaces: setupPanel(<BranchSpaces branchId={branch.id} auth={auth} setup={setup} />),
    hours: setupPanel(<BranchHours branchId={branch.id} auth={auth} setup={setup} />),
    holidays: <BranchHolidays branchId={branch.id} auth={auth} />,
    manager: <BranchAdminForm branch={initialBranch} accessToken={auth.accessToken} />,
  }

  return <>
    <header className="branch-head">
      <BranchPhoto src={branch.image} />
      <div><h1>{branch.name}</h1><p>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</p></div>
      {auth.isAdmin ? <StatusControl branch={branch} accessToken={auth.accessToken} onSave={merge} />
        : <span className={'badge ' + (branchStatusTones[branch.status] ?? 'gray')}>{t(branchStatuses[branch.status] ?? branch.status)}</span>}
      <Link to={'/branches/' + branch.id} className="button small secondary">{t('손님 화면 보기')}</Link>
    </header>
    {(missing.spaces || missing.hours) && <Notice>{t(missing.spaces && missing.hours ? '공간과 운영시간을 등록해야 예약을 받을 수 있어요.'
      : missing.spaces ? '공간을 추가해야 예약을 받을 수 있어요.' : '운영시간을 설정해야 예약을 받을 수 있어요.')}</Notice>}
    <div className="console-layout">
      <nav className="console-menu" aria-label={t('지점 관리 메뉴')}>
        {visible.map(({ key, title }) => <Link key={key} to={path + key} aria-current={key === active ? 'page' : undefined}>
          {t(title)}{missing[key] && <small>{t('필요')}</small>}
        </Link>)}
      </nav>
      {/* 메뉴를 옮겨도 저장하지 않은 입력이 남도록 숨기기만 한다. */}
      <div>{visible.map(({ key }) => <div key={key} hidden={key !== active}>{panels[key]}</div>)}</div>
    </div>
  </>
}

function BranchEditor({ id, auth, params }) {
  const { t } = useLanguage()
  const { branches, loading, error } = useBranches(id)
  if (loading) return <Notice>{t('지점 정보를 불러오는 중이에요.')}</Notice>
  if (error) return <Notice error>{error}</Notice>
  if (!branches.length) return <Empty title={t('지점을 찾을 수 없어요.')} />
  return <BranchConsole initialBranch={branches[0]} auth={auth} params={params} />
}

export default function BranchRegistrationPage({ auth, id, params }) {
  const { t } = useLanguage()
  const path = id ? '/branches/' + id + '/edit' + (params.size ? '?' + params : '') : '/branches/new'
  return <div className="container page console">
    <Link className="back-link" to="/admin/branches">{t('← 지점 관리')}</Link>
    {!id && <h1>{t('지점 등록')}</h1>}
    <AdminOnly auth={auth} allowed={id ? auth.canManageReservations : auth.isAdmin} returnTo={path} {...branchAccessMessages}>
      {id ? <BranchEditor id={id} auth={auth} params={params} /> : <BranchForm auth={auth} />}
    </AdminOnly>
  </div>
}
