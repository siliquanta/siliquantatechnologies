import ListPageHeading from '../../../components/lms/list-page-heading';
import PortalList from '../../../components/lms/portal-list';
import {readPortalList} from '../../../lib/portal-list-query';
import type {ListColumn,ListParams} from '../../../lib/portal-list-model';
import {redirect} from 'next/navigation';
import {admin} from '../../../lib/admin';
import {BusinessDialog} from '../../../components/admin/business-dialogs';
import {istDate} from '../../../lib/lms-shared';
import {auditActivityTypes,auditDescription,auditRecord} from '../../../lib/audit-display';
import {auditSafeText,summarizeAuditChanges} from '../../../lib/audit-changes';
import {auditCorrelationRules} from '../../../lib/audit-correlation';
import {resolveAuditRecordNames} from '../../../lib/audit-record-names';

export const dynamic='force-dynamic';
const roles=['admin','trainer','student','multiple','unknown'];
const day=(d:string|undefined)=>d&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;

export default async function Page({searchParams}:{searchParams:Promise<ListParams>}){
 if(!await admin())redirect('/admin');
 const raw=await searchParams,{action:oldAction,...p}=raw;
 const q=(p.q||'').trim().slice(0,100),role=roles.includes(p.role||'')?p.role!:'all';
 const activity=auditActivityTypes.find(t=>t.value===p.activity);
 const activityKey=activity?.value||'',prefixes=activity?.prefixes||[];
 const recognized=auditActivityTypes.flatMap(t=>[...t.prefixes]);
 const legacyAction=activity?'':(oldAction||'').slice(0,100),from=day(p.from),to=day(p.to);
 const columns:ListColumn[]=[
  {key:'created_at',label:'Time (IST)',filterParam:'from'},{key:'actor_name',label:'Performed by',filterParam:'q'},
  {key:'actor_role',label:'Role',filterParam:'role'},{key:'action',label:'Action',filterParam:'activity'},{key:'target',label:'Record',filterParam:'q'}
 ];
 const {rows,state}=await readPortalList({...p,q,role,activity:activityKey,from:from||'',to:to||''},columns,'created_at','desc',50)`
  WITH audit_rules AS (
   SELECT code,family,"primary" AS is_primary FROM jsonb_to_recordset(${JSON.stringify(auditCorrelationRules)}::jsonb)
   AS j(code text,family text,"primary" boolean)
  ), confirmed_pairs AS (
   SELECT max(a.id) FILTER (WHERE r.is_primary) AS business_id,
          max(a.id) FILTER (WHERE NOT r.is_primary) AS technical_id
   FROM siliquanta.audit a JOIN audit_rules r ON r.code=a.action
   WHERE a.operation_id IS NOT NULL AND a.target ~ '^[1-9][0-9]{0,17}$'
   GROUP BY a.operation_id,a.created_at,a.actor,a.target,r.family
   HAVING count(*)=2 AND count(*) FILTER (WHERE r.is_primary)=1
  ), visible_activity AS (
   SELECT a.id::text,a.actor,coalesce(a.actor_name,t.actor_name) AS actor_name,
    coalesce(a.actor_email,t.actor_email) AS actor_email,coalesce(a.actor_role,t.actor_role) AS actor_role,
    a.action,a.target,a.created_at,coalesce(a.override_reason,t.override_reason) AS override_reason,
    coalesce(a.before_value,t.before_value) AS before_value,coalesce(a.after_value,t.after_value) AS after_value,
    t.id::text AS technical_id,t.action AS technical_action,a.operation_id
   FROM siliquanta.audit a
   LEFT JOIN confirmed_pairs p ON p.business_id=a.id
   LEFT JOIN siliquanta.audit t ON t.id=p.technical_id
   WHERE NOT EXISTS(SELECT 1 FROM confirmed_pairs grouped WHERE grouped.technical_id=a.id)
  )
  SELECT id,actor,actor_name,actor_email,actor_role,action,target,created_at::text,override_reason,before_value,after_value,
   technical_id,technical_action,operation_id
  FROM visible_activity
 WHERE (${q}='' OR strpos(lower(concat_ws(' ',actor,actor_name,actor_email,action,target,before_value->>'title',after_value->>'title')),lower(${q}))>0)
   AND (${role}='all' OR coalesce(actor_role,'unknown')=${role})
   AND (${legacyAction}='' OR strpos(action,${legacyAction})=1 OR strpos(technical_action,${legacyAction})=1)
   AND (${activityKey}='' OR CASE WHEN ${activityKey}='other' THEN NOT(split_part(action,'.',1)=ANY(${recognized}::text[])) ELSE split_part(action,'.',1)=ANY(${prefixes}::text[]) END)
   AND (${from}::date IS NULL OR (created_at AT TIME ZONE 'Asia/Kolkata')::date>=${from}::date)
   AND (${to}::date IS NULL OR (created_at AT TIME ZONE 'Asia/Kolkata')::date<=${to}::date)`;
 const recordNames=await resolveAuditRecordNames(rows.map(r=>({action:r.action,target:r.target,before_value:r.before_value,after_value:r.after_value})));
 return <>
  <ListPageHeading count={state.total} title="Global audit history" description="Read-only operational activity across portals. Historical entries may lack identity snapshots."/>
  <PortalList listKey="admin-audit" title="All audit records" columns={columns} server={state} filters={[
   {key:'q',label:'Search audit history',placeholder:'Name, email, actor or record',wide:true,defaultVisible:true},
   {key:'role',label:'Role',kind:'select',options:roles.map(value=>({value,label:value})),defaultVisible:true},
   {key:'activity',label:'Activity type',kind:'select',options:auditActivityTypes.map(({value,label})=>({value,label})),defaultVisible:true},
   {key:'from',label:'From (IST)',kind:'date',defaultVisible:true},{key:'to',label:'To (IST)',kind:'date',defaultVisible:true}
  ]} rows={rows.map(r=>{
   const d=auditDescription(r.action),record=auditRecord({action:r.action,target:r.target,before_value:r.before_value,after_value:r.after_value});
   const found=record.lookup?recordNames.get(record.lookup.type+':'+record.lookup.ref):undefined;
   const name=record.display||found?.name||'Record name unavailable';
   const changes=summarizeAuditChanges(r.action,r.before_value,r.after_value);
   const actionLabel=found?.kind==='webinar'?d.label.replace(/^Session /,'Webinar '):found?.kind==='demo'?d.label.replace(/^Session /,'Demo class '):d.label;
   return {id:String(r.id),cells:[
    <span key="time">{istDate(r.created_at)}</span>,
    <span key="actor"><strong>{r.actor_name||'Name not captured'}</strong>{r.actor_email&&<small>{r.actor_email}</small>}</span>,
    <span key="role">{r.actor_role==='multiple'?'Multiple roles':r.actor_role||'Unknown / legacy'}</span>,
    <BusinessDialog key="action" icon="eye" label={actionLabel} title="Read-only audit record" description={actionLabel} wide>
     <dl className="audit-summary">
      <div><dt>Performed by</dt><dd>{r.actor_name?auditSafeText(r.actor_name):'Name not captured'}{r.actor_role&&' · '+r.actor_role}</dd></div>
      <div><dt>When</dt><dd>{istDate(r.created_at)} IST</dd></div>
      <div><dt>Affected record</dt><dd>{auditSafeText(name)}</dd></div>
     </dl>
     {r.override_reason&&<p>An emergency intervention reason was recorded. Its text is not shown here.</p>}
     <section aria-labelledby={'audit-changes-'+r.id}>
      <h3 id={'audit-changes-'+r.id}>Recorded changes</h3>
      {changes.rows.length>0&&<table className="audit-changes-table" aria-label="Recorded changes">
       <thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
       <tbody>{changes.rows.map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{row.before}</td><td>{row.after}</td></tr>)}</tbody>
      </table>}
      {changes.descriptionChanged&&<p>The session description was edited. Its text was not captured in the audit.</p>}
      {changes.incomplete?<p>Some before-and-after values were not captured for this entry.</p>:
       !changes.rows.length&&!changes.descriptionChanged&&<p>No changes to the fields shown here were recorded.</p>}
     </section>
     <details><summary>Technical references{r.technical_id?' (2 records)':''}</summary>
      <p>Audit #{r.id} · {r.action}</p>
      {r.technical_id&&<p>Audit #{r.technical_id} · {r.technical_action}</p>}
      {r.operation_id&&<p>Operation reference: {r.operation_id}</p>}
     </details>
    </BusinessDialog>,
    <span key="record">{name}</span>
   ]};
  })} emptyTitle="No matching audit records" emptyDescription="Try adjusting filters."/>
 </>;
}
