import {test,expect} from '@playwright/test';

test('V4 only respects reduced motion and does not overflow', async ({page}) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    await expect(page.locator('[data-v4-home-copy] h1')).toBeVisible();
    await expect(page.locator('[data-chip-version="3.3"]')).toHaveCount(0);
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

test('curriculum keeps its original dark gradient and bordered statistics', async ({page}) => {
  await page.goto('/curriculum');
  const hero = page.locator('.inner-hero');
  await expect(hero).toHaveCSS('color','rgb(247, 251, 255)');
  await expect(hero).toHaveCSS('background-image',/radial-gradient.*rgb\(11, 20, 43\)/);
  await expect(hero.locator('.inner-stat-grid > div')).toHaveCount(3);
  await expect(hero.locator('.inner-stat-grid > div').first()).toHaveCSS('border-top-color',/rgba\(255, 255, 255, 0\.18[78]\)|rgba\(255, 255, 255, 0\.19\)/);
  await expect(hero.locator('.inner-stat-grid svg').first()).toHaveCSS('color','rgb(167, 235, 250)');
});
