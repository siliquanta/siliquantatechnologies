import {test,expect} from '@playwright/test';

test('public motion respects reduced motion and does not alter responsive layout', async ({page}) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    const hero = page.locator('.original-hero-copy');
    await expect(hero).toHaveCSS('animation-name','none');
    await expect(hero).toBeVisible();
    const baseline = await hero.boundingBox();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(hero).toHaveCSS('animation-name','sq-enter');
    await expect.poll(async () => hero.boundingBox()).toEqual(baseline);
    await page.locator('.coursecard').first().scrollIntoViewIfNeeded();
    await expect(page.locator('.coursecard').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test('public motion survives navigation and leaves courses accessible', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await page.getByRole('link',{name:'Explore the Courses'}).click();
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.locator('.coursecard')).toHaveCount(3);
  await page.locator('.coursecard').first().focus();
  await expect(page.locator('.coursecard').first()).toBeFocused();
});

test('V3.3 assembles 24 pins and 12 traces in order and keeps operating', async ({page}) => {
  await page.setViewportSize({width:1280,height:850});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install();
  await page.goto('/');
  const chip = page.locator('[data-chip-version="3.3"]');
  const pin = chip.locator('[data-part="pins"] > rect');
  const trace = chip.locator('[data-part="traces"] > g > circle');
  const playback = chip.getByRole('progressbar');
  await expect(pin).toHaveCount(24);
  await expect(trace).toHaveCount(12);
  await expect(chip.locator('[data-part="cells"] > rect')).toHaveCount(84);
  const replay = chip.getByRole('button',{name:'Replay assembly'});
  await expect(replay).toBeEnabled();
  // Freeze real-time drift between individual samples; advance only by runFor().
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 250);
  const press = (button: typeof replay) => button.evaluate(el => (el as HTMLButtonElement).click());
  await press(chip.getByRole('button',{name:'Speed: 1×'}));
  await press(replay);
  await page.clock.runFor(2150);
  const opacity = (node: typeof pin) => node.evaluateAll(els => els.map(el => Number(el.getAttribute('opacity'))));
  for (let i=0; i<24; i++) {
    const pins = await opacity(pin);
    expect(pins.slice(0,i)).toEqual(Array(i).fill(1));
    expect(pins[i]).toBeGreaterThan(0);
    expect(pins[i]).toBeLessThan(1);
    expect(pins.slice(i+1)).toEqual(Array(23-i).fill(0));
    await page.clock.runFor(320);
  }
  await page.clock.runFor(4100);
  for (let i=0; i<12; i++) {
    const traces = await opacity(trace);
    expect(traces.slice(0,i)).toEqual(Array(i).fill(1));
    expect(traces[i]).toBeGreaterThan(0);
    expect(traces[i]).toBeLessThan(1);
    expect(traces.slice(i+1)).toEqual(Array(11-i).fill(0));
    await page.clock.runFor(380);
  }
  await page.clock.runFor(2600);
  await expect(playback).toHaveJSProperty('value',1);
  await expect(chip.locator('[data-part="counter"]')).toHaveText('LIVE CIRCUIT VISUALIZATION');
  const packet = chip.locator('[data-part="traces"] > g > path:nth-child(3)').first();
  const offset = await packet.getAttribute('stroke-dashoffset');
  await page.clock.runFor(275);
  expect(await packet.getAttribute('stroke-dashoffset')).not.toBe(offset);
  await press(chip.getByRole('button',{name:'Pause motion'}));
  const pausedOffset = await packet.getAttribute('stroke-dashoffset');
  await page.clock.runFor(400);
  expect(await packet.getAttribute('stroke-dashoffset')).toBe(pausedOffset);
  await press(chip.getByRole('button',{name:'Resume motion'}));
  await page.clock.runFor(200);
  expect(await packet.getAttribute('stroke-dashoffset')).not.toBe(pausedOffset);
  const routing = page.getByRole('button',{name:'Routing',exact:true});
  await routing.evaluate(el => el.scrollIntoView({behavior:'instant',block:'center'}));
  await press(routing);
  await expect(page.locator('.sq-tracing-beam')).toHaveAttribute('data-progress',String(5/6));
  await page.clock.runFor(100);
  const offscreenOffset = await packet.getAttribute('stroke-dashoffset');
  await page.clock.runFor(600);
  expect(await packet.getAttribute('stroke-dashoffset')).toBe(offscreenOffset);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(chip.getByRole('button',{name:'Replay assembly'})).toBeDisabled();
  await expect(playback).toHaveJSProperty('value',1);
});

test('curriculum keeps its original dark gradient and bordered statistics', async ({page}) => {
  await page.goto('/curriculum');
  const hero = page.locator('.inner-hero');
  await expect(hero).toHaveCSS('color','rgb(247, 251, 255)');
  await expect(hero).toHaveCSS('background-image',/radial-gradient.*rgb\(11, 20, 43\)/);
  await expect(hero.locator('.inner-stat-grid > div')).toHaveCount(3);
  await expect(hero.locator('.inner-stat-grid > div').first()).toHaveCSS('border-top-color',/rgba\(255, 255, 255, 0\.18[78]\)|rgba\(255, 255, 255, 0\.19\)/);
  await expect(hero.locator('.inner-stat-grid svg').first()).toHaveCSS('color','rgb(167, 235, 250)');
});
