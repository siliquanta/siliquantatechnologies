import { campaignPool } from '../../../../lib/campaigns/db.mjs';
import { campaignJob } from '../../../../lib/campaigns/job.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// An approved scheduler calls this endpoint. No schedule is activated on this branch.
export async function POST(request: Request) {
  return campaignJob(request, process.env, campaignPool);
}
