# Cross-portal quality audit — December 2026

The review is based on the 13 Admin issues and the Human-First UI/UX rules supplied in the project conversation. The shared controls follow the previously established RD list component. A Git branch, not a new deployment environment, holds the changes.

## Implementation coverage

| Issue | Current implementation | Remaining acceptance gate |
| --- | --- | --- |
| 01 Follow-up notes | Larger readable note cards, latest first, clearly labeled history | Complete history and human-readable author snapshots; actual visual review |
| 02 Lead creation | Shared post-save confirmation closes edit dialog, readable result and Done; Add Lead date-only and full-width fixed note | Actual authenticated create and duplicate test |
| 03 Trainer picker | Pill-shaped existing/invite mode control | Existing trainer assignment and invitation delivery test |
| 04 Confirmation coverage | Shared SaveForm, ActionForm, EnrollmentForm, LeadEditor and BlogEditor use shell confirmation | Audit remaining custom mutation controls and real role-specific tests; distinguish delivery outcomes |
| 05 Trainer directory | Removed duplicate toolbar link | Visual confirmation |
| 06 Navigation | Optimistic active sidebar item and destination-specific content skeleton on sidebar navigation in all three shells | Measure actual authenticated navigation, query/route changes and failure handling |
| 07 Courses | Separate linked course cards and detail editor | Dynamic add/archive, data model, read-only overview/edit flow |
| 08 Batches | RD list, create/edit popups, link to existing student roster | Validate against existing batch data and permissions |
| 09 Webinars | RD session and registration lists, create/edit popups | Validate create, registrations, locked fields and visibility |
| 10 Website content | Section cards and isolated edit dialogs, partial key updates | Draft/live preview workflow and concurrent update test |
| 11 Blogs | RD list, separate article editors, confirmation | Rich editing/preview and publication regression |
| 12 Catalogue + Add Lead | Add Lead date-only, full-width fixed note, right-aligned action | Dynamic course data across all public and portal validators and selectors |
| 13 Header/breadcrumb | Removed redundant account labels and switch buttons in all three shells, Admin website link at sidebar end; added article/course/registration hierarchy | Full route and mobile verification, actual nested record titles |

## Cross-portal source audit

Admin: checked shared shell, navigation, CRUD form helpers, CRM dialogs, course and website management, event and blog editors, academic record and student record structures. The directory and financial list components were previously converted; do not claim uninspected custom mutation handlers are covered by the shared helper.

Trainer: shared SaveForm handles teaching forms and grade submission. Grading assignment/submission lists now use PortalList with scoped full-dataset server filtering and accurate counts. Calendar and interactive attendance marking retain task-specific controls. Academic assignment/assessment definitions, communications and other record lists need an additional detailed review. Existing trainer scope checks are unchanged.

Student: shared SaveForm handles assignment submission, quiz submission and support requests. One-time assessment submission has a pre-submit confirmation. Attendance history now uses PortalList and retains verified student/batch scope. Learning content, course cards, notification inbox and actual assessment-taking views are not forced into tables. Fee/certificate lists retain their existing shared list implementation.

## Release gates

- All new UI and source changes require TypeScript/build, unit, database and browser test results.
- Test every actual role using authorized test accounts; verify no additional access, permissions or private data leakage.
- Validate light/dark, 320/390/768/1366/1920 widths, keyboard interaction, modal focus, unsaved changes, and error/success states.
- Check real query-only and cross-route navigation, including slow network and interrupted transitions; measure latency before deciding on backend optimizations.
- No new environment. Do not promote an unqualified revision or change public animations.
- Dynamic course creation/deletion remains a coordinated backend task. Current hardcoded JSON catalogue is not replaced in this branch; a visual Add course button alone would be misleading. Preserve original slugs and references to historic enrollments.
