# Dynamic course catalogue
The original three brochure programs remain fallback seed data. Database rows override them and new rows are included. Active course options and public pages use the same cached catalogue, invalidated on creation/edit/archive/restore. Existing slugs cannot be changed. Archive is reversible and refuses courses referenced by batches, enquiries or marketing sessions; it never deletes academic records. Existing scoped enrolment and batch authorization remains unchanged. Public options, CRM import validation, public APIs, sitemap, batch creation and event validation now consult the catalogue. No migration is required for this approach; the archive marker is stored in existing course JSON content.
## Acceptance checks
- Create a unique synthetic course and module in the authorized test environment; check public course details, footer, sitemap, admissions, brochure, CRM, CSV preview, batch creation, enrollment and event selectors.
- Reject duplicate slugs and unknown course options; ensure existing records still open.
- Archive a disposable unreferenced course, confirm it is no longer offered; restore and retest. Attempt to archive a referenced course and verify the rejection.
- Test concurrent creation/archive with data entry; review remaining legacy/static marketing copy and all account roles.
- Verify responsive course cards, detail view, editing, confirmation and validation error handling. Do not claim completion before actual tests pass.
