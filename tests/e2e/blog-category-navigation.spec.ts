import {expect,test} from '@playwright/test';
import {Pool} from 'pg';

test('blog category links are crawlable and keep browser navigation in the same document',async({page,request,baseURL})=>{
  const url=process.env.DATABASE_URL;
  if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1')throw Error('Disposable loopback database required');
  const pool=new Pool({connectionString:url});
  const fixtureCategory='Company updates';
  const fixtureSlug='qa-category-route-published-post';
  const filtered='/blogs?category=Company+updates';
  try{
    await pool.query(`INSERT INTO siliquanta.blog_posts(slug,title,excerpt,body,category,cover,status,published_at) VALUES ($1,'QA Category Navigation Article','An isolated published article for category navigation.', 'A body containing the fixture’s technically valid published article content.','Company updates','practice','published',now()-interval '1 hour')`,[fixtureSlug]);
    // A literal category anchor and populated html are available without JavaScript.
    const html=await request.get(filtered,{headers:{'User-Agent':'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'}});
    expect(html.status()).toBe(200);
    expect(await html.text()).toMatch(/<h3[^>]*>QA Category Navigation Article<\/h3>/);
    await page.setViewportSize({width:390,height:844});
    await page.goto('/blogs');
    const initialNavigation=await page.evaluate(()=>performance.timeOrigin);
    let documentNavigations=0;
    page.on('request',req=>{if(req.resourceType()==='document'&&req.isNavigationRequest())documentNavigations++});
    const categories=page.getByRole('navigation',{name:'Article categories'});
    await expect(categories.getByRole('link',{name:fixtureCategory,exact:true})).toHaveAttribute('href',filtered);
    await categories.getByRole('link',{name:fixtureCategory,exact:true}).click();
    await expect(page).toHaveURL(baseURL+filtered);
    await expect(page.getByRole('heading',{name:'Company updates articles'})).toBeVisible();
    await expect(page.getByRole('heading',{name:'QA Category Navigation Article'})).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',new RegExp('/blogs\\?category=Company\\+updates$'));
    await expect(page.getByRole('navigation',{name:'Breadcrumb',exact:true})).toHaveCount(1);
    await expect(page.locator('.blog-filters [aria-current=page]')).toHaveText(fixtureCategory);
    await page.goBack();
    await expect(page.getByRole('heading',{name:'Latest articles'})).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('heading',{name:'Company updates articles'})).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>performance.timeOrigin)).toBe(initialNavigation);
    expect(documentNavigations).toBe(0);
    await page.getByRole('link',{name:/QA Category Navigation Article/}).click();
    await expect(page).toHaveURL(baseURL+'/blogs/'+fixtureSlug);
    await expect(page.getByRole('heading',{name:'QA Category Navigation Article'})).toBeVisible();
    await expect(page.getByRole('navigation',{name:'Breadcrumb',exact:true}).getByRole('link',{name:fixtureCategory})).toHaveAttribute('href',filtered);
    await page.getByRole('navigation',{name:'Breadcrumb',exact:true}).getByRole('link',{name:fixtureCategory}).click();
    await expect(page.getByRole('heading',{name:'Company updates articles'})).toBeVisible();
    expect(documentNavigations).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await page.goto(filtered+'&page=99');
    await expect(page.getByRole('heading',{name:'No articles on this page.'})).toBeVisible();
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content',/noindex/);
    await page.goto('/blogs?category=Not+a+category');
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content',/noindex/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',/\/blogs$/);
  }finally{
    await pool.query('DELETE FROM siliquanta.blog_posts WHERE slug=$1',[fixtureSlug]);
    await pool.end();
  }
});
