import {cookies} from 'next/headers';
import {auth} from '@clerk/nextjs/server';
import {UserButton} from '@clerk/nextjs';
import Link from 'next/link';
import {trainerPageAccess} from '../../../lib/trainer-access';
import TrainerLogin from '../../../components/trainer/login';
import TrainerBatchWorkspace from '../../../components/trainer/batch-workspace';
import TrainerDashboard from '../../../components/trainer/dashboard';
import NotificationInbox from '../../../components/lms/notification-inbox';
import {PageHeading,Empty} from '../../../components/admin/ui';
import {trainerHref,trainerGroups} from '../../../lib/trainer-navigation';
import {Layers,ArrowRight} from 'lucide-react';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{batch?:string;course?:string;view?:string;selected?:string;classId?:string;month?:string;assignment?:string;assessment?:string;module?:string;page?:string}>}){
 if(!(await cookies()).getAll().some(c=>/^__session(?:_|$)/.test(c.name)&&c.value))return <TrainerLogin/>;
 if(!(await auth()).userId)return <TrainerLogin/>;
 const t=await trainerPageAccess(),p=await searchParams;if(!t)return <main className="sq-access-state"><Empty title="Trainer access unavailable" description="Sign in with the verified email assigned by your administrator."/><UserButton/><Link href="/contact">Contact the training team</Link></main>;
 if(p.view==='notifications')return <><PageHeading title="Notifications" description="Updates for your assigned batches."/><NotificationInbox role="trainer"/></>;
 if(!t.batches.length)return <Empty title="No assigned batches" description="Ask your administrator to assign a training batch to your verified account."/>;
 if(p.batch){const selected=t.batches.find(b=>b.id===p.batch&&b.course_slug===p.course);if(!selected)return <Empty title="Access unavailable" description="You are not assigned to this batch."/>;return <TrainerBatchWorkspace batch={selected.id} course={selected.course_slug} view={p.view} classId={p.classId} month={p.month} assignment={p.assignment} assessment={p.assessment} module={p.module} page={p.page}/>}
 if(p.view==='batches')return <><PageHeading title="My batches" description="Select a training batch to manage its academic activities."/><div className="lms-course-grid">{t.batches.map(b=><Link className="lms-course-tile" key={b.id} href={trainerHref('calendar',b)}><span className="lms-course-icon"><Layers size={24}/></span><h2>{b.title}</h2><p>{b.course_slug.replaceAll('-',' ')}</p><span className="lms-tile-link">Open workspace <ArrowRight size={17}/></span></Link>)}</div></>;
 if(p.view&&p.view!=='dashboard'&&trainerGroups.some(g=>g.items.some(i=>i.key===p.view)))return <TrainerBatchWorkspace batch={(t.batches.find(b=>b.id===p.selected)||t.batches[0]).id} course={(t.batches.find(b=>b.id===p.selected)||t.batches[0]).course_slug} view={p.view} module={p.module}/>;
 return <TrainerDashboard trainer={t} selectedBatch={p.selected}/>
}
