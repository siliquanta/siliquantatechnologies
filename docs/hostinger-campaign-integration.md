# Hostinger campaign sender: offline checkpoint
Production baseline: Git commit 85b47e3ec3b1eea369e85aa5b838e267f2cfafbf, Vercel deployment dpl_GHq8oyH8VCQZt9pyKrSuVmY2cYs2. Production, legacy notifications, mailbox and DNS are untouched.

## Provider findings
- Hostinger documents smtp.hostinger.com port 465 with implicit TLS. The SMTP username is the full mailbox address; authenticate with the mailbox's supported credential, stored only in a server-side secret. No password is needed for this checkpoint.
- Hostinger publishes rolling 24-hour limits of 100/day for free and trial mailboxes, 1,000/day for Starter, and 3,000/day for Standard/Premium. The actual mailbox plan, hourly limit and any additional domain caps are **unknown** until checked in hPanel (Emails → Mailboxes → View limits) or confirmed by Hostinger. Public caps are not settings for this account. Keep a separate campaign budget with capacity reserved for staff webmail; the queue counts only its own attempts.
- Hostinger publishes 25 MB for outbound attachments and 35 MB for the complete outbound message. The offline composer accepts an optional 10,000,000-byte PDF buffer; it does not fetch file paths or external URLs. No actual brochure was sent.
- Public DNS read-only check: MX priorities 5/10 point to mx1/mx2.hostinger.com; one SPF record authorizes _spf.mail.hostinger.com; the hostingermail-a/b/c DKIM CNAMEs all point to Hostinger's named selectors; DMARC is published as p=none (monitoring). These checks do not prove delivered-message DKIM/SPF alignment.
- Hostinger Mail is for solicited messages and explicitly opted-in promotions only. If this mailbox cannot support the required opt-in volume, prefer smaller batches within its existing capacity or separately evaluate Hostinger Reach with the owner's approval. Do not bypass provider limits, infer new recipients, spend money, or switch providers.

References: [SMTP configuration](https://www.hostinger.com/support/1575756-how-to-get-email-account-configuration-details-for-hostinger-email/), [limits](https://www.hostinger.com/support/4625828-parameters-and-limits-of-hostinger-email/), [permitted use](https://www.hostinger.com/support/1583510-is-mass-mailing-supported-at-hostinger/).

## What this branch does
- Adds an admin-only delivery settings panel behind CAMPAIGN_MANAGER_PREVIEW=1, unavailable on Vercel production. It displays no credentials, student data, or send action.
- Adds a separate queue migration (not automatically applied) and a callable worker, **not connected to a queue runner or cron**. Reservations are serialized, enforce configured rolling-hour/24-hour budgets, count attempted messages, reject duplicate campaign-recipient pairs, and gate consent, campaign approval/schedule, and suppression. Stale claims, failed authentication and ambiguous SMTP outcomes go to human review. Definite temporary failures get bounded backoff.
- Renders the exact From/Reply-to, individual envelope and opt-out headers. SMTP acceptance is not treated as delivery. Offline MIME tests use a memory-only Nodemailer transport.
- Does not attach a brochure to any existing enquiry workflow. Does not touch Resend, registration, portal notifications, Clerk or production data.

## Before enabling anything live
1. Verify hPanel plan/limits including any hourly or domain constraints. Confirm expected opt-in volume. Never copy an SMTP password into chat, client code, or Git.
2. Build the approved-recipient import/review flow, campaign actions and public unsubscribe GET-confirmation / one-click POST, verify consent, and connect the worker to a protected runner with an approved schedule and isolated database. In particular, the generated unsubscribe links have no public endpoint in this checkpoint. Do not call the live worker before that exists and is tested.
3. Verify preview using synthetic data and simulated delivery. Get explicit approval for any real SMTP credentials/test recipients, production migration, merge, deployment, and live activation. Do not change DNS or hPanel settings without separate approval.
4. Do not equate accepted with delivered; verified bounce/receipt collection is a separate phase. Disable any future runner and CAMPAIGN_LIVE_APPROVED to stop sending. Hold uncertain attempts for operator review, not automatic requeue.

## Tests
- `npm run test:campaign-delivery` tests gating, sender, MIME, PDF guards, injection prevention, and error categorization. It sends no email.
- `CAMPAIGN_TEST_PGLITE=/absolute/path/to/pglite/dist/index.js node --test tests/campaign-queue.test.mjs` uses an isolated PGlite fixture (install PGlite as an optional test tool, not an app dependency).
