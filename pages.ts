import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { snapshot } from './seoul.js';

const current = await snapshot();
const output = 'dist/site';
const previousFile = 'dist/previous/crowd.json';
if (!current.fixture && existsSync(previousFile)) {
  const prior: typeof current = JSON.parse(readFileSync(previousFile, 'utf8'));
  if (!prior.fixture) {
    for (const row of current.results) {
      if (row.observation) continue;
      const last = prior.results.find(old => old.area === row.area);
      if (!last?.observation) continue;
      row.observation = last.observation;
      row.fetchedAt = last.fetchedAt;
      row.previous = true;
      row.stale = Date.now() - Date.parse(last.observation.observedAt) > current.staleMinutes * 60000;
    }
  }
}

mkdirSync(output, { recursive: true });
for (const [source, target] of [
  ['public/christmas.html', 'index.html'],
  ['public/style.css', 'style.css'],
  ['public/areas.json', 'areas.json'],
  ['node_modules/maplibre-gl/dist/maplibre-gl.js', 'map.js'],
  ['node_modules/maplibre-gl/dist/maplibre-gl.css', 'map.css']
]) copyFileSync(source, output + '/' + target);
writeFileSync(output + '/crowd.json', JSON.stringify(current));
const fresh = current.results.filter(row => row.observation && !row.previous).length;
console.log('이번 조회 성공 구역', fresh, '/', current.results.length);
