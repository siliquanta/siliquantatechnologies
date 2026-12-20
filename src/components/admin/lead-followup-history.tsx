import Link from 'next/link';
import {ArrowLeft,ArrowRight,NotebookPen} from 'lucide-react';
import type {readLeadFollowUpHistory} from '../../lib/crm-followup-history';

const ist=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});

export default function LeadFollowUpHistory({history,links,archived}:{history:Awaited<ReturnType<typeof readLeadFollowUpHistory>>;links:{newer?:string;older?:string};archived:boolean}){
 const {entries,page,total,pageSize}=history;
 const start=(page-1)*pageSize+1;
 return <section id="follow-up-history" aria-labelledby="follow-up-history-heading" className="sq-lead-history-section">
  <header className="sq-lead-history-heading"><h2 id="follow-up-history-heading"><NotebookPen size={18} aria-hidden="true"/> Follow-up history</h2>{total>0&&<p>Showing {start}–{start+entries.length-1} of {total} · Latest first · IST</p>}</header>
  {entries.length?<ol className="sq-lead-history-entries">{entries.map(entry=>{
   const date=new Date(entry.createdAt);
   return <li key={entry.id}><article><header><time dateTime={date.toISOString()}>{ist.format(date)} IST</time>{entry.recordedBy&&<span>Recorded by: {entry.recordedBy}</span>}</header><p>{entry.body}</p></article></li>;
  })}</ol>:<p className="sq-lead-history-empty">No follow-ups have been recorded. {!archived&&'Use Record follow-up above to add the first note.'}</p>}
  {(links.newer||links.older)&&<nav aria-label="Follow-up history pages" className="sq-lead-history-nav">
   {links.newer&&<Link className="aw-secondary" href={links.newer} prefetch={false}><ArrowLeft size={15} aria-hidden="true"/> Newer entries</Link>}
   {links.older&&<Link className="aw-secondary" href={links.older} prefetch={false}>Older entries <ArrowRight size={15} aria-hidden="true"/></Link>}
  </nav>}
 </section>;
}
