import { campaignPool } from '../../../../lib/campaigns/db.mjs';
import { applyUnsubscribe, showUnsubscribe } from '../../../../lib/campaigns/unsubscribe.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Context) {
  return showUnsubscribe((await params).token);
}

export async function POST(request: Request, { params }: Context) {
  return applyUnsubscribe(request, (await params).token, campaignPool);
}
