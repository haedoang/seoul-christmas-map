export const area = '광화문\u00b7덕수궁';

export function normalize(body: unknown, expectedArea: string) {
  if (!body || typeof body !== 'object' || !('SeoulRtd.citydata_ppltn' in body)) return null;
  const rows = body['SeoulRtd.citydata_ppltn'];
  const row = Array.isArray(rows) && rows[0];
  if (!row || row.AREA_NM !== expectedArea) return null;
  const { AREA_CONGEST_LVL: level, AREA_PPLTN_MIN: min, AREA_PPLTN_MAX: max,
    PPLTN_TIME: time, REPLACE_YN: replacement } = row;
  if (!['여유', '보통', '약간 붐빔', '붐빔'].includes(level)
    || !/^\d+$/.test(min) || !/^\d+$/.test(max) || Number(min) > Number(max)
    || !['Y', 'N'].includes(replacement) || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(time)) return null;
  const observedAt = time.replace(' ', 'T') + ':00+09:00';
  if (!Number.isFinite(Date.parse(observedAt))) return null;
  return { level: String(level), min: Number(min), max: Number(max), observedAt,
    replacement: replacement === 'Y' };
}

export function sharedCrowd(area: string, load: () => Promise<unknown>, staleMinutes: number, clock = Date.now) {
  let observation: ReturnType<typeof normalize> = null;
  let fetchedAt: string | null = null;
  let checkedAt = -Infinity;
  let previous = false;
  let pending: Promise<void> | undefined;

  async function refresh() {
    const next = normalize(await load().catch(() => null), area);
    checkedAt = clock();
    previous = !next && !!observation;
    if (next) {
      observation = next;
      fetchedAt = new Date(checkedAt).toISOString();
    }
  }

  return async () => {
    if (clock() - checkedAt >= 300_000) {
      pending ??= refresh().finally(() => { pending = undefined; });
      await pending;
    }
    return { area, observation, fetchedAt, checkedAt: new Date(checkedAt).toISOString(),
      previous, stale: !!observation && clock() - Date.parse(observation.observedAt) > staleMinutes * 60000 };
  };
}
