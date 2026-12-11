import { expect, test } from '@playwright/test';

test('desktop opens with V4 only and scrolls through all five chapters', async ({page}) => {
  await page.setViewportSize({width:1440,height:960});
  await page.goto('/');
  await expect(page.locator('[data-chip-version="3.3"]')).toHaveCount(0);
  await expect(page.locator('.original-home-hero')).toHaveCount(0);
  const v4 = page.locator('#cinematic-v4');
  await expect(v4.locator('[data-v4-home-copy] h1')).toBeVisible();
  await expect(v4.getByRole('link',{name:'Open Enquiry Form'})).toHaveAttribute('href','/enquiry');
  await expect(v4.getByRole('link',{name:'Explore the Courses'})).toHaveAttribute('href','/courses');
  const nav = v4.getByRole('navigation',{name:'Silicon journey chapters'});
  await expect(nav).toBeVisible();
  const links = ['The chip','Package & die','Architecture','Interconnects','Transistors'];
  for (const [i,name] of links.entries()) {
    const link=nav.getByRole('link',{name});
    await link.click();
    await expect(link).toHaveAttribute('aria-current','step');
    const chapter=v4.locator(`[data-v4-chapter="${i}"]`);
    await expect.poll(() => chapter.evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(.98);
    if(i<3) {
      await expect.poll(()=>chapter.locator('img').evaluate((image)=> (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
  }
  const channel=v4.getByRole('button',{name:'Illustrate channel conduction'});
  await channel.click();
  await expect(channel).toHaveAttribute('aria-pressed','true');
  await expect(v4.locator('[data-v4-signal]')).toHaveCSS('opacity','1');
  await expect(v4.locator('[data-v4-signal]')).toHaveCSS('animation-play-state','running');
  const interconnects=nav.getByRole('link',{name:'Interconnects'});
  await interconnects.click();
  await expect(interconnects).toHaveAttribute('aria-current','step');
  await expect.poll(() => v4.locator('[data-v4-chapter="3"]').evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(.98);
  const metal=v4.getByRole('button',{name:'Separate metal layers'});
  await metal.click();
  await expect(metal).toHaveAttribute('aria-pressed','true');
  await expect(v4.locator('[data-layer="0"]')).toHaveCSS('transform','matrix(1, 0, 0, 1, 0, 36)');
  await expect(v4.locator('[data-layer="4"]')).toHaveCSS('transform','matrix(1, 0, 0, 1, 0, -36)');
  await metal.click();
  await expect(metal).toHaveAttribute('aria-pressed','false');
  await nav.getByRole('link',{name:'Workflow'}).click();
  await expect(v4.locator('#v4-workflow li')).toHaveCount(6);
  await expect(v4.locator('#v4-workflow li').last()).toContainText('Signoff');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1441);
});

test('mobile chapters are in native scrolling order and controls support touch', async ({browser}) => {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  try {
    await page.goto('/');
    const v4=page.locator('#cinematic-v4');
    const nav=v4.getByRole('navigation',{name:'Silicon journey chapters'});
    await expect(v4.locator('[data-v4-home-copy] h1')).toBeVisible();
    await expect(page.locator('[data-chip-version="3.3"]')).toHaveCount(0);
    expect(await v4.locator('[data-v4-chapter]').count()).toBe(5);
    await nav.getByRole('link',{name:'Interconnects'}).tap();
    await expect(page).toHaveURL(/#v4-interconnects$/);
    const metal=v4.getByRole('button',{name:'Separate metal layers'});
    await metal.tap();
    await expect(metal).toHaveAttribute('aria-pressed','true');
    const conduction=v4.getByRole('button',{name:'Illustrate channel conduction'});
    await conduction.tap();
    await expect(conduction).toHaveAttribute('aria-pressed','true');
    await expect(v4.locator('[data-v4-signal]')).toHaveCSS('opacity','1');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  } finally {await context.close();}
});

test('reduced motion shows all chapters in reading order with static optional conduction', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const chapters=page.locator('[data-v4-chapter]');
  await expect(chapters).toHaveCount(5);
  await expect(chapters.first()).toBeVisible();
  await expect(chapters.last()).toBeVisible();
  const y=await chapters.evaluateAll(panels=>panels.map(panel=>[panel.getBoundingClientRect().top,(panel as HTMLElement).inert]));
  for(let i=1;i<y.length;i++) expect(Number(y[i][0])).toBeGreaterThan(Number(y[i-1][0]));
  expect(y.every(panel=>panel[1]===false)).toBe(true);
  await page.getByRole('button',{name:'Illustrate channel conduction'}).click();
  await expect(page.locator('[data-v4-signal]')).toHaveCSS('animation-name','none');
  await expect(page.locator('[data-v4-signal]')).toHaveCSS('opacity','1');
});
