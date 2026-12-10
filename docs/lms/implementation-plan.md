# Siliquanta integrated LMS — implementation contract
## Product decisions
Offline payments only; no payment gateway. Live and recorded classes use administrator-provided HTTPS links, no video hosting. Public website and existing brand remain intact. Students may register before admission. Every learning tab has a designed, actionable locked/empty state until an authorized administrator grants a course/batch enrolment by verified primary email. The server binds the first verified claim to the immutable Clerk account ID; email changes/account recovery require audited admin review. A revoked or suspended enrolment does not authorize learning content. Completed enrolments retain read access by default; new submissions require an active enrolment. No automatic expiry without an approved policy.

## Admin hierarchy
Courses -> batches -> students. Batch content is shared only with eligible members of that batch; individual student pages contain attendance, results, submissions, fees, certificates and access status. Admins can convert an enquiry, or add a student by email directly. A lead marked enrolled is not by itself an access grant. Existing public course/batch publication is independent of student entitlement.

## Ordered pull requests
1. Foundation: additive schema, verified identity and batch-scoped entitlement service, DB regressions.
2. Portal shell: branded sign-in/sign-up, full responsive student navigation, accessible locked/empty states and dashboard, public Student Login navigation. No mock student content.
3. Admission and admin hierarchy: course/batch drilldown, email-based enrolment, grant/suspend/revoke/restore, safe duplicate handling, enquiry conversion with audit; multi-enrolment course selector. Real Clerk two-account tests.
4. Learning delivery: class schedule in IST, controlled HTTPS live/recording links, materials and labs, module progress. Private storage for files or restricted links; external provider permissions must also be set correctly.
5. Assignments: batch-scoped tasks, due dates, text/link/private-file submissions, review, grading, resubmission policy and feedback.
6. Assessments: published MCQ tests, server-enforced attempts/deadlines, scoring, release results, never expose answer keys before authorized release.
7. Attendance and communication: class attendance, announcements, support queries, trainer accounts restricted to assigned batches, role/assignment audit.
8. Offline fees and certification: manual fee/payment ledger with receipts, no card/bank credentials, approved completion criteria, unique certificate IDs and verification, revocation history.
9. Release hardening: full workflow acceptance, visual review of every admin/student state, accessibility/mobile, migration rehearsal on populated disposable DB, authenticated cross-student and cross-batch negative tests, security review, backups and controlled deployment.

## UI and quality gates
Design the actual screens before release: existing logo, navy/cyan brand, compact admin workspace, student-friendly navigation, clear page hierarchy, purposeful empty/loading/error/success states. Review real browser screenshots at desktop/tablet/mobile widths. Test keyboard/focus and contrast. Every control must perform its advertised action, preserve entered values on errors and report accurate outcomes. No fake metrics or seeded demo records in production. Test authorized and unauthorized roles, direct URL and server action access, two students in distinct batches, status changes, duplicate requests, bad input, and existing public-site regressions. PR-only CI; focused branches; no automatic production deployment. The final production rollout requires successful real Clerk authentication, not a mocked identity. Protect all hosted student data and never put credentials in Git.

## Foundation boundary
This PR creates student identity and enrolment tables only. No public routes, new admin controls, storage integration, hosted migration or deployment. Future learning reads/writes must independently join student identity, active status, enrolment and target batch in their SQL; a previously loaded access object is not a permanent capability. Enrollment administration must verify the canonical course list and exact batch, normalize email and record the grant/revocation atomically.
