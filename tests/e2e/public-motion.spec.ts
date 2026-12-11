import {test,expect} from '@playwright/test';

test('public motion respects reduced motion and does not alter responsive layout', async ({page}) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    const hero = page.locator('.original-hero-copy');
    await expect(hero).toHaveCSS('animation-name','none');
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

test('circuit signals run on load and stop on pause, scroll or reduced motion', async ({page}) => {
  await page.setViewportSize({width:1280,height:720});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  const signal = page.locator('.sq-chip-beams animate').first();
  await expect(signal).toBeAttached();
  const signalX = () => page.locator('.sq-chip-beams linearGradient').first().evaluate(el => (el as SVGLinearGradientElement).x1.animVal.valueInSpecifiedUnits);
  const initial = await signalX();
  await expect.poll(signalX).not.toEqual(initial);
  await page.getByRole('button',{name:'Pause hero animation'}).click();
  await expect(signal).toHaveCount(0);
  await page.getByRole('button',{name:'Resume hero animation'}).click();
  await expect(signal).toBeAttached();
  await page.getByRole('button',{name:'Routing',exact:true}).click();
  await expect(page.locator('.sq-tracing-beam')).toHaveAttribute('data-progress',String(5/6));
  await expect(signal).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.sq-motion-toggle')).toBeHidden();
});
