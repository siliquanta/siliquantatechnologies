// Manual-only WhatsApp: no automated worker, credentials, database or provider calls.
export const dynamic='force-dynamic';
export async function POST(){return new Response('Not found',{status:404})}
export const GET=POST;
