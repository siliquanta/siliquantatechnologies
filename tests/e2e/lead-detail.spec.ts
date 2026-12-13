import {test,expect} from '@playwright/test';
test('lead editor has a visible save action, date-only input, progressive notes and error recovery',async({page})=>{
 await page.setViewportSize({width:1440,height:768});await page.goto('/qa-lead-preview');await page.getByRole('button',{name:'Sample Lead',exact:true}).click();
 const dialog=page.getByRole('dialog'),save=dialog.getByRole('button',{name:'Save changes',exact:true});
 await expect(dialog).toBeVisible();await expect(save).toBeInViewport();await expect(dialog.getByLabel('Next follow-up date',{exact:true})).toHaveAttribute('type','date');await expect(dialog.locator('input[type=datetime-local]')).toHaveCount(0);
 await expect(dialog.getByRole('link',{name:'Email',exact:true})).toHaveAttribute('href','mailto:sample.long.contact@example.invalid');
 await expect(dialog.getByRole('link',{name:'Enrol student',exact:true})).toBeVisible();
 expect(await dialog.locator('textarea[name=note]').evaluate(el=>getComputedStyle(el).resize)).toBe('none');
 await expect(dialog.getByText('Follow-up history',{exact:false})).toBeVisible();await expect(dialog.getByText('Asked for course information and a follow-up next week.')).toBeVisible();
 await dialog.getByLabel('Full name',{exact:true}).fill('Reject test');await save.click();await expect(dialog.getByRole('alert')).toContainText('Test validation error');await expect(dialog.getByLabel('Full name',{exact:true})).toHaveValue('Reject test');await dialog.getByLabel('Full name',{exact:true}).fill('Corrected test');await save.click();await expect(dialog.getByRole('status')).toContainText('Lead and follow-up saved.');await expect(save).toBeDisabled();
 await dialog.getByRole('button',{name:'Close dialog'}).click();await expect(page.getByRole('button',{name:'Sample Lead',exact:true})).toBeFocused();
 for(const theme of ['light','dark'])for(const width of [320,390,768,1366,1920]){await page.setViewportSize({width,height:width<500?640:768});await page.goto('/qa-lead-preview?theme='+theme);await page.getByRole('button',{name:'Sample Lead',exact:true}).click();await expect(save).toBeInViewport();expect(await dialog.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);expect(await dialog.locator('.sq-lead-scroll').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);const b=await save.boundingBox();expect(b!.y+b!.height).toBeLessThanOrEqual(width<500?641:769);await page.screenshot({path:'test-results/lead-detail-'+theme+'-'+width+'.png'});await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible()}
});
