import test from 'node:test';
import assert from 'node:assert/strict';
import { area, sharedCrowd } from './crowd.js';

const start = Date.parse('2026-12-15T10:20:00+09:00');
const row = { AREA_NM: area, AREA_CONGEST_LVL: '보통', AREA_PPLTN_MIN: '42000',
  AREA_PPLTN_MAX: '44000', REPLACE_YN: 'N', PPLTN_TIME: '2026-12-15 10:20' };
const body = { 'SeoulRtd.citydata_ppltn': [row] };

test('정상 응답과 KST 관측 시각, 동시 요청과 새로고침 캐시', async () => {
  let calls = 0;
  const read = sharedCrowd(area, async () => { calls++; return body; }, 45, () => start + 60000);
  const [first, second] = await Promise.all([read(), read()]);
  assert.deepEqual(first, second);
  assert.deepEqual(first, await read());
  assert.equal(calls, 1);
  assert.deepEqual(first.observation, { level:'보통', min:42000, max:44000,
    observedAt:'2026-12-15T10:20:00+09:00', replacement:false });
  assert.equal(first.stale, false);
  assert.equal(first.previous, false);
  assert.equal(Date.parse(first.fetchedAt!), start + 60000);
});

test('캐시 중에도 45분 초과 시 지연으로 전환하고 설정을 반영한다', async () => {
  let now = start + 45 * 60000;
  const read = sharedCrowd(area, async () => body, 45, () => now);
  assert.equal((await read()).stale, false);
  now++;
  assert.equal((await read()).stale, true);
  assert.equal((await sharedCrowd(area, async () => body, 60, () => now)()).stale, false);
});

test('대체 추정치와 지연은 동시에 표시할 수 있다', async () => {
  const result = await sharedCrowd(area, async () => ({
    'SeoulRtd.citydata_ppltn': [{...row, REPLACE_YN:'Y'}]
  }), 45, () => start + 3600000)();
  assert.ok(result.observation?.replacement && result.stale);
});

test('조회 실패 시 이전 관측과 성공 시각 보존 후 복구', async () => {
  let now = start;
  const read = sharedCrowd(area, async () => now === start + 300000 ? Promise.reject() : body, 45, () => now);
  const first = await read();
  now += 300000;
  const failed = await read();
  assert.equal(failed.previous, true);
  assert.equal(failed.fetchedAt, first.fetchedAt);
  assert.deepEqual(failed.observation, first.observation);
  assert.equal(Date.parse(failed.checkedAt), now);
  now += 300000;
  assert.equal((await read()).previous, false);
});

test('최초 실패 시 조회 불가, 실패 결과도 공유한다', async () => {
  let calls = 0;
  const read = sharedCrowd(area, async () => { calls++; return Promise.reject(); }, 45);
  const result = await read();
  assert.equal(result.observation, null);
  assert.equal(result.fetchedAt, null);
  assert.equal(result.previous, false);
  await read();
  assert.equal(calls, 1);
});

test('API 오류 본문과 필수 필드 누락은 조회 실패', async () => {
  for (const value of [{RESULT:{}}, {'SeoulRtd.citydata_ppltn':[{...row, PPLTN_TIME:''}]}]) {
    assert.equal((await sharedCrowd(area, async () => value, 45)()).observation, null);
  }
});

test('다른 구역 응답을 거부하고 해당 구역의 이전 값만 유지한다', async () => {
  let now = start;
  const myeong = '명동 관광특구';
  const readMyeong = sharedCrowd(myeong, async () => now === start
    ? { 'SeoulRtd.citydata_ppltn': [{ ...row, AREA_NM: myeong, AREA_CONGEST_LVL: '붐빔' }] }
    : body, 45, () => now);
  const readPalace = sharedCrowd(area, async () => body, 45, () => now);
  await Promise.all([readMyeong(), readPalace()]);
  now += 300000;
  const [failed, fresh] = await Promise.all([readMyeong(), readPalace()]);
  assert.equal(failed.area, myeong);
  assert.equal(failed.previous, true);
  assert.equal(failed.observation?.level, '붐빔');
  assert.equal(fresh.previous, false);
  assert.equal(fresh.observation?.level, '보통');
});

test('한 구역의 최초 실패가 다른 구역의 관측값에 영향을 주지 않는다', async () => {
  const reads = ['강남역', area].map(name => sharedCrowd(name, async () => body, 45, () => start));
  const [gangnam, palace] = await Promise.all(reads.map(read => read()));
  assert.equal(gangnam.observation, null);
  assert.equal(gangnam.previous, false);
  assert.equal(palace.observation?.min, 42000);
});
