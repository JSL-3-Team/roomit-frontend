import { dateLabel, hoursLabel, won } from '../lib/format'
import BranchPhoto from './BranchPhoto'
import { Icon } from './ui'

export default function ReservationSummary({ item, children, title = '예약 요약' }) {
  return <aside className="panel summary">
    <h2>{title}</h2>
    <div className="summary-room"><BranchPhoto src={item.image} /><div><h3>{item.branchName}</h3><p>{item.roomName}</p></div></div>
    <div className="summary-line"><Icon name="calendar" />{dateLabel(item.startAt)}</div>
    <div className="summary-line"><Icon name="clock" />{hoursLabel(item.startAt, item.endAt)} · {item.headcount}명</div>
    <div className="amount-row"><strong>총 결제 금액</strong><strong>{won(item.amount ?? item.totalPrice)}</strong></div>
    {children}
  </aside>
}
