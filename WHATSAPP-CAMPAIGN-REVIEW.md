# SiliQuanta WhatsApp Manual Sender — manual-only review
Owner requested one free manual workflow, replacing the confusing automated/API version. The feature branch starts from verified deployed commit 2667a95; previous automated preview/commits are retained as history only. No changes to main or live production and no live messages authorized.

## Single workflow
1. Import authorized CSV, XLSX or XLS contacts (or enter one mobile manually). Up to 10,000 local records, mobile only required; deduplication, invalid-row report, worksheet selection, column mapping, blank Excel template.
2. Record actual WhatsApp opt-in evidence for individually or explicitly selected contacts. No import creates consent, no opted-out record can open a chat.
3. Write a personalized, editable message. The system inserts name and optional site / enquiry links plus opt-out instructions, then previews one message.
4. Click Open WhatsApp chat (uses official wa.me click-to-chat). This only prefills the message; you personally press Send in WhatsApp Business. No auto-send, bot, bulk tab opening, paid API or scheduler. Attach any brochure/poster manually in WhatsApp.
5. Return and confirm you personally pressed Send. Mark skipped or opted out if applicable. Sent is user-confirmed, not a provider delivery/read claim. Next eligible contact skips completed and opted-out contacts.
6. Save the private JSON session and progress CSV; restore the same session after closing. Contacts and progress remain local in the browser until you make an explicit link click or save your file; do not share the checkpoint. Preserve opt-outs and previous sent records.

## Safety and scope
- New admin-only Manual Sender, unchanged existing email/admin/student/trainer and public site. No WhatsApp DB, provider token or paid subscription required. All old automated actions, worker and webhook endpoints hard-disabled. Original automated implementation and deployments retained only as rollback history; no automatic code path is connected to the manual page. No new migration or database access.
- Isolated preview uses fictional contacts and simulates chat opening and manual confirmation, never opens a real recipient chat. The private admin page can open real links only after separate production approval; the user's personal Send click is required. WhatsApp account restrictions and consent policy apply.
- Only normal manual one-to-one messaging in the WhatsApp Business app; no claims about free business broadcasts or paid API tiers.
- Official click-to-chat: https://faq.whatsapp.com/5913398998672934/ and business policy https://business.whatsapp.com/policy

Production release package includes only the verified manual UI, local import and progress helpers, and admin navigation. It deliberately excludes the former automated Cloud API adapter, server actions, worker, webhook, schema migration and preview route. No database changes.
