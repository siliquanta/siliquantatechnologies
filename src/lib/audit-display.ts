export const auditActivityTypes=[
 {value:'admissions',label:'Leads & admissions',prefixes:['lead','leads','lead_notes']},
 {value:'learning',label:'Learning & students',prefixes:['student','students','class','classes','learning','learning_items','learning_progress','batch','batches','batch_modules','enrollment','enrollments','business','assignment','assignments','assignment_submissions','assessment','assessments','assessment_attempts','attendance','announcement','announcements','student_questions','academic']},
 {value:'people',label:'Trainers & invitations',prefixes:['trainer','trainers','batch_trainers','invitation','portal_invitations']},
 {value:'finance',label:'Fees & certificates',prefixes:['fee','fee_agreements','payment','offline_payments','payment_refunds','certificate','certificates']},
 {value:'website',label:'Website & courses',prefixes:['content','site_content','course','courses']},
 {value:'events',label:'Webinars & demos',prefixes:['marketing','marketing_events','event_registrations']},
 {value:'blogs',label:'Blog articles',prefixes:['blog','blog_posts']},
 {value:'access',label:'Sign-ins & access',prefixes:['auth','auth_audit_events','access','role']},
 {value:'messages',label:'Communications',prefixes:['campaign','communication','mail','notice','notifications','portal_notifications']},
 {value:'other',label:'Other activity',prefixes:[]}
] as const;

type Entity='event'|'blog'|'course'|'page'|'batch'|'lead'|'leadNote'|'student'|'trainer'|'enrollment'|'announcement'|'question'|'assignment'|'assessment'|'learningItem'|'module'|'payment'|'refund'|'certificate'|'invitation';
type Entry=[Entity,string];
const tableActions:Record<string,Entry>={
 marketing_events:['event','Session'],blog_posts:['blog','Article'],courses:['course','Course'],site_content:['page','Website content'],
 batches:['batch','Training batch'],batch_modules:['module','Curriculum module'],leads:['lead','Enquiry'],lead_notes:['leadNote','Enquiry note'],
 students:['student','Student record'],trainers:['trainer','Trainer record'],enrollments:['enrollment','Enrolment'],
 assignments:['assignment','Assignment'],assessments:['assessment','Assessment'],learning_items:['learningItem','Learning material'],
 announcements:['announcement','Announcement'],student_questions:['question','Student question'],
 fee_agreements:['enrollment','Fee agreement'],offline_payments:['payment','Payment'],payment_refunds:['refund','Refund'],
 certificates:['certificate','Certificate'],portal_invitations:['invitation','Invitation']
};
const namedActions:Record<string,Entry>={
 'marketing.event.created':['event','Session created'],'marketing.event.updated':['event','Session updated'],
 'batch.create':['batch','Training batch created'],'batch.created':['batch','Training batch created'],'batch.update':['batch','Training batch updated'],
 'batch.curriculum.initialized':['batch','Batch curriculum initialized'],
 'course.create':['course','Course created'],'course.update':['course','Course updated'],'course.archive':['course','Course archived'],'course.restore':['course','Course restored'],
 'content.update':['page','Website content updated'],'blog.draft':['blog','Article saved as draft'],'blog.published':['blog','Article published'],'blog.archived':['blog','Article archived'],
 'lead.created':['lead','Enquiry created'],'lead.manual.created':['lead','Enquiry added manually'],'lead.details.updated':['lead','Enquiry details updated'],
 'lead.followup.updated':['lead','Enquiry follow-up updated'],'lead.status.enrolled':['lead','Enquiry marked enrolled'],
 'student.identity_bound':['student','Student account linked'],'trainer.identity_bound':['trainer','Trainer account linked'],
 'business.enrollment.granted':['enrollment','Enrolment granted'],'enrollment.granted':['enrollment','Enrolment granted'],
 'enrollment.completed':['enrollment','Enrolment completed'],'fee.agreement.updated':['enrollment','Fee agreement updated'],'fee.plan.updated':['enrollment','Payment plan updated'],
 'payment.recorded':['payment','Payment recorded'],'payment.voided':['payment','Payment voided'],'payment.refund.recorded':['refund','Refund recorded'],
 'certificate.issued':['certificate','Certificate issued'],'certificate.revoked':['certificate','Certificate revoked'],
 'invitation.queued':['invitation','Invitation queued'],'invitation.renewed':['invitation','Invitation renewed'],'invitation.revoked':['invitation','Invitation revoked'],
 'learning.item.created':['learningItem','Learning material added'],'learning.item.updated':['learningItem','Learning material updated'],
 'assignment.created':['assignment','Assignment created'],'assignment.draft.updated':['assignment','Assignment draft updated'],
 'assessment.created':['assessment','Assessment created'],'assessment.draft.updated':['assessment','Assessment draft updated']
};
const plainActions:Record<string,string>={
 'lead.csv.export':'Enquiries exported','auth.session.created':'Signed in','auth.session.ended':'Signed out','auth.session.removed':'Session removed','auth.session.revoked':'Session revoked',
 'assignment_submissions.insert':'Assignment submitted','assignment_submissions.update':'Assignment submission updated',
 'assessment_attempts.insert':'Assessment attempted','assessment_attempts.update':'Assessment attempt updated',
 'learning_progress.insert':'Learning progress recorded','learning_progress.update':'Learning progress updated',
 'attendance.insert':'Attendance recorded','attendance.update':'Attendance updated',
 'event_registrations.insert':'Session registration received','batch_trainers.insert':'Trainer assigned to batch','batch_trainers.update':'Trainer assignment updated','batch_trainers.delete':'Trainer assignment removed'
};

export function auditDescription(code:string){
 const [prefix,verb]=code.split('.');
 const activity=auditActivityTypes.find(item=>(item.prefixes as readonly string[]).includes(prefix))??auditActivityTypes[auditActivityTypes.length-1];
 const exact=Object.hasOwn(namedActions,code)?namedActions[code]:undefined;
 if(exact)return {activity,entity:exact[0],label:exact[1]};
 if(Object.hasOwn(plainActions,code))return {activity,label:plainActions[code]};
 if(code.startsWith('batch.lifecycle.'))return {activity,entity:'batch' as const,label:'Batch status changed'};
 if(/^trainer\.batch\.(assigned|revoked)$/.test(code))return {activity,entity:'trainer' as const,label:code.endsWith('revoked')?'Trainer access removed':'Trainer assigned to batch',composite:true};
 const table=Object.hasOwn(tableActions,prefix)?tableActions[prefix]:undefined;
 const operation=verb==='insert'?'created':verb==='update'?'updated':verb==='delete'?'removed':'';
 if(table&&operation)return {activity,entity:table[0],label:table[1]+' '+operation};
 return {activity,label:activity.value==='other'?'Activity recorded':activity.label+' activity recorded'};
}

const pageNames:Record<string,string>={
 heroTitle:'Homepage headline',heroDescription:'Homepage introduction',purposeTitle:'Our purpose headline',purposeDescription:'Our purpose description',aboutDescription:'About introduction',
 coursesHeading:'Courses heading',coursesIntroduction:'Courses introduction',curriculumHeading:'Curriculum heading',curriculumIntroduction:'Curriculum introduction',
 admissionsHeading:'Admissions heading',admissionsIntroduction:'Admissions introduction',contactHeading:'Contact heading',contactIntroduction:'Contact introduction',
 eventsHeading:'Webinars & demos heading',eventsIntroduction:'Webinars & demos introduction',blogsHeading:'Blogs heading',blogsIntroduction:'Blogs introduction'
};
export type AuditDisplayRow={action:string;target:string;before_value?:Record<string,unknown>|null;after_value?:Record<string,unknown>|null};
export function auditRecord(row:AuditDisplayRow){
 const d=auditDescription(row.action),target=row.target||'';
 if(d.entity==='page')return {display:Object.hasOwn(pageNames,target)?pageNames[target]:'Website content'};
 if(!d.entity)return {};
 const snapshot=(['event','blog','batch','announcement','assignment','assessment','learningItem','module'].includes(d.entity))?(row.after_value?.title??row.before_value?.title):null;
 const display=typeof snapshot==='string'&&snapshot.trim()?snapshot.trim():undefined;
 const ref=d.composite?(/^[1-9]\d{0,17}:[1-9]\d{0,17}$/.test(target)?target.split(':')[0]:''):target;
 if(d.entity==='course')return {display,lookup:/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ref)&&ref.length<=120?{type:d.entity,ref}:undefined};
 return {display,lookup:/^[1-9]\d{0,17}$/.test(ref)?{type:d.entity,ref}:undefined};
}
