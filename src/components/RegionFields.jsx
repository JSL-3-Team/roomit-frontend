import { useState } from 'react'
import { provinces } from '../data/regions'

export default function RegionFields({ region, district }) {
  const [selected, setSelected] = useState(region)
  const districts = provinces[selected]?.districts ?? []

  return <>
    <label>시·도<select name="region" value={selected} onChange={(event) => setSelected(event.target.value)}>
      <option value="">전국</option>
      {Object.keys(provinces).map((name) => <option key={name}>{name}</option>)}
    </select></label>
    {districts.length > 0 && <label>시·군·구<select key={selected} name="district" defaultValue={selected === region ? district : ''}>
      <option value="">전체</option>
      {districts.map((name) => <option key={name}>{name}</option>)}
    </select></label>}
  </>
}
