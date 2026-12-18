# Siliquanta Email Campaign Manager: Hostinger readiness

Branch: `feature/email-campaign-manager`. Production baseline: Git commit
`85b47e3ec3b1eea369e85aa5b838e267f2cfafbf`, Vercel
`dpl_GHq8oyH8VCQZt9pyKrSuVmY2cYs2`. No Git merge, production deployment,
background scheduler activation, secrets, live email, mailbox settings, DNS, or existing email flows changed.

## Verified account parameters and policy

Mailbox limits verified by the owner in Hostinger hPanel (not inferred from plan name):
**3,000 messages per rolling 24 hours; 35 MB outgoing MIME message; 25 MB
outbound attachment; 100 recipients per message; 20 GB storage; 200,000 stored
messages.** No provider hourly limit was supplied or assumed. Campaigns use
one recipient per message. The app budgets **2,400 rolling-day attempts by
default** (configurable from 1 to 2,400) and reserves **at least 600** of the
documented mailbox allowance outside this software. This is not a reservation
enforced by Hostinger; the app cannot measure manual business emails. If regular
mail exceeds the headroom, the provider may defer or reject the remaining mail.

Hostinger Mail supports legal, solicited mail, including explicitly opted-in
promotions within plan limits. Its terms prohibit unsolicited outreach and call
for real sender/reply-to details, opt-out, and a physical postal address where
applicable. The sender requires a verified postal address and policy approval
before activation. Hostinger recommends Reach for large-scale campaigns; 2,400 is
a technical cap, not approval to send at that rate or a deliverability promise.
Start materially below the cap with a small opted-in pilot only after approval.
No new provider, purchase, plan upgrade or campaign is authorized by this code.

Public DNS previously checked read-only: Hostinger MX and SPF, three Hostinger
DKIM selectors and DMARC p=none. Published DNS is not evidence of delivered
alignment or DKIM coverage of RFC 8058 one-click headers. Verify those with
designated test recipients after separate permission.

Sources: [SMTP](https://www.hostinger.com/support/1575756-how-to-get-email-account-configuration-details-for-hostinger-email/),
[provider limits](https://www.hostinger.com/support/4625828-parameters-and-limits-of-hostinger-email/),
[mail campaigns](https://www.hostinger.com/support/1583510-is-mass-mailing-supported-at-hostinger/),
[Hostinger terms](https://www.hostinger.com/in/legal/universal-terms-of-service-agreement?noBack=1).

## Implemented

- Admin-only campaign dashboard and server-side action guards. Record explicit
  opt-in evidence, manually suppress, choose exact recipients, create a plain
  text draft, review and approve a UTC schedule, pause/resume or stop queued work.
  Use `{{first_name}}` in subject/body; no guess if the name is absent.
- SMTP via implicit TLS on port 465 with the existing Siliquanta sender and
  reply-to. Individual envelope, stable message ID and body/link unsubscribe.
  Only a registry PDF whose bytes match the operator-pinned SHA-256 is attached.
  Checks PDF signature/end marker and raw byte cap, then actual encoded MIME
  length. Only a trusted, reviewed PDF belongs in the registry: this is not an
  antivirus scan or an arbitrary file upload.
- Isolated queue, hashed opt-out tokens, one-click POST and browser confirmation
  (GET never opts out), durable manual/opt-out/hard-bounce suppression and
  rechecks immediately before SMTP. No claims about mail already in flight.
- Automatic scheduler loop and a separate authenticated job endpoint; neither is
  activated. DB transactions serialize reservations and enforce the rolling
  attempts budget plus configurable spacing (36 seconds by default, app policy).
  No duplicate recipient per campaign, safe bounded backoff, no retry after
  ambiguous DATA, crashes held for review. Known permanent address rejections
  can suppress automatically. A single scheduler request processes at most one
  reservation, and actual speed also depends on tick frequency and runtime.
- Dashboard shows SMTP accepted, pending, failed, unsubscribed, rolling campaign
  quota, suppressions and reviews. No fabricated delivered count or open/click
  tracking. Declines SMTP AUTH block further claims until reviewed.

## Offline use and eventual rollout

1. Use a new isolated PostgreSQL database, not the website/student database.
   Apply `027_campaign_delivery.sql` then `028_campaign_scheduler.sql` to that
   database as migration owner. Use `db/campaign-runtime-grants.sql` for a
   separate non-owner runtime role. Do not run these against student data.
2. In a protected preview set `CAMPAIGN_MANAGER_PREVIEW=1`,
   `CAMPAIGN_DATABASE_ISOLATED=true` and the test DB URL as a server-side value;
   use only synthetic opt-ins and the standalone offline tests. Keep SMTP
   credentials absent. In preview the worker refuses live SMTP even if someone
   sets its approval flags. No scheduler or environment settings changed in
   Vercel.
3. After separate approval, choose an existing always-on job runner with server
   secrets. `npm run campaign:scheduler` is a sequential timer that polls the
   approved HTTPS job endpoint via POST with a dedicated secret (minimum 32
   bytes). The app must separately be configured and approved before the
   endpoint will claim work. Do not replace or repurpose the current portal
   cron. Vercel Hobby cron only runs once a day and is not sufficient for
   minute-scale delivery; use the separate runner or an approved scheduler
   configuration, without assuming a plan upgrade.
4. First verify an isolated signed-in preview, the owner-approved postal
   address, opt-in evidence, PDF, and the public unsubscribe endpoint. Store
   secrets only in server-side settings. Use a current SMTP/consent policy
   review, and confirm the approved scope before `CAMPAIGN_LIVE_APPROVED`,
   `CAMPAIGN_SCHEDULER_APPROVED` or any SMTP test. Use real email only with
   separately approved designated recipients. Set `CAMPAIGN_LIVE_APPROVED=false`
   and stop the runner to halt future sends. A send already handed to the mail
   server cannot be recalled. Investigate any ambiguous delivery before a manual
   retry. Never simply requeue ambiguous outcomes.
5. Existing subscriber unsubscribe links use stored token hashes and remain
   usable after secret changes. The worker will refuse to send on a token
   mismatch; rotate only with a tested token migration plan that preserves old
   opt-outs. Do not restore flags by deleting suppressions.

## Test commands and coverage

- `npm run test:campaign-delivery`: safety gates, personalization, PDF SHA and
  byte limits, sender, retry classes, scheduler authorization/cadence, opt-out
  requests and server output hygiene.
- `CAMPAIGN_TEST_PGLITE=/absolute/path/to/pglite/dist/index.js npm run test:campaign-queue`:
  isolated PostgreSQL migration and end-to-end dummy queue operations including
  explicit selection and approval, scheduled time, duplicate prevention,
  pause/stop, competing claims, cooldowns and quota, manual suppression,
  unsubscribe, hard bounce, uncertain outcomes, and actual dashboard counts.
- No real mailboxes, credentials, recipients, production databases or network
  emails are used by these tests. Admin account access and provider-confirmed
  delivery require separate authorized verification. Bulk upload and existing
  transactional enrolment integrations are outside this checkpoint and unchanged.
- `CAMPAIGN_TEST_PGLITE=/absolute/path/to/pglite/dist/index.js CAMPAIGN_TEST_PGLITE_SOCKET=/absolute/path/to/pglite-socket/dist/index.js node --test tests/campaign-http.test.mjs` after `npm run build`: starts a loopback-only Next.js app and disposable PostgreSQL socket to check real unsubscribe persistence, admin redirect, scheduler authorization/disablement, and public pages.

## Dependency audit

The production dependency audit flagged three package entries: high findings
in PostCSS and Zod, plus the related moderate Next.js entry. Dependency
declarations in this batch are unchanged from the previous feature checkpoint;
the audit reported no Nodemailer finding. The installed dependency tree is
not cleared for production by the passing application tests. Review patched
versions and retest the existing website separately before live rollout. Audit
references: [PostCSS](https://github.com/advisories/GHSA-r28c-9q8g-f849),
[Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).
