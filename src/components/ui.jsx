import { navigate } from '../lib/navigation'
import { paymentLabels, statusLabels } from '../lib/format'
import { useLanguage } from '../i18n/language'

export function Link({ to, children, onClick, ...props }) {
  return <a href={to} {...props} onClick={(event) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    navigate(to)
  }}>{children}</a>
}

const symbols = {
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm6-2 4 4',
  locate: 'M12 2v3m0 14v3M2 12h3m14 0h3M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-4a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  externalLink: 'M13 5h6v6m0-6-9 9m8-1v6H5V6h6',
  chevron: 'm9 6 6 6-6 6',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-8a4 4 0 0 1 0 8',
  calendar: 'M3 6h18v15H3zm0 5h18M8 3v6m8-6v6',
  check: 'm4 12 5 5L20 6',
  alert: 'M12 6v7m0 4v.01',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-11v6m0-10v.01',
  card: 'M2 5h20v14H2zm0 5h20m-16 5h4',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9v-2a7 7 0 0 1 7-5h2a7 7 0 0 1 7 5v2',
  phone: 'm4 3 5 1 1 5-3 2a14 14 0 0 0 6 6l2-3 5 1 1 5C12 24 0 12 4 3Z',
  image: 'M3 5h18v14H3zm0 11 5-5 4 4 3-3 6 5M15.5 9.5v.01',
  mail: 'M3 5h18v14H3zm0 1 9 7 9-7',
}

export function Icon({ name, size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={symbols[name]} /></svg>
}

export function Status({ value, payment = false }) {
  const { t } = useLanguage()
  const tone = ['CONFIRMED', 'DONE', 'COMPLETED'].includes(value) ? 'green' : payment && value === 'CANCELED' ? 'gray' : value === 'CANCELED' || value === 'FAILED' ? 'red' : ''
  return <span className={'badge ' + tone}>{t((payment && paymentLabels[value]) || (statusLabels[value] ?? value))}</span>
}

export function Notice({ children, error = false }) {
  const { t } = useLanguage()
  return <div className={'notice' + (error ? ' error' : '')} role={error ? 'alert' : 'status'}>{typeof children === 'string' ? t(children) : children}</div>
}

export function Empty({ title, children }) {
  return <div className="empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>
}
