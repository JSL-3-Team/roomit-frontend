import { useLanguage } from '../i18n/language'
import { weekdays } from '../lib/branchAdmin'
import { dayLabel } from '../lib/format'
import { currentDay, hoursText } from '../lib/openingHours'
import { Notice } from './ui'

const policies = [
  ['예약 단위', '정각부터 1시간 단위로 예약해요.'],
  ['예약 기간', '오늘부터 4주 이내 날짜만 예약할 수 있어요.'],
  ['결제', '예약 후 10분 안에 결제해야 확정돼요.'],
  ['취소·환불', '이용 시작 24시간 전까지 전액 환불되고, 그 뒤에는 환불되지 않아요.'],
]

export default function BranchGuide({ schedule }) {
  const { locale, t } = useLanguage()
  const day = currentDay()
  const rows = schedule?.hours ? weekdays.map((name, index) => ({ day: index + 1, name, text: hoursText(schedule.hours[index + 1], t) })) : []
  const everyday = rows.length > 0 && rows.every((row) => row.text === rows[0].text)

  return <div className="guide-grid">
    <div>
      <h3>{t('운영시간')}</h3>
      {!schedule ? <Notice>{t('운영시간을 불러오는 중이에요.')}</Notice>
        : !rows.length ? <p className="muted">{t('운영시간을 불러오지 못했어요.')}</p>
          : <dl className="guide-hours">
            {everyday ? <div className="today"><dt>{t('매일')}</dt><dd>{rows[0].text}</dd></div>
              : rows.map((row) => <div key={row.day} className={row.day === day ? 'today' : undefined}>
                <dt>{t(row.name)}{row.day === day && <span className="badge">{t('오늘')}</span>}</dt><dd>{row.text}</dd></div>)}
          </dl>}
      {schedule?.holidays.length > 0 && <div className="guide-holidays"><strong>{t('예정된 휴무일')}</strong>
        <ul>{schedule.holidays.map((holiday) => <li key={holiday.id}>{dayLabel(holiday.date, locale)}{holiday.reason && ` · ${holiday.reason}`}</li>)}</ul></div>}
    </div>
    <div>
      <h3>{t('예약·환불 규정')}</h3>
      <dl className="guide-policy">{policies.map(([title, text]) => <div key={title}><dt>{t(title)}</dt><dd>{t(text)}</dd></div>)}</dl>
    </div>
  </div>
}
