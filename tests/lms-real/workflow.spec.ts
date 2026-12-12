import {test,expect} from '@playwright/test';
import {Pool} from 'pg';
const sections=['courses','classes','recordings','materials','assignments','assessments','attendance','fees','certificates','announcements','support'];
test('genuine Clerk admin/student: locked access, batch enrolment, private PDF, revocation and responsive visual evidence',async({browser})=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 const email=process.env.LMS_QA_STUDENT_EMAIL!.trim().toLowerCase(),otherEmail=process.env.LMS_QA_OTHER_EMAIL!.trim().toLowerCase();
 if(email===otherEmail)throw Error('Two distinct test students required');
 const q=async(s:string,v:unknown[]=[]) => (await pool.query(s,v)).rows;
 if((await q('SELECT count(*)::int AS n FROM siliquanta.students WHERE email IN ($1,$2)',[email,otherEmail]))[0].n)throw Error('Use fresh disposable test student records');
 const contexts=await Promise.all([process.env.LMS_QA_ADMIN_STATE!,process.env.LMS_QA_STUDENT_STATE!,process.env.LMS_QA_OTHER_STATE!].map(storageState=>browser.newContext({storageState,baseURL:'http://127.0.0.1:3100'})));
 const [admin,student,other]=await Promise.all(contexts.map(c=>c.newPage()));const batchIds:string[]=[];
 try{
 const b=(await q("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','LMS browser QA',current_date) RETURNING id::text"))[0].id;
 const b2=(await q("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','LMS browser other',current_date) RETURNING id::text"))[0].id;batchIds.push(b,b2);
 const roster='/admin/learning?course=physical-design&batch='+b;
 await admin.goto(roster);await expect(admin.getByRole('heading',{level:1,name:'LMS browser QA'})).toBeVisible();
 for(const section of ['',...sections]){await student.goto('/student'+(section?'/'+section:''));await expect(student.getByText('COURSE ACCESS REQUIRED')).toBeVisible();await expect(student.getByRole('link',{name:'Contact support',exact:true}).last()).toHaveAttribute('href','https://wa.me/917207741779')}
 const grant=async(page:typeof admin,batch:string,address:string)=>{await page.goto('/admin/learning?course=physical-design&batch='+batch);await page.getByRole('button',{name:'Enrol student',exact:true}).click();await page.getByLabel('Student email').fill(address);await page.getByLabel('Student name (optional)').fill('QA Student');await page.getByRole('checkbox',{name:'I have confirmed the offline admission and authorize access to this batch.'}).check();await page.getByRole('checkbox',{name:'Send student portal activation invitation.'}).uncheck();await page.getByRole('button',{name:'Grant course access'}).click();await expect.poll(async()=> (await q('SELECT count(*)::int AS n FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE e.batch_id=$1 AND s.email=$2',[batch,address]))[0].n).toBe(1)};
 await grant(admin,b,email);await grant(admin,b2,otherEmail);
 const eid=(await q('SELECT e.id::text FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE s.email=$1 AND e.batch_id=$2',[email,b]))[0].id;
 const oid=(await q('SELECT e.id::text FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE s.email=$1 AND e.batch_id=$2',[otherEmail,b2]))[0].id;
 await student.goto('/student');await expect(student.getByRole('heading',{name:'Your enrolled programs'})).toBeVisible();
 // A client-side section transition must keep the same sidebar DOM node.
 await student.locator('.st-sidebar').evaluate(node=>node.setAttribute('data-qa-persistent','yes'));
 await student.getByRole('navigation',{name:'Student navigation'}).getByRole('link',{name:'Study materials'}).click();
 await expect(student).toHaveURL(/\/student\/materials/);
 await expect(student.locator('.st-sidebar')).toHaveAttribute('data-qa-persistent','yes');
 await other.goto('/student');await expect(other.getByRole('heading',{name:'Your enrolled programs'})).toBeVisible();
 await admin.goto('/admin/learning/delivery?course=physical-design&batch='+b+'&kind=materials');const create=admin.locator('.aw-card').last();await admin.getByRole('button',{name:'Enable emergency intervention'}).click();await create.getByLabel('Emergency intervention reason').fill('QA emergency test: create disposable material');await create.getByLabel('Title').fill('LMS private browser PDF');await create.getByLabel('Private PDF').setInputFiles({name:'qa.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nQA fixture')});await create.getByLabel('Visibility').selectOption('yes');await create.getByRole('button',{name:'Create resource'}).click();
 await expect.poll(async()=> (await q("SELECT count(*)::int AS n FROM siliquanta.learning_items WHERE batch_id=$1 AND title='LMS private browser PDF' AND pdf_data IS NOT NULL AND published",[b]))[0].n).toBe(1);
 const item=(await q("SELECT id::text FROM siliquanta.learning_items WHERE batch_id=$1 AND title='LMS private browser PDF'",[b]))[0].id;
 await student.goto('/student/materials?batch='+eid);await expect(student.getByRole('heading',{name:'LMS private browser PDF'})).toBeVisible();const pdf=await contexts[1].request.get('/api/student/lms-file/material/'+item+'?enrollment='+eid);expect(pdf.status()).toBe(200);expect(pdf.headers()['cache-control']).toContain('no-store');
 expect((await contexts[2].request.get('/api/student/lms-file/material/'+item+'?enrollment='+eid)).status()).toBe(404);expect((await contexts[2].request.get('/api/student/lms-file/material/'+item+'?enrollment='+oid)).status()).toBe(404);
 await other.goto('/student/materials?batch='+eid);await expect(other.getByText('LMS private browser PDF')).toHaveCount(0);
 await student.getByRole('button',{name:'Mark complete'}).click();await expect.poll(async()=> (await q('SELECT count(*)::int AS n FROM siliquanta.learning_progress WHERE enrollment_id=$1 AND item_id=$2',[eid,item]))[0].n).toBe(1);
 for(const width of [1440,1024,768,375]){await student.setViewportSize({width,height:900});await admin.setViewportSize({width,height:900});for(const section of ['',...sections]){await student.goto('/student'+(section?'/'+section:''));expect(await student.evaluate(()=>document.documentElement.scrollWidth),section+' '+width).toBeLessThanOrEqual(width+1);await student.screenshot({path:'lms-real-results/student-'+(section||'dashboard')+'-'+width+'.png',fullPage:true})}for(const [name,path] of [['courses','/admin/learning'],['roster',roster],...['delivery','assignments','assessments','communication'].map(x=>[x,'/admin/learning/'+x+'?course=physical-design&batch='+b]),['student-record','/admin/learning/student?course=physical-design&batch='+b+'&student='+eid]]){await admin.goto(path);expect(await admin.evaluate(()=>document.documentElement.scrollWidth),name+' '+width).toBeLessThanOrEqual(width+1);await admin.screenshot({path:'lms-real-results/admin-'+name+'-'+width+'.png',fullPage:true})}}
 await admin.goto(roster);const row=admin.getByRole('row').filter({hasText:email});await row.getByRole('button',{name:'Manage access'}).click();const dialog=admin.getByRole('dialog');await dialog.getByLabel('Course access').selectOption('revoked');await dialog.getByRole('button',{name:'Save access'}).click();await expect.poll(async()=> (await q('SELECT status FROM siliquanta.enrollments WHERE id=$1',[eid]))[0].status).toBe('revoked');
 await student.goto('/student/materials');await expect(student.getByText('COURSE ACCESS REQUIRED')).toBeVisible();expect((await contexts[1].request.get('/api/student/lms-file/material/'+item+'?enrollment='+eid)).status()).toBe(404);
 }finally{for(const c of contexts)await c.close();await pool.end()}
});