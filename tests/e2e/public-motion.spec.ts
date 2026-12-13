import {test,expect} from '@playwright/test';

test('public motion respects reduced motion and does not alter responsive layout', async ({page}) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    const hero = page.locator('.original-hero-copy');
    await expect(hero).toHaveCSS('animation-name','none');
    await expect(hero).toBeVisible();
    await expect.poll(async () => (await hero.boundingBox())?.width ?? 0).toBeGreaterThan(0);
    const baseline = await hero.boundingBox();
    expect(baseline).not.toBeNull();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(hero).toHaveCSS('animation-name','sq-enter');
    await expect.poll(async () => { const box=await hero.boundingBox(); return box&&baseline?Math.max(...(['x','y','width','height'] as const).map(k=>Math.abs(box[k]-baseline[k]))):Infinity; }).toBeLessThanOrEqual(1);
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

test('Golden Precision assembly advances and honors reduced motion; courses remain accessible', async ({page}) => {
  await page.setViewportSize({width:1280,height:720});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  const art=page.getByRole('img',{name:/Golden Precision Signature/});
  await expect(art).toHaveAttribute('data-gold-ready','true');
  await expect.poll(async()=>Number(await art.getAttribute('data-gold-elapsed')||0)).toBeGreaterThan(0.1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(art).toHaveAttribute('data-gold-elapsed','12.000');
  const card=page.locator('.coursecard').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS('opacity','1');
});
