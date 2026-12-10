import 'server-only';
import {neon} from '@neondatabase/serverless';
export function db(){const url=process.env.DATABASE_URL;if(!url)throw new Error('Database not configured');return neon(url)}
