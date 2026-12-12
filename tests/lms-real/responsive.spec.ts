import {test,expect,type Page} from '@playwright/test';
import {Pool} from 'pg';
const sizes=[{width:320,height:640},{width:375,height:812},{width:390,height:844},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900},{width:1920,height:1080}];
const sections=['','courses','classes','recordings','materials','assignments','assessments','attendance','fees','certificates','announcements','support','notifications'];
const trainerViews=['dashboard','batches','calendar','curriculum','classes','recordings','materials','labs','assignments','grading','assessments','progress','attendance','announcements','support','notifications'];
test('authenticated portal responsive matrix, both themes, all sections',async({browser})=>{
 test.setTimeout(1200000);
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 const q=async(s:string,v:unknown[]=[]) => (await pool.query(s,v)).rows;
 const studentEmail=process.env.LMS_QA_STUDENT_EMAIL!.trim().toLowerCase(),trainerEmail=process.env.LMS_QA_TRAINER_EMAIL!.trim().toLowerCase();
 const contexts=await Promise.all(['ADMIN','TRAINER','STUDENT'].map(role=>browser.newContext({storageState:process.env['LMS_QA_'+role+'_STATE']!,baseURL:'http://127.0.0.1:3100',reducedMotion:'reduce'})));
 try{
  const [admin,trainer,student]=await Promise.all(contexts.map(c=>c.newPage()));
  const b=(await q("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','Responsive QA batch',current_date) RETURNING id::text"))[0].id;
  const e=(await q("SELECT siliquanta.grant_enrollment($1,'Responsive QA student',$2,'physical-design','qa')::text AS id",[studentEmail,b]))[0].id;expect(e).toBeTruthy();
  const tr=(await q("SELECT trainer_id::text AS id FROM siliquanta.assign_or_invite_trainer($1,'Responsive QA trainer',$2,'physical-design',true,'qa','QA','qa@example.invalid')",[trainerEmail,b]))[0].id;expect(tr).toBeTruthy();
  const scope='course=physical-design&batch='+b;
  const adminPaths=['/admin','/admin/enquiries','/admin/learning','/admin/learning?course=physical-design','/admin/learning?'+scope,'/admin/learning/student?'+scope+'&student='+e,...['curriculum','reports','assignments','assessments','communication'].map(s=>'/admin/learning/'+s+'?'+scope),...['classes','recordings','materials','labs'].map(s=>'/admin/learning/delivery?'+scope+'&kind='+s),...['students','trainers','invitations'].map(s=>'/admin/people?view='+s),'/admin/finance','/admin/notifications','/admin/activity','/admin/blogs','/admin/events',...['courses','batches','website'].map(s=>'/admin/catalog?view='+s)];
  const trainerPaths=trainerViews.map(s=>'/trainer?view='+s+(['dashboard','batches','notifications'].includes(s)?'&selected='+b:'&'+scope));
  const studentPaths=sections.map(s=>'/student'+(s?'/'+s:'')+'?batch='+e);
  const suites=[{page:admin,paths:adminPaths,shell:'.aw-shell',role:'admin'},{page:trainer,paths:trainerPaths,shell:'.sq-trainer-shell',role:'trainer'},{page:student,paths:studentPaths,shell:'.st-shell',role:'student'}];
  for(const suite of suites){
   await suite.page.goto(suite.paths[0]);await expect(suite.page.locator(suite.shell)).toBeVisible();
   for(const theme of ['light','dark']){
    const portal=suite.page.locator('.sq-portal');if(await portal.getAttribute('data-theme')!==theme)await suite.page.getByRole('button',{name:'Switch to '+theme+' mode'}).click();await expect(portal).toHaveAttribute('data-theme',theme);
    for(const size of sizes){await suite.page.setViewportSize(size);for(const [i,path] of suite.paths.entries()){
     const response=await suite.page.goto(path);expect(response?.status(),path).toBeLessThan(400);await expect(suite.page.locator(suite.shell)).toBeVisible();await expect(portal).toHaveAttribute('data-theme',theme);await suite.page.evaluate(()=>document.fonts.ready);
     const over=await suite.page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);expect(over,suite.role+' '+theme+' '+size.width+' '+path).toBeLessThanOrEqual(1);
     await suite.page.screenshot({path:'lms-real-results/'+suite.role+'-'+theme+'-'+size.width+'-'+i+'.png',fullPage:true,animations:'disabled'});
    }}
   }
  }
  await trainer.goto('/trainer?view=materials&course=physical-design&batch=999999999999999999');await expect(trainer.getByText('You are not assigned to this batch.')).toBeVisible();
 }finally{for(const c of contexts)await c.close();await pool.end()}
});
