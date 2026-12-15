import { readFileSync } from 'node:fs';
import { sharedCrowd, area } from './crowd.js';

const fixture = process.env.USE_FIXTURE === 'true';
const key = process.env.SEOUL_API_KEY;
const staleMinutes = Number(process.env.STALE_MINUTES || 45);
if (!(staleMinutes > 0 && Number.isFinite(staleMinutes))) {
  console.error('STALE_MINUTES에 양수를 입력하세요.');
  process.exit(1);
}

const places = [
  { area, center: [126.9769, 37.5702] },
  { area: '명동 관광특구', center: [126.9855, 37.5635] },
  { area: '홍대 관광특구', center: [126.9236, 37.5543] },
  { area: '강남역', center: [127.0276, 37.4979] },
  { area: '잠실 관광특구', center: [127.1001, 37.5133] },
  { area: '여의도', center: [126.9254, 37.5252] },
  { area: '성수카페거리', center: [127.0555, 37.5426] },
  { area: '이태원 관광특구', center: [126.9945, 37.5345] },
  { area: '용리단길', center: [126.9714, 37.5304] }
];

export const boundaries = readFileSync('public/areas.json');
const groups: { area: string }[][] = JSON.parse(boundaries.toString());
const nearby = groups.flatMap(group => group.slice(1)).map(({area}) =>
  sharedCrowd(area, () => load(area), staleMinutes));

async function load(area: string) {
  if (fixture) return { 'SeoulRtd.citydata_ppltn': [{
    AREA_NM: area, AREA_CONGEST_LVL: '보통', AREA_PPLTN_MIN: '15000', AREA_PPLTN_MAX: '17000',
    PPLTN_TIME: '2026-12-01 18:30', REPLACE_YN: 'N'
  }] };
  if (!key) return null;
  const path = encodeURIComponent(key) + '/json/citydata_ppltn/1/5/' + encodeURIComponent(area);
  const response = await fetch('http://openapi.seoul.go.kr:8088/' + path, {
    redirect: 'error', signal: AbortSignal.timeout(10000)
  });
  return response.ok ? response.json() : null;
}

export const readers = places.map(({ area, center }) => {
  const read = sharedCrowd(area, () => load(area), staleMinutes);
  return async () => ({ ...await read(), center, fixture, staleMinutes });
});

export async function snapshot() {
  const results = await Promise.all(readers.map(read => read()));
  const details = [];
  for (let i = 0; i < nearby.length; i += 5) {
    details.push(...await Promise.all(nearby.slice(i, i + 5).map(read => read())));
  }
  return { results: [...results, ...details], fixture, staleMinutes };
}
