export const trainerGroups=[
 {title:'WORKSPACE',items:[{key:'dashboard',label:'Dashboard'},{key:'batches',label:'My batches'},{key:'calendar',label:'Calendar'}]},
 {title:'TEACHING',items:[{key:'curriculum',label:'Batch curriculum'},{key:'classes',label:'Live classes'},{key:'recordings',label:'Recordings'},{key:'materials',label:'Study materials'},{key:'labs',label:'Practical labs'}]},
 {title:'STUDENT SUCCESS',items:[{key:'assignments',label:'Assignments'},{key:'grading',label:'Grading'},{key:'assessments',label:'Assessments'},{key:'progress',label:'Academic reports'},{key:'attendance',label:'Attendance'}]},
 {title:'COMMUNICATION',items:[{key:'announcements',label:'Announcements'},{key:'support',label:'Doubt support'},{key:'notifications',label:'Notifications'}]}
] as const;
export const trainerHref=(view:string,batch?:{id:string;course_slug:string})=>'/trainer'+(view==='dashboard'&&!batch?'': '?'+new URLSearchParams({view,...(batch?(['dashboard','batches','notifications'].includes(view)?{selected:batch.id}:{batch:batch.id,course:batch.course_slug}):{})}));
