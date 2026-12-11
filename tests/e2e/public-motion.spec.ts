import {test,expect} from '@playwright/test';

test('reduced motion keeps a readable static journey at three widths', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const width of [375,768,1440]){
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    const root=page.locator('#silicon-journey');
    await expect(root).toHaveAttribute('data-renderer','reduced');
    await expect(root.locator('canvas')).toBeHidden();
    await expect(root.locator('[data-journey-stage]')).toHaveCount(5);
    await expect.poll(()=>root.locator('picture img').first().evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
});

test('existing courses and keyboard focus remain accessible', async ({page}) => {
  await page.goto('/');
  await page.getByRole('link',{name:'Explore the Courses'}).click();
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.locator('.coursecard')).toHaveCount(3);
  await page.locator('.coursecard').first().focus();
  await expect(page.locator('.coursecard').first()).toBeFocused();
});

test('Option B only, with a course link for each specialization', async ({page}) => {
  await page.goto('/');
  const root=page.locator('#silicon-journey');
  await expect(page.locator('.original-hero-visual, [data-chip-version], #cinematic-v4, .sq-motion-toggle')).toHaveCount(0);
  await expect(root.getByRole('link',{name:'Open Enquiry Form'})).toHaveAttribute('href','/enquiry');
  await expect(root.locator('[data-journey-stage="4"] ul a')).toHaveCount(3);
  await root.getByRole('link',{name:'Skip to courses'}).click();
  await expect(page).toHaveURL(/#home-courses$/);
  await expect(page.locator('#home-courses .coursecard')).toHaveCount(3);
});

test('missing WebGL retains the stills and the chapters', async ({page}) => {
  await page.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(this:HTMLCanvasElement,kind:string,...args:unknown[]){
      return kind==='webgl2'?null:Reflect.apply(orig,this,[kind,...args]);
    }});
  });
  await page.goto('/');
  const root=page.locator('#silicon-journey');
  await expect(root).toHaveAttribute('data-renderer','static');
  await expect(root.locator('canvas')).toBeHidden();
  await expect(root.getByRole('heading',{name:'Where logic begins.'})).toBeVisible();
});
