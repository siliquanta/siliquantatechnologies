import Link from 'next/link';
import {Award,CheckCircle2} from 'lucide-react';
import {Status} from '../../../../components/admin/ui';
import PortalDialog from '../../../../components/lms/portal-dialog';
import SaveForm from '../../../../components/lms/save-form';
import {istDate} from '../../../../lib/lms-shared';
import type {CertificateCompletion} from '../../../../lib/certificate-completion';
import {issueCertificate,revokeCertificate} from './actions';
import '../../../certificate-panel.css';

export type CertificateRecord={id:string;verification_code:string;student_name:string;course_title:string;issued_at:string;revoked_at:string|null;revocation_reason:string|null};
type Props={student:{name:string;email:string;status:string};courseTitle:string;batchTitle:string;completion:CertificateCompletion;certificates:CertificateRecord[];scope:{batch:string;course:string;enrollment:string}};

export default function CertificatesPanel({student,courseTitle,batchTitle,completion,certificates,scope}:Props){
 const active=certificates.find(row=>!row.revoked_at);
 const history=certificates.filter(row=>!!row.revoked_at);
 const eligible=['active','completed'].includes(student.status);
 const fields=<><input type="hidden" name="batch" value={scope.batch}/><input type="hidden" name="course" value={scope.course}/><input type="hidden" name="enrollment" value={scope.enrollment}/></>;
 const ratio=(a:number,b:number)=>b>0?a+' / '+b:'No records';
 return <div className="sq-cert-panel">
  <section className="aw-card sq-cert-overview" aria-labelledby="sq-cert-heading">
   <div className="sq-cert-heading"><Award size={21} aria-hidden="true"/><div><h2 id="sq-cert-heading">Completion &amp; certificates</h2><p>{active?'Issued':history.length?'Revoked · no valid certificate':'Not issued'}</p></div></div>
   <dl className="sq-cert-facts"><div><dt>Student</dt><dd>{student.name||'Name not recorded'}</dd><dd className="sq-cert-muted">{student.email}</dd></div><div><dt>Course and batch</dt><dd>{courseTitle}</dd><dd className="sq-cert-muted">{batchTitle}</dd></div><div><dt>Enrolment</dt><dd><Status value={student.status}/></dd></div></dl>
  </section>
  <section className="aw-card sq-cert-review" aria-labelledby="sq-cert-review-heading">
   <h2 id="sq-cert-review-heading">Completion checks</h2>
   <dl className="sq-cert-facts sq-cert-metrics">
    <div><dt>Learning resources completed</dt><dd>{ratio(completion.completedResources,completion.resources)}</dd></div>
    <div><dt>Assignments submitted / published</dt><dd>{ratio(completion.submitted,completion.assignments)}</dd><dd className="sq-cert-muted">{completion.graded} graded</dd></div>
    <div><dt>Assessments attempted / published</dt><dd>{ratio(completion.attempted,completion.assessments)}</dd></div>
    <div><dt>Classes attended / marked</dt><dd>{ratio(completion.present,completion.attendance)}</dd></div>
   </dl>
   <p className="sq-cert-muted">These counts support review but do not certify completion. Confirm with the assigned trainer before issuing.</p>
   {active?<p className="sq-cert-note"><CheckCircle2 size={17} aria-hidden="true"/> A valid certificate is already on file. Another cannot be issued.</p>:eligible?<PortalDialog primary label={history.length?'Issue replacement':'Issue certificate'} title="Issue completion certificate" description="Confirm the training completion and check the name before issuing." className="sq-cert-dialog">
    <SaveForm action={issueCertificate} label="Issue completion certificate">{fields}
     <label>Student name on certificate<input name="name" defaultValue={student.name} required maxLength={150}/></label>
     <label className="check"><input type="checkbox" name="confirmed" value="yes" required/><span>I verified course completion with the academic team and approve issuing this certificate.</span></label>
    </SaveForm>
   </PortalDialog>:<p className="sq-cert-note">Only active or completed enrolments can receive certificates.</p>}
  </section>
  {active&&<section className="aw-card sq-cert-issued" aria-labelledby="sq-cert-issued-heading">
   <h2 id="sq-cert-issued-heading">Issued certificate</h2>
   <dl className="sq-cert-facts"><div><dt>Name on certificate</dt><dd>{active.student_name}</dd></div><div><dt>Course at issuance</dt><dd>{active.course_title}</dd></div><div><dt>Issued on</dt><dd>{istDate(active.issued_at)} IST</dd></div><div><dt>Verification code</dt><dd><code>{active.verification_code}</code></dd></div></dl>
   <Link href={'/verify-certificate?'+new URLSearchParams({code:active.verification_code})} className="aw-secondary">Verify certificate</Link>
   <details className="sq-cert-revoke"><summary>Revoke certificate</summary><SaveForm action={revokeCertificate} label="Revoke certificate">{fields}
    <input type="hidden" name="id" value={active.id}/><label>Revocation reason<input name="reason" minLength={5} maxLength={500} required/></label>
   </SaveForm></details>
  </section>}
  {!!history.length&&<section className="aw-card" aria-labelledby="sq-cert-history-heading"><h2 id="sq-cert-history-heading">Revoked certificates</h2>
   {history.map(row=><details key={row.id} className="aw-editor-item"><summary><div><strong>{row.student_name}</strong><small>{row.course_title} · Revoked {istDate(row.revoked_at!)} IST</small></div><Status value="revoked"/></summary>
    <p>Issued {istDate(row.issued_at)} IST · <code>{row.verification_code}</code></p>{row.revocation_reason&&<p>{row.revocation_reason}</p>}
    <Link href={'/verify-certificate?'+new URLSearchParams({code:row.verification_code})} className="aw-secondary">Verify certificate</Link>
   </details>)}
  </section>}
 </div>;
}
