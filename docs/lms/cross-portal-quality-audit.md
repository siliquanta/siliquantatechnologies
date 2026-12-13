# Issue-by-issue UI/UX remediation
The thirteen issues are split into a sequential stack of draft PRs. The earlier combined audit is superseded. Each review compares against its immediate predecessor; do not deploy individual intermediate revisions without checking dependency compatibility.
1. Follow-up history: visible, readable recent notes.
2. Lead creation: close successful creation form and show Done.
3. Assignment method: accessible matched pill controls.
4. Shared confirmation: major save helpers and one-time assessment confirmation.
5. Remove duplicate trainer directory shortcut.
6. All portal shells: immediate active navigation and content skeleton.
7. Courses: cards and separate read-first detail.
8. Batches: RD list and scoped roster link.
9. Webinars: RD sessions/registrations and create modal.
10. Website: grouped content editor and partial updates.
11. Blogs: RD list and separate editor.
12. Dynamic course catalogue: database additions, validated options and reversible archive; date-only Add Lead form.
13. Header, sidebar and breadcrumbs across roles; also carry forward trainer grading and student attendance RD lists from the prior audit.
## Acceptance gates
Run the complete automated pipeline and authorized role-specific browser tests. Validate light/dark/mobile, all forms, list filter/sort/column controls and exact pagination, duplicate submission, errors, confirmation semantics, navigation latency, account switching, course CRUD and archival race cases, public rendering and permission boundaries. No new environment. A code change is not proof of successful live behavior. Some custom mutation controls and applicable lists still require detailed review; the prior audit did not establish exhaustive coverage. No deployment is requested at this stage.
