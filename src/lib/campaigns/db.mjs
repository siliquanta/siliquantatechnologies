import pg from 'pg';
import { campaignDatabaseConfig } from './config.mjs';

let pool;
export function campaignPool(env=process.env) {
  const config=campaignDatabaseConfig(env);
  if (!config) return null;
  pool ??= new pg.Pool(config);
  return pool;
}
