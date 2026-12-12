export const studentSections=[
 {key:'dashboard',title:'Dashboard',description:'Your learning journey at a glance.'},
 {key:'courses',title:'My courses',description:'Your enrolled programs and batches.'},
 {key:'classes',title:'Live classes',description:'Your upcoming training sessions.'},
 {key:'recordings',title:'Recordings',description:'Revisit your recorded training sessions.'},
 {key:'materials',title:'Study materials',description:'Notes, learning resources and practical exercises.'},
 {key:'assignments',title:'Assignments',description:'Practice tasks, submissions and trainer feedback.'},
 {key:'assessments',title:'Assessments',description:'Tests, results and learning milestones.'},
 {key:'attendance',title:'Attendance',description:'Your class attendance history.'},
 {key:'fees',title:'Fees & receipts',description:'Offline payment records and receipts.'},
 {key:'certificates',title:'Certificates',description:'Your course completion certificates.'},
 {key:'announcements',title:'Announcements',description:'Important updates from your training team.'},
 {key:'support',title:'Doubt support',description:'Ask questions and receive training support.'},
 {key:'notifications',title:'Notifications',description:'Your learning and course updates.'}
] as const;
export const studentHref=(key:string,batch?:string)=>(key==='dashboard'?'/student':'/student/'+key)+(batch?'?'+new URLSearchParams({batch}):'');
