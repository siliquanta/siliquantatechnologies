# Release checklist — Phase 5
Do not mark the commercial release complete until all items are independently verified.
1. Every PR head passes CI; review desktop/mobile screenshots and approve final imagery/brand.
2. Rehearse schema.sql, 002_admin.sql and 003_security.sql on disposable PostgreSQL. For hosted migration, confirm intended Neon database and backup; use additive schema only, never drop unrelated objects. Use separate least-privilege app role.
3. Run public form and admin browser journeys against a protected preview. Verify actual authorized Clerk user and denied non-admin user, course/module save/reload, publish/unpublish, lead status and audit history. No production student records in tests.
4. Configure verified Resend sender/API key; verify an actual notification and duplicate/retry behavior. Configure GA4 measurement ID and verify consent. Production Clerk keys must be configured before commercial launch.
5. Rotate previously shared database and Clerk secrets. Configure environment variables directly in Vercel; never commit them.
6. Import into Siliquanta team only. Keep automatic push deployments disabled via vercel.json; create reviewed deployment explicitly for the verified commit. Preview protected, no production alias change until approved checks.
7. Verify domain, production sitemap, all pages and form persistence; review privacy notice and retention policy.
8. Record exact commit, deployment ID, URL, migration evidence and all remaining limitations.
