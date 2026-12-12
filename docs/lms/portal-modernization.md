# Portal modernization — phased delivery

One branch and one PR per phase. Each phase is reviewed, tested in an isolated preview, and approved before merging. Never run a migration or seed against production during preview QA. No automatic production deploy.

## Phase 1 — technical foundation
- Request-scoped identity reuse, shared sign-out redirect, persistent student workspace, content loading boundaries, pending navigation feedback, registration-first public entry.
- Opt-in server timing (PORTAL_PERF_LOG=1): no SQL, parameters, or personal information logged. Use preview only for diagnosis; record before/after with network traces and browser timing.
- Append-only audit schema groundwork; legacy rows remain unchanged. Identity snapshot population, full audit coverage, and admin audit UI are later work. Database owner can disable triggers; use a separate runtime role without DDL/TRUNCATE privileges and independent backups for stronger protection.
- Preserve current server permissions, private/no-store responses and batch access checks. No cross-user caching.
- Validate direct routes, login, registration, locked/enrolled student tabs, batch persistence, revocation, account switch, admin/trainer navigation, error retry, and reduced motion.
- Run build, existing CI DB and Playwright checks, and real Clerk regression in an isolated environment. Measure cold and warm navigation, sign-out and registration; no latency promises before measurement.

## Phase 2 — business operations and authorization
- Admin course/batch/student flow, modal creation/enrolment, centralized student/trainer management, assignment and reassignment, invite-only trainer registration, verified student activation.
- Separate public course visibility from operational batch lifecycle. Financial/access states independent. Server permission matrix: trainer academic writes only in assigned batches; Admin business writes, read-only academic oversight and explicit audited emergency override.
- Migration and populated-data checks; invitation delivery/outbox, retry/idempotency and status, centralized notification foundation.

## Phase 3 — CRM, academic and finance workflows
- Manual leads, duplicate checks, compact filters and data table with wide three-column details modal, admission lifecycle, CRM-to-enrolment continuity.
- Transfer all academic modules to Trainer: curriculum, academic reports, classes, resources, labs, assignments, assessment creation/results, attendance, announcements and support. Preserve existing student history.
- Centralized notifications, finance instalments/discounts/due dates/receipts/refunds, read-only academic monitoring, actor snapshots and global immutable audit coverage.

## Phase 4 — unified UI/UX
- Shared design tokens/components and theme across all three portals, compact Admin/Student banners, trainer sidebar/dashboard and task-oriented dashboard, student next actions, subtle KPI colors, breadcrumbs, support options, responsive tables/dialogs/help/empty states.
- Validate keyboard, focus, contrast, reduced motion, mobile and desktop. Preserve public website branding and behavior.

## Phase 5 — release qualification
- End-to-end role journeys with disposable accounts/data, direct-route and cross-batch security, audit immutability, invitation delivery, financial reconciliation, responsive and performance regression.
- Confirm isolated Neon/Clerk configuration, migration rehearsal and rollback/recovery plan, preview evidence, user review; production release only on explicit approval.

## Explicit approved scope and release gates
- Admin owns courses, batch lifecycle/website visibility, trainer allocation, invitations, students, access, offline finance; trainer owns ALL academic operations (batch curriculum, academic reports, live classes, recordings, study materials, practical labs, assignments and assessments, plus attendance, announcements and doubt support).
- Keep current academic operations reachable until Trainer-side functional parity, direct-route authorization and regression tests pass; then replace the Admin academic tools with read-only oversight and separately authorized, reason-required audited intervention. No financial data in trainer reports.
- Trainer UI is a full redesign matching Admin/Student: persistent sidebar/header, dashboard, batch selector, role-scoped KPIs, calendar/day agenda, pending grading, attendance and unanswered doubts; all modules are responsive and accessible. Student dashboard: next class, continue learning, deadlines, attendance, results, announcements, fees and certificate eligibility.
- Shared design system: compact headings/help, semantic color, keyboard/focus, dialogs, tables, filters, loading/empty/error states, themes, breadcrumbs and three-channel student support. CRM includes complete admission lifecycle, manual leads, duplicate checks, filters, table, wide details dialog, notes and conversion without duplicate data entry.
- Finance: instalments, fee arrangements independent of access, discounts/scholarships, due dates, balances, references, receipts, refunds/corrections, reporting; centralized notifications with retry/idempotency and bell in every portal; global Admin-only immutable audit actor name/email/role snapshots and meaningful before/after values. Performance profiling and tests throughout.
- Phase 2 invitation configuration: PORTAL_INVITATIONS_ENABLED=1, PORTAL_INVITATION_ORIGIN (explicit HTTPS origin), RESEND_API_KEY, NOTIFICATION_FROM; non-production delivery requires PORTAL_INVITATION_TEST_EMAILS. Do not configure production recipients or send real emails from preview. Delivery statuses are provider acceptance, not proof of inbox receipt. Retry is bounded to the provider idempotency window; explicit renew/resend and revoke actions are implemented. Automated dispatch remains follow-up work. Trainer registration never grants a role without matching verified email and active batch assignment.
- Phase 2 is stacked on draft Phase 1; build, DB rehearsal, role/real-Clerk preview tests and performance evidence required before merge.

## Phase 3 implementation notes and QA gates
- Trainer academic tabs now expose existing shared curriculum, delivery (classes/recordings/materials/labs), assignment, assessment, progress, attendance, announcements and support workflows. Admin academic pages default to read-only; server writes require assigned verified trainer or allowlisted admin with 10–500 character emergency reason (ACADEMIC_OVERRIDE_EMAILS). No financial data is exposed in trainer reports. Validate every workflow with real role accounts before merge; full sidebar/dashboard design remains Phase 4.
- Audit inserts inherit verified actor name/email/role via transaction-local context, row metadata is allowlisted and append-only. Legacy rows and actions without actor context remain explicitly unknown; authentication events, full action coverage, export, independent tamper-resistant storage/runtime role restrictions and privacy review still require work. Audit metadata intentionally excludes private file data, answers and message bodies.
- CRM manual entry, duplicate check, pipeline stages, archived leads, compact filters, wide details dialog and atomic save; conversion uses existing verified enrolment. CSV import/export, bulk actions and comprehensive date filters remain follow-up.
- Fee plans preserve existing paid records, net balances include refund ledger, full/partial offline refunds are recorded, no money is transferred; schedule sums must equal net agreement. Confirm financial reconciliation, refund receipt/history presentation and edge cases before release.
- Central role-scoped in-app notices, read state, header links and operational email queue for class updates/certificates; email uses explicit PORTAL_NOTICE_EMAIL_ENABLED=1 plus existing sender/origin and test allowlist. Admin manual delivery/retry only; automatic dispatch, fee reminders, richer reminders, and real provider verification are outstanding. No live email or migration in development.
- Migration sequence 019–022 must be rehearsed twice on disposable populated database; run phase-3 regression, real authentication and authorization tests. Existing Phase 1/2 browser test failure remains a merge blocker.

## Phase 4 — workspace design implementation
- Shared scoped theme tokens: navy/cyan brand, semantic KPI colors, accessible focus, responsive spacing and restrained motion; saved device preference shared across portals, Clerk appearance configured through provider. Public website styles remain isolated.
- Persistent Trainer workspace layout with grouped sidebar, mobile navigation, batch selector, breadcrumb, real assigned-batch KPIs, upcoming classes and workload. Existing academic components and permission checks remain in place.
- Admin welcome starts immediately below header, View website moved to header, compact colorful KPI tiles, dynamic breadcrumb labels loaded via admin-authorized no-store API; student dashboard welcome and actionable academic/fee/certificate summaries. Support modal uses verified public email, WhatsApp and contact route.
- Review all portal screens in light/dark and at 375/768/1440px with real authenticated preview accounts. Check table scrolling, dialogs, keyboard focus, theme persistence, switching accounts, mobile nav, academic authorization and no public style regressions. No pixel-perfect or latency claim without visual and runtime evidence.

## Phase 5 — independent audit and corrective changes
All four PRs had failed CI at audit time. Phase 1–3: public motion baseline null; Phase 4: type error at Trainer workspace layout. Phase 5 maps typed batch data at the service boundary. CI now reruns on synchronize. Migration 023 protects assignment/assessment history, rejects archived/stale lead conversion, renews revoked/expired trainer invites and invalidates student invitations when access is suspended/revoked; class schedule changes recheck verified trainer email in the transaction. Fee plan rows use stable keys/controlled values; summaries use canonical net-paid function. Additional CRM, attendance, student dashboard, notification styling and navigation fixes. No production changes.
**Unverified release gates:** full line-by-line audit of every unique file, complete real Clerk/Neon authenticated flows, preview environment isolation, actual invitation delivery, automatic notification dispatch, fee reminders, CSV/bulk CRM, independent audit tamper protection and auth-event coverage, pixel-level visual review, accessibility and latency benchmarks. These are not implied by a green CI run. Do not merge until evaluated. Existing data anomalies are not silently rewritten.

### Additional release corrections
- Phase 5 baseline commit 0d29167 passed build, 5 unit tests, 15 DB regression suites and 22 Chromium tests on run 49030698560. Subsequent changes need their own CI result.
- CRM CSV import (100 records, 100 KB, transactional, duplicate skipping), filtered export (10,000 cap, spreadsheet formula escaping, audit event), bulk archive/restore/priority and date filters. Export is administrator-only, no-store.
- Migrations 024–025, daily scheduled delivery endpoint protected by CRON_SECRET and opt-in PORTAL_SCHEDULED_DELIVERY. PORTAL_FEE_REMINDERS_ENABLED controls generation. Existing email flags, HTTPS sender origin and preview allowlist still required. Scheduler is bounded and idempotent; Vercel daily cron at 08:30 IST, manual retry retained. Verify volume and choose a more frequent supported schedule before deployment if needed. Fee reminders use net payments and suppress stale pending email. No live emails sent.

- Auth audit: signed Clerk session lifecycle webhook endpoint (CLERK_AUTH_AUDIT_ENABLED=1 and CLERK_WEBHOOK_SIGNING_SECRET), migration 026, event deduplication and hashed session references. Subscribe to session.created, session.ended, session.removed, session.revoked. Events reflect provider sessions, not exact portal visits; identity may be unavailable for deleted accounts. Verify delivery and provider logs. Optional DBA script db/provision-runtime-role.sql; not applied, requires non-owner runtime login and separate immutable backup/evidence storage.
- Authenticated responsive matrix added for every listed portal navigation route at 320, 375, 390, 768, 1024, 1440, 1920 widths and both themes. Test requires disposable loopback PostgreSQL and explicit Clerk development test sessions for Admin, Trainer and two Students; no production credentials. Screenshots are test artifacts from disposable data only. Matrix is not part of placeholder-key CI and has not yet been run. Review screenshot evidence and dialogs, accessibility, network latency and actual email delivery separately.
