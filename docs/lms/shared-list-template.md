# Shared portal list template

SiliQuanta's implementation follows the approved RD-807 layout and screenshots while retaining its own design tokens. No private reference repository code is copied.

- Shared ListPageHeading, PortalList, ListRowActions, list model, SQL paging and filter preferences.
- Primary list heading: title, record count, explanation, Know more and Help. Existing breadcrumbs remain in the portal shell.
- Default compact filters; Manage Filters / Manage Columns are independent and preferences persist per list schema. Action menus stay visible in horizontally scrolling tables.
- Server-mode lists query the full authorized dataset, not merely the current page. Count and page use a single SQL snapshot. Sort keys are allow-listed; filter values are bound parameters. Client-mode lists receive the full already-authorized dataset. No new permission, mutation or arbitrary lifecycle toggle is granted.

## Converted views

Admin: lead CRM, student/trainer/invitation directories, fees/payments, audit history, course batches, batch student roster, batch reports, academic resources (all four kinds), assessment attempts.

Trainer: dashboard batch workload, academic resources (all four kinds), progress reports, assessment attempts.

Student: instalment schedule, payment receipts, certificates.

Calendar, notification inbox, course cards, learning content cards, assessment/assignment editors, interactive attendance and document/print views remain purpose-specific rather than being forced into a table. Existing create/edit actions use their original shared dialogs and server actions. Existing workflow statuses (such as enrolled or graded) are not turned into uncontrolled binary switches.

## Verification

Run the regular PR workflow. The synthetic list fixture is available only with LOCAL_DB_TEST=1, a loopback DB and no Vercel environment. Browser test checks synchronized pagination, sorting, filter/column independence, action menu and narrow viewport overflow in both themes. The DB test checks global sorting, filtering, page clamping and bound input safety. Authenticated visual review is still required on the actual portals before calling the rollout complete.
