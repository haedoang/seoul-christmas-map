const pin = document.querySelector('#pin');
const button = document.querySelector('footer button');
const center = [126.9769, 37.5702];
const map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
  center, zoom: 13.4, attributionControl: false
});
map.addControl(new maplibregl.AttributionControl({compact: false}));
const detail = new maplibregl.Marker({element: pin, anchor: 'bottom', offset: [0, -9]});
const overview = document.querySelector('#overview');
const nav = document.querySelector('nav');
const markers = [];
let results = [];
let selected = 0;
let expanded = false;

function showAll() {
  expanded = false;
  detail.remove();
  overview.hidden = true;
  const bounds = new maplibregl.LngLatBounds();
  for (const place of results) bounds.extend(place.center);
  map.fitBounds(bounds, { padding: {top: 42, bottom: 44, left: 35, right: 35}, duration: 0 });
  render();
}

function select(index) {
  selected = index;
  expanded = true;
  overview.hidden = false;
  const center = results[index].center;
  map.jumpTo({center, zoom: 14});
  map.panBy([0,-56], {duration: 0});
  detail.setLngLat(center).addTo(map);
  pin.hidden = false;
  render();
}
overview.onclick = showAll;
pin.onclick = showAll;
map.on('resize', () => { if (results.length && !expanded) showAll(); });

const anchors = {
  '광화문\u00b7덕수궁': 'bottom', '명동 관광특구': 'top',
  '용리단길': 'top', '이태원 관광특구': 'top-left', '성수카페거리': 'bottom'
};

function createPlace(place, index) {
  const item = document.createElement('button');
  const marker = document.createElement('button');
  marker.className = 'place';
  const label = place.area === '성수카페거리' ? '성수' : place.area.replace(' 관광특구', '').split('\u00b7')[0];
  for (const el of [item, marker]) {
    el.append(label, document.createElement('span'));
    el.onclick = () => select(index);
  }
  nav.append(item);
  new maplibregl.Marker({element: marker, anchor: anchors[place.area] || 'center'})
    .setLngLat(place.center).addTo(map);
  markers.push(marker);
}

const formatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short'
});
function formatTime(value) {
  return value ? formatter.format(new Date(value)) + ' KST' : '—';
}
function fill(selector, value) {
  document.querySelectorAll(selector).forEach(el => el.textContent = value);
}
const colors = { '여유':'#167454', '보통':'#26568b', '약간 붐빔':'#ab5309', '붐빔':'#ba382a' };
function render() {
  results.forEach((place, i) => {
    const {area, observation: o, previous, fixture, stale, staleMinutes, checkedAt} = place;
    const delayed = stale || (o && Date.now() - Date.parse(o.observedAt) > staleMinutes * 60000);
    const flags = [fixture && '샘플 데이터', previous && '조회 실패 / 이전 값',
      delayed && '갱신 지연', o?.replacement && '대체 추정치'].filter(Boolean).join(' / ');
    const level = o?.level ?? '조회 불가';
    const tone = colors[level] ?? '#54615e';
    const item = nav.children[i];
    const markerButton = markers[i];
    item.setAttribute('aria-pressed', String(i === selected));
    markerButton.hidden = expanded && i === selected;
    for (const el of [item, markerButton]) {
      el.style.setProperty('--tone', tone);
      el.lastChild.textContent = el === markerButton ? flags.split(' / ')[0] || level : flags || level;
      el.setAttribute('aria-label', [area, level, flags].join(' ').trim());
    }
    if (i !== selected) return;
    document.body.style.setProperty('--tone', tone);
    fill('.title', area + ' 주변 혼잡도');
    fill('.flags', flags);
    fill('.level', level);
    fill('.range', o ? o.min.toLocaleString('ko-KR') + '~' + o.max.toLocaleString('ko-KR') + '명' : '—');
    fill('.time', formatTime(o?.observedAt));
    fill('#checked', formatTime(checkedAt));
  });
}
async function refresh() {
  button.disabled = true;
  try {
    results = await (await fetch('/api/crowd?all')).json();
  } catch {
    results = results.map(place => ({...place, previous: !!place.observation}));
    if (!results.length) fill('.level', '조회 불가');
  }
  button.disabled = false;
  if (!results.length) return;
  if (!markers.length) {
    results.forEach(createPlace);
    showAll();
  } else render();
}
button.onclick = refresh;
refresh();
setInterval(render, 10000);
