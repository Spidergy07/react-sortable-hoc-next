import {test as base, expect} from '@playwright/test';

// Fails the test on any console.error or uncaught page error.
const test = base.extend({
  page: async ({page}, use) => {
    const problems = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        problems.push(`console.error: ${msg.text()}`);
      }
    });
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
    await use(page);
    expect(problems, 'console errors / page errors').toEqual([]);
  },
});

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

async function order(page, name) {
  return page.getByTestId(name).locator(':scope > li').allTextContents();
}

async function centerOf(page, testId) {
  const box = await page.getByTestId(testId).boundingBox();
  return {x: box.x + box.width / 2, y: box.y + box.height / 2};
}

async function sortEnds(page, name) {
  return page.evaluate((n) => window.__sortEnds[n] || [], name);
}

async function helperCount(page) {
  return page.locator('body > .helper').count();
}

async function mouseDrag(page, from, to, steps = 10) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, {steps});
  await page.mouse.up();
}

test.beforeEach(async ({page}, testInfo) => {
  await page.goto('./');
  const expected = {react19: /^19\.3\./, react18: /^18\.3\./, react17: /^17\./, react16: /^16\./};
  await expect(page.getByTestId('react-version')).toHaveText(expected[testInfo.project.name]);
});

test('mouse drag reorders a vertical list', async ({page}) => {
  const from = await centerOf(page, 'vertical-A');
  const target = await centerOf(page, 'vertical-D');

  await mouseDrag(page, from, {x: from.x, y: target.y + 5});

  await expect.poll(() => order(page, 'vertical')).toEqual(['B', 'C', 'D', 'A', 'E']);
  expect(await sortEnds(page, 'vertical')).toEqual([
    {oldIndex: 0, newIndex: 3, collection: 0, isKeySorting: false},
  ]);
});

test('mouse drag reorders a horizontal list', async ({page}) => {
  const from = await centerOf(page, 'horizontal-E');
  const target = await centerOf(page, 'horizontal-B');

  await mouseDrag(page, from, {x: target.x - 5, y: from.y});

  await expect.poll(() => order(page, 'horizontal')).toEqual(['A', 'E', 'B', 'C', 'D']);
  expect(await sortEnds(page, 'horizontal')).toEqual([
    {oldIndex: 4, newIndex: 1, collection: 0, isKeySorting: false},
  ]);
});

test('the helper is appended while dragging and removed on drop', async ({page}) => {
  const from = await centerOf(page, 'vertical-B');
  expect(await helperCount(page)).toBe(0);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 30, {steps: 3});

  const helper = page.locator('body > .helper');
  await expect(helper).toHaveCount(1);
  await expect(helper).toHaveText('B');
  await expect(helper).toHaveCSS('position', 'fixed');
  // The original stays in the list as a hidden ghost. (The helper is a clone
  // with the same test id, so scope the lookup to the list.)
  const ghost = page.getByTestId('vertical').getByTestId('vertical-B');
  await expect(ghost).toHaveCSS('visibility', 'hidden');

  await page.mouse.up();
  await expect(helper).toHaveCount(0);
  await expect(ghost).toHaveCSS('visibility', 'visible');
});

test('useDragHandle only sorts from the handle', async ({page}) => {
  const item = await centerOf(page, 'handle-A');
  const target = await centerOf(page, 'handle-C');

  // Grab the label (right side of the row): nothing happens.
  await mouseDrag(page, {x: item.x + 80, y: item.y}, {x: item.x + 80, y: target.y + 5});
  expect(await sortEnds(page, 'handle')).toEqual([]);
  expect(await order(page, 'handle')).toEqual(LETTERS);

  const handle = await page.getByTestId('handle-A').getByTestId('handle').boundingBox();
  const grab = {x: handle.x + handle.width / 2, y: handle.y + handle.height / 2};
  await mouseDrag(page, grab, {x: grab.x, y: grab.y + (target.y - item.y) + 5});

  await expect.poll(() => order(page, 'handle')).toEqual(['B', 'C', 'A', 'D', 'E']);
  expect(await sortEnds(page, 'handle')).toEqual([
    {oldIndex: 0, newIndex: 2, collection: 0, isKeySorting: false},
  ]);
});

test('touch drag waits for pressDelay', async ({page}) => {
  const cdp = await page.context().newCDPSession(page);
  const from = await centerOf(page, 'touch-A');
  const target = await centerOf(page, 'touch-C');
  const touch = (type, {x, y}) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{x, y, id: 1}],
    });

  // A quick swipe (shorter than pressDelay) scrolls instead of sorting.
  await touch('touchStart', from);
  await touch('touchMove', {x: from.x, y: from.y + 40});
  await touch('touchEnd', from);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__sortStarts.touch || [])).toEqual([]);

  // Press and hold past pressDelay (200ms), then drag.
  await touch('touchStart', from);
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.__sortStarts.touch)).toEqual([
    {index: 0, collection: 0, isKeySorting: false},
  ]);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', {x: from.x, y: from.y + ((target.y - from.y + 5) * i) / 8});
  }
  await touch('touchEnd', {x: from.x, y: target.y + 5});

  await expect.poll(() => order(page, 'touch')).toEqual(['B', 'C', 'A', 'D', 'E']);
  expect(await sortEnds(page, 'touch')).toEqual([
    {oldIndex: 0, newIndex: 2, collection: 0, isKeySorting: false},
  ]);
  expect(await helperCount(page)).toBe(0);
});

test('keyboard sorting with space and arrow keys', async ({page}) => {
  await page.getByTestId('vertical-B').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('body > .helper')).toHaveCount(1);

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');

  await expect.poll(() => order(page, 'vertical')).toEqual(['A', 'C', 'D', 'B', 'E']);
  expect(await sortEnds(page, 'vertical')).toEqual([
    {oldIndex: 1, newIndex: 3, collection: 0, isKeySorting: true},
  ]);
  await expect(page.locator('body > .helper')).toHaveCount(0);
  await expect(page.getByTestId('vertical-B')).toBeFocused();

  // Escape cancels.
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  expect((await sortEnds(page, 'vertical'))[1]).toEqual({
    oldIndex: 3,
    newIndex: 3,
    collection: 0,
    isKeySorting: true,
  });
  expect(await order(page, 'vertical')).toEqual(['A', 'C', 'D', 'B', 'E']);
});
