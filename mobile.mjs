import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({isMobile:true, viewport:{width:390,height:844}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.name));
  const response = page.waitForResponse(r => r.url().endsWith('/api/crowd?all'));
  await page.goto('http://127.0.0.1:3000');
  const places = await (await response).json();
  assert.equal(places.length, 9);
  await page.waitForFunction(() => map.areTilesLoaded() && map.isStyleLoaded() && map.getStyle().layers.length > 0);
  const card = page.locator('article');
  const pin = page.locator('#pin');
  for (const [width,height] of [[390,844],[360,740]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(() => map.getContainer().clientWidth === window.innerWidth && !map.isMoving());
    await page.locator('nav button').first().click();
    await page.locator('#overview').click();
    await page.waitForFunction(() => map.areTilesLoaded());
    const pins = await page.locator('.place').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    assert.equal(pins.length, 9);
    for (const [i, a] of pins.entries()) {
      for (const [j, b] of pins.entries()) {
        if (i < j) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
          places[i].area + ' / ' + places[j].area + ' 핀 겹침');
      }
    }
    await page.screenshot({path:'/private/tmp/seoul-crowd-'+width+'.png'});
    for (const [index, place] of places.entries()) {
      for (const selector of ['.place','nav button']) {
        const target = page.locator(selector).nth(index);
        await target.click({timeout:3000});
        assert.equal(await card.locator('h2').innerText(), place.area + ' 주변 혼잡도');
        assert.equal(await card.locator('.level').innerText(), place.observation?.level ?? '조회 불가');
        const box = await pin.boundingBox();
        const bottom = await card.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.y >= (await page.locator('header').boundingBox()).height);
        assert.ok(box.y + box.height <= bottom.y && bottom.y + bottom.height <= height + 1, JSON.stringify({box,bottom,index,width}));
        for (const field of ['.title','.level','.range','.time','.flags']) {
          assert.equal(await pin.locator(field).innerText(), await card.locator(field).innerText());
        }
        await page.locator('#overview').click();
      }
    }
    console.log(width, '9곳 핀과 목록 선택, 상세 카드, 전체 보기 통과');
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
