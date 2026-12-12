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
