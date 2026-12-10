# Privacy and security release checklist
- Review company privacy notice and confirm retention/deletion policy, jurisdiction, contact and processors before launch. No automated deletion is assumed.
- Enable Google Analytics only with a valid GA4 Measurement ID; disable enhanced measurement options that could collect form interactions or query strings in GA4 settings. Confirm denied consent makes no analytics requests.
- Clerk uses verified-email allowlist; production instance and rotated keys required for launch.
- Public forms use same-origin validation, bounded JSON, honeypot, explicit consent, rate limiting and idempotency. Global rate cap is a defense-in-depth measure, not full bot protection.
- Use a least-privilege PostgreSQL application role with access only to Siliquanta schema. Run migrations under a separate owner role; never commit credentials.
- Keep preview deployments isolated and noindex. Do not send production student information to previews.
- Validate security headers, auth denial, admin actions and database migration before deployment.
