import { createHash, timingSafeEqual } from 'node:crypto';

export const providerDailyLimit = 3000;
export const reservedForRegularMail = 600;
export const maxDailyCampaign = providerDailyLimit - reservedForRegularMail;

export function positiveInt(value,key,{min=1,max,defaultValue}) {
  if (value == null || value === '') value=String(defaultValue ?? '');
  if (!/^[1-9][0-9]*$/.test(value) || Number(value)<min || Number(value)>max) throw new Error('Invalid campaign setting: '+key);
  return Number(value);
}

export function campaignBudget(env) {
  return {
    perDay:positiveInt(env.CAMPAIGN_MAX_PER_24H,'CAMPAIGN_MAX_PER_24H',{max:maxDailyCampaign,defaultValue:maxDailyCampaign}),
    minGapSeconds:positiveInt(env.CAMPAIGN_MIN_GAP_SECONDS,'CAMPAIGN_MIN_GAP_SECONDS',{min:5,max:3600,defaultValue:36}),
  };
}

export function jobAuthorized(header,secret) {
  if (typeof secret!=='string' || Buffer.byteLength(secret)<32 || typeof header!=='string' || header.length>4096) return false;
  const digest = x=>createHash('sha256').update(x).digest();
  return timingSafeEqual(digest(header),digest('Bearer '+secret));
}

export function campaignDatabaseConfig(env) {
  if (env.CAMPAIGN_MANAGER_ENABLED!=='1' && env.CAMPAIGN_MANAGER_PREVIEW!=='1') return null;
  if (!env.CAMPAIGN_DATABASE_URL || env.CAMPAIGN_DATABASE_ISOLATED!=='true') return null;
  if (env.VERCEL_ENV==='production' && env.CAMPAIGN_MANAGER_ENABLED!=='1') return null;
  const u=new URL(env.CAMPAIGN_DATABASE_URL);
  const identity = x=>[x.hostname.toLowerCase().replace(/-pooler(?=\.)/,'').replace(/^localhost$/,'127.0.0.1'), x.pathname].join('/');
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  if (!['postgresql:','postgres:'].includes(u.protocol) || !u.hostname ||
      !/^\/[a-zA-Z0-9_-]+$/.test(u.pathname) || u.search || u.hash ||
      (local && env.VERCEL_ENV==='production')) throw new Error('Invalid isolated campaign database');
  if (env.DATABASE_URL && identity(u)===identity(new URL(env.DATABASE_URL))) throw new Error('Campaign DB must be separate from the application DB');
  // Do not trust query-string SSL overrides; configuration is intentionally explicit.
  return { connectionString:u.href, ssl:local ? false : {rejectUnauthorized:true}, max:2, idleTimeoutMillis:10000, connectionTimeoutMillis:5000, statement_timeout:12000 };
}
