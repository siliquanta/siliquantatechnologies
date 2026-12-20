import 'server-only';
import type {db} from './db';

const pageSize=10;
export type FollowUpEntry={id:string;body:string;createdAt:string;recordedBy:string|null};

export async function readLeadFollowUpHistory(sql:ReturnType<typeof db>,id:string,actorId:string,historyPage:unknown){
 const requested=typeof historyPage==='string'&&/^[1-9][0-9]{0,5}$/.test(historyPage)?Number(historyPage):1;
 const [result]=await sql`WITH matching AS (
  SELECT id,actor,body,created_at FROM siliquanta.lead_notes WHERE lead_id=${id}::bigint
 ), stats AS (
  SELECT count(*)::int AS total,least(${requested}::int,greatest(1,ceil(count(*)::numeric/${pageSize})::int)) AS page FROM matching
 ), selected AS (
  SELECT * FROM matching ORDER BY created_at DESC,id DESC LIMIT ${pageSize}
  OFFSET (SELECT (page-1)::bigint*${pageSize}::bigint FROM stats)
 )
 SELECT total,page,coalesce((
  SELECT jsonb_agg(jsonb_build_object(
   'id',n.id::text,'body',n.body,'createdAt',n.created_at,
   'recordedBy',CASE WHEN n.actor=${actorId} THEN 'You' ELSE a.actor_name END
  ) ORDER BY n.created_at DESC,n.id DESC)
  FROM selected n LEFT JOIN LATERAL (
   SELECT btrim(a.actor_name) AS actor_name FROM siliquanta.audit a
   WHERE n.actor<>${actorId} AND a.actor=n.actor AND a.created_at=n.created_at AND a.target=${id}
    AND a.action IN ('lead.followup.updated','lead.details.updated','lead.manual.created')
    AND nullif(btrim(a.actor_name),'') IS NOT NULL
   ORDER BY a.id DESC LIMIT 1
  ) a ON true
 ),'[]'::jsonb) AS entries FROM stats`;
 return {total:Number(result.total),page:Number(result.page),pageSize,entries:result.entries as FollowUpEntry[]};
}
