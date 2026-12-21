import { useLanguage } from '../i18n/language'
import { useEffect, useId, useRef, useState } from 'react'
import { lookupBranchCoordinates } from '../api/kakaoMaps'
import { loadKakaoPostcode, selectedPostcodeAddress } from '../api/kakaoPostcode'
import { Notice } from './ui'

export default function BranchAddressSearch({ address, addressDetail, onSelect, onDetailChange }) {
  const { t } = useLanguage()
  const inputId = useId()
  const searchId = useId()
  const trigger = useRef(null)
  const detailInput = useRef(null)
  const frame = useRef(null)
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState(null)
  const [error, setError] = useState('')
  const [checkingAddress, setCheckingAddress] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    const element = frame.current
    loadKakaoPostcode().then((Postcode) => {
      if (!active || !element) return
      new Postcode({
        width: '100%',
        height: '100%',
        async oncomplete(data) {
          if (!active) return
          const selected = selectedPostcodeAddress(data)
          let focusTarget = trigger
          setCheckingAddress(true)
          try {
            if (!selected.address) throw new Error('선택한 주소를 확인할 수 없어요. 다시 선택해 주세요.')
            const coordinates = await lookupBranchCoordinates(selected.address)
            if (!active) return
            onSelect({ address: selected.address, ...coordinates })
            setDetails(selected)
            focusTarget = detailInput
          } catch (failure) {
            if (active) setError(failure.message)
          } finally {
            if (active) {
              setCheckingAddress(false)
              setOpen(false)
              window.requestAnimationFrame(() => focusTarget.current?.focus())
            }
          }
        },
      }).embed(element)
    }).catch((failure) => {
      if (!active) return
      setError(failure.message)
      setOpen(false)
      trigger.current?.focus()
    })
    return () => {
      active = false
      element?.replaceChildren()
    }
  }, [open, onSelect])

  const selected = details?.address === address ? details : null
  const addressLabel = selected?.roadAddress === address ? t('도로명주소')
    : selected?.jibunAddress === address ? t('지번주소') : t('지점 주소')
  const fields = selected ? [
    [t('우편번호'), details.zonecode],
    [t('도로명주소'), details.roadAddress === address ? '' : details.roadAddress],
    [t('지번주소'), details.jibunAddress === address ? '' : details.jibunAddress],
    [t('건물명'), details.buildingName],
  ].filter(([, value]) => value) : []

  return <div className="branch-address-search">
    <label htmlFor={inputId}>{addressLabel}</label>
    <div className="address-search-controls">
      <input id={inputId} value={address} readOnly placeholder={t('주소 찾기에서 선택해 주세요')} />
      <button ref={trigger} className="button secondary" type="button" aria-expanded={open} aria-controls={open ? searchId : undefined}
        onClick={() => {
          setError('')
          setCheckingAddress(false)
          setOpen(!open)
        }}>
        {open ? t('닫기') : t('주소 찾기')}
      </button>
    </div>
    {error && <Notice error>{error}</Notice>}
    {checkingAddress && <Notice>{t('선택한 주소의 위치를 확인하고 있어요.')}</Notice>}
    {open && <div id={searchId} ref={frame} className="address-picker" hidden={checkingAddress} aria-label={t('카카오 주소 찾기')} />}
    {fields.length > 0 && <dl className="address-details">{fields.map(([name, value]) => <div key={name}>
      <dt>{name}</dt><dd>{value}</dd>
    </div>)}</dl>}
    <label className="branch-address-detail">{t('상세주소 (선택)')} <input ref={detailInput} name="addressDetail" value={addressDetail} onChange={(event) => onDetailChange(event.target.value)}
        maxLength={100} autoComplete="address-line2" placeholder={t('예: 3층 301호')} />
    </label>
  </div>
}
