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

test('hero loops until paused; offscreen courses reveal on scroll', async ({page}) => {
  await page.setViewportSize({width: 1280,height: 720});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  const artwork = page.locator('.original-hero-visual img');
  await expect(artwork).toHaveCSS('animation-iteration-count','1, infinite');
  const card = page.locator('.coursecard').first();
  await expect(card).toHaveAttribute('data-sq-reveal','pending');
  await expect(card).toHaveCSS('opacity','0');
  await page.getByRole('button',{name:'Pause hero animation'}).click();
  await expect(artwork).toHaveAttribute('src','/art/original-hero-static.svg');
  await expect(artwork).toHaveCSS('animation-name','none');
  await page.getByRole('button',{name:'Resume hero animation'}).click();
  await expect(artwork).toHaveAttribute('src','/art/original-hero.svg');
  await page.evaluate(() => window.scrollTo({top:document.querySelector('.coursecard')!.getBoundingClientRect().top + window.scrollY - 220,behavior:'instant'}));
  await expect(card).toHaveAttribute('data-sq-reveal','in');
  await expect(card).toHaveCSS('opacity','1');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.sq-motion-toggle')).toBeHidden();
  await expect(card).toHaveCSS('opacity','1');
});
