export const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
export function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && email.split('@')[0].length <= 64 && EMAIL.test(email) && !email.includes('..') ? email : null;
}
export function parseRecipients(value: string) {
  const parts = value.split(/[\r\n,;]+/).map(x=>x.trim()).filter(Boolean);
  if (parts[0]?.toLowerCase()==='email') parts.shift();
  if (parts.length > 2400) throw new Error('At most 2,400 addresses per campaign.');
  const emails = parts.map(normalizeEmail);
  if (emails.some(x=>x===null)) throw new Error('Enter valid email addresses, one per line or a single-column CSV.');
  return [...new Set(emails as string[])];
}
export function validMessage(subject: string, body: string) {
  return !!subject.trim() && subject.trim().length <= 200 && !/[\u0000-\u001f\u007f]/.test(subject.trim()) &&
    !!body.trim() && Buffer.byteLength(body.trim()) <= 60000 && !body.includes('\0');
}
export function parseSchedule(value: string) {
  if (!value) return new Date();
  // datetime-local is explicitly IST; never interpret in the server timezone.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Invalid date.');
  const date = new Date(value+':00+05:30');
  if (!Number.isFinite(date.getTime()) || new Date(date.getTime()+330*60000).toISOString().slice(0,16)!==value || date.getTime() < Date.now()-60000) throw new Error('Choose a future date and time.');
  return date;
}
