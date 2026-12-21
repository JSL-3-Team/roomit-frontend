import { useLanguage } from '../i18n/language'
import { dateLabel, hoursLabel, won } from '../lib/format'
import BranchPhoto from './BranchPhoto'
import { Icon } from './ui'

export default function ReservationSummary({ item, children, title = '예약 요약' }) {
  const { locale, t } = useLanguage()
  return <aside className="panel summary">
    <h2>{t(title)}</h2>
    <div className="summary-room"><BranchPhoto src={item.image} /><div><h3>{item.branchName}</h3><p>{item.roomName}</p></div></div>
    <div className="summary-line"><Icon name="calendar" />{dateLabel(item.startAt, locale)}</div>
    <div className="summary-line"><Icon name="clock" />{hoursLabel(item.startAt, item.endAt)} · {t('{count}명', { count: item.headcount })}</div>
    <div className="amount-row"><strong>{t('총 결제 금액')}</strong><strong>{won(item.amount ?? item.totalPrice, locale)}</strong></div>
    {children}
  </aside>
}
