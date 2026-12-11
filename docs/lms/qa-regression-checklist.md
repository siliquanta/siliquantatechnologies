# QA fixes acceptance
Use existing private QA batches and test accounts. Do not touch real records. 
- Select the older of two Student enrolments. Navigate across every sidebar tab, including dashboard and courses. Verify same enrolment ID in URL; reload; verify homework still present.
- Class schedule: create draft with missing joining URL; attempt publish and read explicit error. Publish a future class, create a class more than 60 minutes old, verify upcoming appears first and past has no Join class. Existing classes default to 60 minutes; new durations editable.
- Grade a submitted link and verify Student still opens their submitted work. Verify private PDFs remain protected.
- Attendance: draft/future/cancelled class absent from picker and rejected on write; published started class remains eligible.
- Trainer: verify calendar, upcoming Join link, posting material, PDF downloads, grading, student academic progress. Verify another batch ID cannot be accessed, including direct PDF route. Trainer cannot access fees or grant enrollment.
- Cancel or reschedule a future published class with reason; verify student schedule and announcement, no joining link for cancelled class. Restore via Schedule again. Verify duplicate version rejected. No email/WhatsApp transport configured, announcements are in-portal notifications.
- Use Switch account on each portal; complete Clerk sign-in with the intended account. Do not disable verification. OTP delivery/resend behavior needs real browser/Clerk verification.
- Existing QA batches remain private; no fixture data inserted into shared testing DB by this release. Actual meeting-provider entry requires live provider link.
