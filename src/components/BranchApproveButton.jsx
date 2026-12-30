import { updateBranchStatus } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'

// 승인 대기 지점은 전체 관리자가 운영 중으로 바꾸면 승인된다.
export default function BranchApproveButton({ branch, notReady, accessToken, onApproved }) {
  const { t } = useLanguage()
  return <ConfirmButton label="지점 승인" ariaLabel={t('{name} 지점 승인', { name: branch.name })} danger={false} action={async () => {
    const saved = await updateBranchStatus(branch.id, 'OPEN', accessToken)
    toast('지점을 승인했어요. 이제 손님에게 보여요.')
    onApproved(saved)
  }} description={[t("'{name}' 지점을 승인할까요? 승인하면 바로 손님에게 보여요.", { name: branch.name }),
    notReady && t('아직 공간이나 운영시간이 없어서 예약은 받을 수 없어요.')].filter(Boolean).join(' ')} />
}
