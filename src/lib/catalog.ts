import 'server-only';
import {cache} from 'react';
import {unstable_cache} from 'next/cache';
const catalogPolicy = {revalidate: 60, tags: ['public-catalog']};
import {db} from './db';import original from '../data/courses.json';
export type Course=typeof original[number];
export type CatalogCourse=Course&{archived?:boolean};
async function loadCourses():Promise<CatalogCourse[]>{
 if(!process.env.DATABASE_URL)return original;
 const rows=await db()`SELECT slug,content FROM siliquanta.courses ORDER BY slug`;
 const merged=new Map<string,CatalogCourse>(original.map(c=>[c.slug,c]));
 for(const row of rows){const data=row.content;if(!data||typeof data!=='object')continue;const c={...merged.get(row.slug),...data,slug:row.slug} as CatalogCourse;if(typeof c.title==='string'&&typeof c.summary==='string'&&Array.isArray(c.modules)&&c.modules.every(m=>Array.isArray(m)&&m.length===2&&m.every(x=>typeof x==='string')))merged.set(c.slug,c)}
 return [...merged.values()];
}
export async function isActiveCourse(slug:string){return !!slug&&(await getCourses()).some(c=>c.slug===slug)}
async function loadBatches(slug?:string){if(!process.env.DATABASE_URL)return [];const sql=db();return await sql`SELECT id,course_slug,title,starts_on::text,schedule FROM siliquanta.batches WHERE published AND starts_on>=current_date AND (${slug||null}::text IS NULL OR course_slug=${slug||null}) ORDER BY starts_on,id`}
export const contentDefaults={heroTitle:'Turn logic into design.',heroDescription:'Learn and build your career in Physical Design, Design Verification and Analog Circuit Design through online training with EDA tools.',purposeTitle:'Bridge the gap between learning and design.',purposeDescription:'Our purpose is to make semiconductor design education structured, accessible and practical. We focus on fundamentals and real design workflows.',aboutDescription:'Siliquanta Technologies offers online VLSI and semiconductor training programs.'};
async function loadContent(){if(!process.env.DATABASE_URL)return contentDefaults;const sql=db();const rows=await sql`SELECT key,value FROM siliquanta.site_content`;return {...contentDefaults,...Object.fromEntries(rows.filter(r=>Object.hasOwn(contentDefaults,r.key)).map(r=>[r.key,r.value]))} as typeof contentDefaults}

// Public non-personal catalog data only; admin writes invalidate this tag.
const localFixtureMode=process.env.LOCAL_DB_TEST==='1'&&!process.env.VERCEL&&!!process.env.DATABASE_URL&&['127.0.0.1','localhost','::1'].includes(new URL(process.env.DATABASE_URL).hostname);
export const getAllCourses = cache(localFixtureMode?loadCourses:unstable_cache(loadCourses, ['public-courses-v2'], catalogPolicy));
export const getCourses=cache(async()=>(await getAllCourses()).filter(c=>!c.archived));
export const getContent = cache(unstable_cache(loadContent, ['public-site-copy-v1'], catalogPolicy));
// Upcoming dates stay fresh across day boundaries and never cache form or user data.
export const getBatches = cache(loadBatches);
