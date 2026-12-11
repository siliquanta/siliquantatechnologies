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
