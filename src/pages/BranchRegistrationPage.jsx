import { useLanguage } from '../i18n/language'
import { useCallback, useId, useState } from 'react'
import { branchCoordinates } from '../api/kakaoMaps'
import { createBranch, deleteBranch, deleteBranchImage, updateBranch, updateBranchAdmin, updateBranchPhone, updateBranchStatus, uploadBranchImages } from '../api/roomit'
import AdminOnly from '../components/AdminOnly'
import BranchAdminForm from '../components/BranchAdminForm'
import BranchDraftPreview from '../components/BranchDraftPreview'
import BranchHolidays from '../components/BranchHolidays'
import BranchHours from '../components/BranchHours'
import BranchReservations from '../components/BranchReservations'
import BranchReviews from '../components/BranchReviews'
import BranchApproveButton from '../components/BranchApproveButton'
import ConfirmButton from '../components/ConfirmButton'
import BranchPhoto from '../components/BranchPhoto'
import BranchSpaces from '../components/BranchSpaces'
import BranchAddressSearch from '../components/BranchAddressSearch'
import BranchImagesField from '../components/BranchImagesField'
import BranchMemberSearch from '../components/BranchMemberSearch'
import Redirect from '../components/Redirect'
import { Icon, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import useBranchSetup from '../data/useBranchSetup'
import { branchAccessMessages, branchStatuses, branchStatusTones } from '../lib/branchAdmin'
import { getBranchPhotos } from '../lib/branchPhotos'
import { maxPhotos, photoSaveError, savePhotos } from '../lib/imageFiles'
import { memberRequestError } from '../lib/memberRequestError'
import { navigate } from '../lib/navigation'
import { toast } from '../lib/toast'
import './BranchAdmin.css'
import './MyPage.css'

function BranchImagesForm({ branch, accessToken, initialFiles = [], initialError, onSave }) {
  const { t } = useLanguage()
  const [files, setFiles] = useState(initialFiles)
  const [photos, setPhotos] = useState(() => getBranchPhotos(branch))
  const [removed, setRemoved] = useState([])
  const [error, setError] = useState(initialError ?? '')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await savePhotos({
      photos, removed, files,
      remove: (imageId) => deleteBranchImage(branch.id, imageId, accessToken),
      upload: (images) => uploadBranchImages(branch.id, images, accessToken),
    })
    setPhotos(result.photos)
    onSave?.({ images: result.photos, image: result.photos[0] })
    setRemoved(removed.filter((url) => result.photos.includes(url)))
    if (result.error) setError(result.error)
    else {
      setFiles([])
      toast('지점 사진을 저장했어요.')
    }
    setBusy(false)
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <BranchImagesField files={files} onChange={setFiles} savedPhotos={photos.filter((url) => !removed.includes(url))}
        onRemoveSaved={(url) => setRemoved((previous) => [...previous, url])} />
      {error && <Notice error>{error}</Notice>}
      <div className="console-save">
        {removed.length > 0 && <span>{t('저장하면 사진 {count}장이 삭제돼요.', { count: removed.length })}</span>}
        <button type="submit" className="button" disabled={!files.length && !removed.length}>{busy ? t('저장 중…') : t('사진 저장')}</button>
      </div>
    </fieldset>
  </form>
}

function BranchPhoneForm({ branch, accessToken, onSave }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const phoneNumber = new FormData(event.currentTarget).get('phoneNumber').trim() || null
    setBusy(true)
    setError('')
    try {
      onSave(await updateBranchPhone(branch.id, phoneNumber, accessToken))
      toast('전화번호를 저장했어요.')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="console-panel">
    <div className="console-panel-head"><div><h2>{t('기본 정보')}</h2><p>{t('지점 이름과 주소는 전체 관리자만 바꿀 수 있어요.')}</p></div></div>
    <dl className="branch-facts">
      <div><dt>{t('지점 이름')}</dt><dd>{branch.name}</dd></div>
      <div><dt>{t('주소')}</dt><dd>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</dd></div>
    </dl>
    <form onSubmit={submit} aria-busy={busy}>
      <label>{t('전화번호 (선택)')}<input name="phoneNumber" type="tel" maxLength={20} defaultValue={branch.phoneNumber ?? ''} disabled={busy} /></label>
      {error && <Notice error>{error}</Notice>}
      <div className="console-save"><button type="submit" className="button" disabled={busy}>{t(busy ? '저장 중…' : '변경 사항 저장')}</button></div>
    </form>
  </section>
}

function BranchForm({ auth, branch, onSave }) {
  const { t } = useLanguage()
  const formId = useId()
  const [name, setName] = useState(branch?.name ?? '')
  const [phoneNumber, setPhoneNumber] = useState(branch?.phoneNumber ?? '')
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
    if (busy || !address || !coordinates) return
    const body = {
      name: name.trim(),
      address,
      addressDetail: addressDetail.trim() || null,
      ...coordinates,
      phoneNumber: phoneNumber.trim() || null,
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
        if (manager) try {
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
            imageError = photoSaveError(error)
            setPhotoError(imageError)
          }
        }
        if (!assignmentError && !imageError && detailConfirmed) {
          toast(saved.status === 'PENDING' ? '지점 등록을 신청했어요. 전체 관리자가 승인하면 손님에게 보여요.' : '지점을 등록했어요.')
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
      if (editing && detailConfirmed) toast('지점 정보를 저장했어요.')
      else setFeedback(detailConfirmed ? { text: '지점 정보를 저장했어요.' }
        : { text: '지점 정보는 저장됐지만, 상세주소 저장 여부는 서버 응답에서 확인할 수 없어요.', error: true })
    } catch (error) {
      const text = error.status === 401 ? t('로그인이 만료됐어요. 다시 로그인해 주세요.')
        : error.status === 403 ? t('지점 관리 권한이 없어요.')
          : error.status === 405 && editing ? t('연결된 서버에서 지점 수정 기능을 사용할 수 없어요.') : error.message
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
      <label>{t('지점 이름')}<input name="name" required maxLength={100} value={name}
        placeholder={t('예: 룸잇 강남점')} onChange={(event) => setName(event.target.value)} /></label>
      <BranchAddressSearch address={address} addressDetail={addressDetail} onSelect={selectAddress}
        onDetailChange={(value) => setLocation((previous) => ({ ...previous, addressDetail: value }))} />
      {address && !coordinates && <Notice>{t('이 주소의 위치를 확인하려면 주소 찾기에서 다시 선택해 주세요.')}</Notice>}
      <label>{t('전화번호 (선택)')}<input name="phoneNumber" type="tel" maxLength={20} value={phoneNumber}
        placeholder={t('예: 02-1234-5678')} onChange={(event) => setPhoneNumber(event.target.value)} /></label>
    </fieldset>
  </form>
  if (editing) return <section className="console-panel">
    <div className="console-panel-head"><div><h2>{t('기본 정보')}</h2><p>{t('손님에게 보이는 지점 이름과 위치, 연락처예요.')}</p></div></div>
    {info}
    {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
    <div className="console-save"><button type="submit" form={formId} className="button" disabled={busy || !name.trim() || !address || !coordinates}>
      {t(busy ? '저장 중…' : '변경 사항 저장')}
    </button></div>
  </section>

  const required = [
    { title: '지점 이름', done: Boolean(name.trim()) },
    { title: '지점 주소', done: Boolean(address && coordinates) },
  ]
  const remaining = required.filter((item) => !item.done).length

  return <>
    <RegistrationSteps isAdmin={auth.isAdmin} />
    <div className="branch-register">
      <div className="branch-register-form">
        <section className="console-panel">
          <div className="console-panel-head"><div><h2>{t('기본 정보')}</h2><p>{t('손님에게 보이는 지점 이름과 위치, 연락처예요.')}</p></div></div>
          {info}
          {!auth.isAdmin && <p className="branch-register-caution"><Icon name="info" size={17} />{t('신청한 뒤에는 지점 이름과 주소를 직접 바꿀 수 없으니 정확히 입력해 주세요.')}</p>}
        </section>
        <section className="console-panel">
          <div className="console-panel-head"><div><h2>{t('지점 사진 (선택)')}</h2>
            <p>{t('첫 번째 사진이 목록과 지도에 대표로 보여요.')} {t('JPG, PNG, WEBP 사진을 한 장에 5MB까지, 최대 {count}장 올릴 수 있어요.', { count: maxPhotos })}</p></div></div>
          <fieldset disabled={busy}><BranchImagesField files={files} onChange={setFiles} /></fieldset>
        </section>
        {/* 지점 관리자가 등록하면 서버가 본인을 담당자로 지정한다. */}
        {auth.isAdmin && <section className="console-panel">
          <div className="console-panel-head"><div><h2>{t('지점 관리자 (선택)')}</h2><p>{t('나중에 지점 수정 화면에서 지정해도 돼요.')}</p></div></div>
          <BranchMemberSearch accessToken={auth.accessToken} selectedMemberId={manager?.id} onSelect={setManager} busy={busy} />
          {manager && <div className="branch-admin-selection branch-admin-assignment">
            <div aria-live="polite"><strong>{manager.name}</strong><p>{manager.email}</p></div>
            <button type="button" className="button small secondary" disabled={busy} onClick={() => setManager(null)}>{t('선택 취소')}</button>
          </div>}
        </section>}
      </div>
      <aside className="branch-register-side">
        <BranchDraftPreview name={name} address={address} addressDetail={addressDetail} phoneNumber={phoneNumber} photo={files[0]} />
        <div className="branch-register-submit">
          <ul aria-label={t('필수 항목')}>{required.map(({ title, done }) => <li key={title} data-done={done || undefined}>
            <span>{t(title)}</span><small>{t(done ? '입력 완료' : '입력 필요')}</small>
          </li>)}</ul>
          {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
          <button type="submit" form={formId} className="button" disabled={busy || remaining > 0}>
            {busy ? t('저장 중…') : t(auth.isAdmin ? '지점 등록' : '신청하기')}
          </button>
          <p aria-live="polite">{remaining ? t('필수 항목 {count}개를 더 입력해 주세요.', { count: remaining })
            : t(auth.isAdmin ? '등록하면 바로 공간을 추가할 수 있어요.' : '신청하면 바로 공간과 운영시간을 준비할 수 있어요.')}</p>
        </div>
      </aside>
    </div>
  </>
}

// 등록을 시작하기 전에 예약을 받기까지의 전체 순서를 보여준다.
function RegistrationSteps({ isAdmin }) {
  const { t } = useLanguage()
  const steps = [
    { title: '지점 정보 입력', text: '이름, 주소, 사진을 등록해요.' },
    { title: '공간·운영시간 설정', text: '대여할 공간과 요금, 영업시간을 정해요.' },
    ...isAdmin ? [] : [{ title: '전체 관리자 승인', text: '신청 내용을 확인하고 승인해요.' }],
    { title: '예약 받기', text: '손님이 지점을 찾아 공간을 예약할 수 있어요.' },
  ]
  return <ol className="register-steps" aria-label={t('지점 등록 순서')}>{steps.map(({ title, text }, index) =>
    <li key={title} aria-current={index === 0 ? 'step' : undefined}>
      <span aria-hidden="true">{index + 1}</span><div><strong>{t(title)}</strong><p>{t(text)}</p></div>
    </li>)}</ol>
}

const menus = [
  { key: 'info', title: '기본 정보' },
  { key: 'reservations', title: '예약·요청 사항' },
  { key: 'photos', title: '지점 사진' },
  { key: 'spaces', title: '공간·요금' },
  { key: 'hours', title: '운영시간' },
  { key: 'holidays', title: '휴무일' },
  { key: 'reviews', title: '리뷰' },
  { key: 'manager', title: '지점 관리자', adminOnly: true },
]

function StatusControl({ branch, isAdmin, accessToken, onSave }) {
  const { t } = useLanguage()
  // 운영 종료로 바꾸거나 종료한 지점을 다시 여는 일은 전체 관리자만 할 수 있다. 승인 대기로는 아무도 되돌릴 수 없다.
  const options = Object.entries(branchStatuses).filter(([value]) => value !== 'PENDING' && (isAdmin || value !== 'TERMINATED'))
  const [busy, setBusy] = useState(false)

  async function change(status) {
    if (status !== 'OPEN' && !window.confirm(t("지점을 '{status}' 상태로 바꾸면 새 예약을 받지 않아요. 바꿀까요?", { status: t(branchStatuses[status]) }))) return
    setBusy(true)
    try {
      onSave(await updateBranchStatus(branch.id, status, accessToken))
      toast('운영 상태를 바꿨어요.')
    } catch (failure) {
      toast(failure.message, { error: true })
    } finally {
      setBusy(false)
    }
  }

  return <div className="branch-status">
    <select aria-label={t('운영 상태')} value={branch.status} disabled={busy} data-status={branch.status} onChange={(event) => change(event.target.value)}>
      {options.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
    </select>
  </div>
}

// 예약을 받기까지 남은 단계를 보여주고, 모두 마치면 사라진다.
function SetupSteps({ missing, pending, path }) {
  const { t } = useLanguage()
  const notReady = missing.spaces || missing.hours
  if (!notReady && !pending) return null
  const steps = [
    { title: pending ? '지점 등록 신청' : '지점 등록', done: true },
    { title: '공간 추가', done: !missing.spaces, menu: 'spaces' },
    { title: '운영시간 설정', done: !missing.hours, menu: 'hours' },
    ...pending ? [{ title: '전체 관리자 승인', done: false }] : [],
  ]
  return <section className="setup-steps" aria-labelledby="setup-steps-heading">
    <h2 id="setup-steps-heading">{t(!pending ? '아래 단계를 마치면 예약을 받을 수 있어요.'
      : notReady ? '승인을 기다리는 동안 남은 단계를 준비해 주세요.' : '준비를 마쳤어요. 전체 관리자가 승인하면 손님에게 보여요.')}</h2>
    <ol>{steps.map(({ title, done, menu }, index) => <li key={title} data-done={done || undefined}>
      <span aria-hidden="true">{done ? '✓' : index + 1}</span>
      {done ? <strong>{t(title)}<span className="sr-only"> {t('완료')}</span></strong> : menu ? <Link to={path + menu}>{t(title)}</Link> : <span>{t(title)}</span>}
    </li>)}</ol>
  </section>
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
  const pending = branch.status === 'PENDING'
  const merge = (saved) => setBranch((previous) => ({ ...previous, ...saved, id: previous.id }))
  const setupPanel = (panel) => setup.loading ? <Notice>{t('지점 정보를 불러오는 중이에요.')}</Notice>
    : setup.error ? <Notice error>{setup.error}</Notice> : panel
  const panels = {
    info: auth.isAdmin ? <>
      <BranchForm auth={auth} branch={branch} onSave={merge} />
      <section className="console-panel console-danger">
        <div><h2>{t('지점 삭제')}</h2><p>{t('지점과 모든 공간이 함께 삭제돼요. 남은 예약이 있으면 삭제할 수 없어요.')}</p></div>
        <ConfirmButton label="지점 삭제" description={t("'{name}' 지점을 삭제할까요? 삭제하면 되돌릴 수 없어요.", { name: branch.name })} action={async () => {
          await deleteBranch(branch.id, auth.accessToken)
          toast('지점을 삭제했어요.')
          navigate('/admin/branches', { replace: true })
        }} />
      </section>
    </> : <BranchPhoneForm branch={branch} accessToken={auth.accessToken} onSave={merge} />,
    // 예약은 열었을 때만 불러온다.
    reservations: active === 'reservations' && setupPanel(<BranchReservations branch={branch} spaces={setup.spaces} auth={auth} params={params} />),
    photos: <section className="console-panel">
      <div className="console-panel-head"><div><h2>{t('지점 사진')}</h2><p>{t('첫 번째 사진이 목록과 지도에 대표로 보여요.')}</p></div></div>
      <BranchImagesForm branch={initialBranch} accessToken={auth.accessToken} onSave={merge} />
    </section>,
    spaces: setupPanel(<BranchSpaces branchId={branch.id} auth={auth} setup={setup} />),
    hours: setupPanel(<BranchHours branchId={branch.id} auth={auth} setup={setup} />),
    holidays: <BranchHolidays branchId={branch.id} auth={auth} />,
    reviews: <section className="console-panel"><BranchReviews branchId={branch.id} auth={auth} /></section>,
    manager: <BranchAdminForm branch={initialBranch} accessToken={auth.accessToken} />,
  }

  return <>
    <header className="branch-head">
      <BranchPhoto src={branch.image} />
      <div><h1>{branch.name}</h1><p>{[branch.address, branch.addressDetail].filter(Boolean).join(' ')}</p></div>
      {pending && auth.isAdmin ? <>
        <span className={'badge ' + branchStatusTones.PENDING}>{t(branchStatuses.PENDING)}</span>
        <BranchApproveButton branch={branch} notReady={missing.spaces || missing.hours} accessToken={auth.accessToken} onApproved={merge} />
      </>
        : auth.isAdmin || !['PENDING', 'TERMINATED'].includes(branch.status) ? <StatusControl branch={branch} isAdmin={auth.isAdmin} accessToken={auth.accessToken} onSave={merge} />
        : <span className={'badge ' + (branchStatusTones[branch.status] ?? 'gray')}>{t(branchStatuses[branch.status] ?? branch.status)}</span>}
      {!pending && <Link to={'/branches/' + branch.id} className="button small secondary">{t('손님 화면 보기')}</Link>}
    </header>
    {ready && <SetupSteps missing={missing} pending={pending} path={path} />}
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
  const { branches, loading, error } = useBranches(id, auth.accessToken)
  if (loading) return <Notice>{t('지점 정보를 불러오는 중이에요.')}</Notice>
  if (error) return <Notice error>{error}</Notice>
  if (!branches.length) return <Redirect to="/admin/branches" message={auth.isAdmin ? '지점을 찾을 수 없어요.' : '맡은 지점만 관리할 수 있어요.'} error />
  return <BranchConsole initialBranch={branches[0]} auth={auth} params={params} />
}

export default function BranchRegistrationPage({ auth, id, params }) {
  const { t } = useLanguage()
  const path = id ? '/branches/' + id + '/edit' + (params.size ? '?' + params : '') : '/branches/new'
  return <div className="container page console">
    <Link className="back-link" to="/admin/branches">{t('← 지점 관리')}</Link>
    {!id && <h1>{t(auth.canManageBranches && !auth.isAdmin ? '새 지점 등록 신청' : '지점 등록')}</h1>}
    <AdminOnly auth={auth} allowed={auth.canManageBranches} returnTo={path} {...branchAccessMessages}>
      {id ? <BranchEditor id={id} auth={auth} params={params} /> : <BranchForm auth={auth} />}
    </AdminOnly>
  </div>
}
