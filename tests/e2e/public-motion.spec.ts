import {test,expect} from '@playwright/test';

test('Model 2 alone has four chapters, preserves the hero links, and has no playback buttons',async({page})=>{
  await page.goto('/');
  const root=page.locator('#silicon-prestige');
  await expect(root.locator('[data-prestige-chapter]')).toHaveCount(4);
  await expect(root.getByRole('heading',{name:'Turn Logic Into Design.'}).last()).toBeVisible();
  await expect(root.getByRole('link',{name:'Open Enquiry Form'})).toHaveAttribute('href','/enquiry');
  await expect(root.getByRole('link',{name:'Explore the Courses'})).toHaveAttribute('href','/courses');
  await expect(root.getByRole('button')).toHaveCount(0);
  await expect(page.locator('#silicon-journey,#cinematic-v4,[data-chip-version],.original-hero-visual')).toHaveCount(0);
});

for(const [device,width,height] of [['desktop',1440,960],['phone',390,844]] as const){
  test(`${device}: camera crosses the gate and exit and reverses to the processor`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto('/');
    const root=page.locator('#silicon-prestige');
    await expect(root).toHaveAttribute('data-prestige-renderer','canvas');
    const p=()=>root.evaluate(e=>+e.style.getPropertyValue('--prestige-progress'));
    const jump=async(i:number,f=.1)=>page.evaluate(([i,f])=>{
      const nodes=document.querySelector('[data-prestige-track]')!.querySelectorAll<HTMLElement>('[data-prestige-chapter],[data-prestige-reveal]');
      const node=nodes[i], start=node.getBoundingClientRect().top+scrollY;
      const gap=nodes[i+1]?nodes[i+1].getBoundingClientRect().top+scrollY-start:Math.max(180,(innerHeight-82)*.53);
      scrollTo({top:i||f?start-80+gap*f:0,behavior:'instant'});
    },[i,f]);
    expect(await p()).toBeLessThan(.02);
    for(const [i,lo,hi] of [[1,.30,.35],[2,.56,.62],[3,.76,.83],[3,.93,.97],[4,.98,1.001]]){
      const fraction=i===1?.58:i===2?.68:lo===.76?.46:i===3?.94:.72;
      await jump(i,fraction);
      await expect.poll(p).toBeGreaterThan(lo);
      expect(await p()).toBeLessThan(hi);
    }
    await expect(root).toHaveAttribute('data-prestige-reveal','true');
    await jump(2,.5);
    await expect(root).toHaveAttribute('data-prestige-stage','3');
    await expect.poll(p).toBeLessThan(.60);
    await jump(0,0);
    await expect.poll(p).toBeLessThan(.02);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  });
}

test('reduced motion and missing Canvas use the same static art',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const root=page.locator('#silicon-prestige');
  await expect(root).toHaveAttribute('data-prestige-renderer','reduced');
  await expect(root.locator('canvas')).not.toBeVisible();
  const processor=root.locator('img').first();
  await expect.poll(()=>processor.evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBe(720);
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(this:HTMLCanvasElement,kind:string,...args:unknown[]){
      return kind==='2d'?null:Reflect.apply(get,this,[kind,...args]);
    }});
  });
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.reload();
  await expect(root).toHaveAttribute('data-prestige-renderer','still');
  await expect(processor).toBeVisible();
});
