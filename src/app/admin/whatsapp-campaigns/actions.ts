'use server';
// Obsolete automated campaign actions intentionally disabled by owner request.
// The manual sender is browser-local and has no server mutation or delivery action.
export async function whatsappAction(_action:unknown){return {ok:false as const,error:'Automated WhatsApp campaigns are disabled.'}}
export async function refreshWhatsApp(){return null}
