// 시·군·자치구와 제주 행정시를 선택 단위로 사용한다.
const definitions = [
  ['서울', '서울특별시', 37.5665, 126.9780, 8, '종로구 중구 용산구 성동구 광진구 동대문구 중랑구 성북구 강북구 도봉구 노원구 은평구 서대문구 마포구 양천구 강서구 구로구 금천구 영등포구 동작구 관악구 서초구 강남구 송파구 강동구'],
  ['부산', '부산광역시', 35.1796, 129.0756, 9, '중구 서구 동구 영도구 부산진구 동래구 남구 북구 해운대구 사하구 금정구 강서구 연제구 수영구 사상구 기장군'],
  ['대구', '대구광역시', 35.8714, 128.6014, 9, '중구 동구 서구 남구 북구 수성구 달서구 달성군 군위군'],
  ['인천', '인천광역시', 37.4563, 126.7052, 9, '제물포구 영종구 미추홀구 연수구 남동구 부평구 계양구 서해구 검단구 강화군 옹진군'],
  ['광주', '광주광역시', 35.1595, 126.8526, 8, '동구 서구 남구 북구 광산구'],
  ['대전', '대전광역시', 36.3504, 127.3845, 8, '동구 중구 서구 유성구 대덕구'],
  ['울산', '울산광역시', 35.5384, 129.3114, 9, '중구 남구 동구 북구 울주군'],
  ['세종', '세종특별자치시', 36.4800, 127.2890, 9, ''],
  ['경기', '경기도', 37.4138, 127.2651, 10, '수원시 성남시 의정부시 안양시 부천시 광명시 평택시 동두천시 안산시 고양시 과천시 구리시 남양주시 오산시 시흥시 군포시 의왕시 하남시 용인시 파주시 이천시 안성시 김포시 화성시 광주시 양주시 포천시 여주시 연천군 가평군 양평군'],
  ['강원', '강원특별자치도', 37.8228, 128.1555, 11, '춘천시 원주시 강릉시 동해시 태백시 속초시 삼척시 홍천군 횡성군 영월군 평창군 정선군 철원군 화천군 양구군 인제군 고성군 양양군'],
  ['충북', '충청북도', 36.8000, 127.8000, 10, '청주시 충주시 제천시 보은군 옥천군 영동군 증평군 진천군 괴산군 음성군 단양군'],
  ['충남', '충청남도', 36.5200, 126.8000, 10, '천안시 공주시 보령시 아산시 서산시 논산시 계룡시 당진시 금산군 부여군 서천군 청양군 홍성군 예산군 태안군'],
  ['전북', '전북특별자치도', 35.7175, 127.1530, 10, '전주시 군산시 익산시 정읍시 남원시 김제시 완주군 진안군 무주군 장수군 임실군 순창군 고창군 부안군'],
  ['전남', '전라남도', 34.8679, 126.9910, 11, '목포시 여수시 순천시 나주시 광양시 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군'],
  ['경북', '경상북도', 36.3500, 128.7400, 11, '포항시 경주시 김천시 안동시 구미시 영주시 영천시 상주시 문경시 경산시 의성군 청송군 영양군 영덕군 청도군 고령군 성주군 칠곡군 예천군 봉화군 울진군 울릉군'],
  ['경남', '경상남도', 35.3600, 128.2000, 11, '창원시 진주시 통영시 사천시 김해시 밀양시 거제시 양산시 의령군 함안군 창녕군 고성군 남해군 하동군 산청군 함양군 거창군 합천군'],
  ['제주', '제주특별자치도', 33.3890, 126.5440, 10, '제주시 서귀포시'],
]

export const provinces = Object.fromEntries(definitions.map(([id, name, latitude, longitude, level, districts]) => [
  id, { name, latitude, longitude, level, districts: districts ? districts.split(' ') : [] },
]))
export const defaultSearchRegion = '서울'
export const allSearchRegions = 'all'
// 특정 지역 대신 현재 위치를 기준으로 검색한다.
export const nearbyRegion = 'nearby'

const aliases = new Map(definitions.flatMap(([id, name]) => [[id, id], [name, id]]))
for (const [id, name] of definitions) {
  if (name.endsWith('시')) aliases.set(id + '시', id)
}
aliases.set('강원도', '강원')
aliases.set('전라북도', '전북')
aliases.set('제주도', '제주')

export function readRegion(params) {
  const raw = params.get('region') ?? ''
  if (raw === allSearchRegions || raw === nearbyRegion) return { region: raw, district: '' }
  const legacyDistrict = provinces.서울.districts.includes(raw) ? raw : ''
  const region = aliases.get(raw) ?? (legacyDistrict ? '서울' : '')
  const district = params.get('district') ?? legacyDistrict
  return { region, district: provinces[region]?.districts.includes(district) ? district : '' }
}

export function splitSearchTerm(value) {
  const [first, second, ...rest] = value.trim().split(/\s+/)
  const region = aliases.get(first)
  if (!region) return { region: '', district: '', query: value.trim() }
  const district = provinces[region].districts.includes(second) ? second : ''
  return { region, district, query: (district ? rest : [second, ...rest]).filter(Boolean).join(' ') }
}

export function matchesRegion(address, region, district) {
  if (!region || region === allSearchRegions) return true
  const [provinceName, districtName] = (address ?? '').trim().split(/\s+/, 2)
  return aliases.get(provinceName) === region && (!district || districtName === district)
}
