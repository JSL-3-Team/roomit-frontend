import { useLanguage } from '../i18n/language'

export default function Stars({ score }) {
  const { t } = useLanguage()
  return <span className="stars" role="img" aria-label={t('별점 {score}/5', { score })} style={{ '--score': score / 5 * 100 + '%' }}>★★★★★</span>
}

export function StarPicker({ value, onChange, disabled }) {
  const { t } = useLanguage()
  return <fieldset className="star-picker" disabled={disabled}>
    <legend>{t('별점')}</legend>
    <div>
      {[1, 2, 3, 4, 5].map((score) => <label key={score} data-on={score <= value || undefined}>
        <input type="radio" name="score" value={score} required checked={score === value} onChange={() => onChange(score)}
          aria-label={t('별점 {score}/5', { score })} />
        <span aria-hidden="true">★</span>
      </label>)}
      <output>{value ? t('{score}점', { score: value }) : t('별점을 선택해 주세요.')}</output>
    </div>
  </fieldset>
}
