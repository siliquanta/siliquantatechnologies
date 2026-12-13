import 'server-only';
import {cache} from 'react';
import {unstable_cache} from 'next/cache';
const catalogPolicy = {revalidate: 60, tags: ['public-catalog']};
import {db} from './db';import original from '../data/courses.json';
export type Course=typeof original[number];
async function loadCourses():Promise<Course[]>{if(!process.env.DATABASE_URL)return original;const sql=db();const rows=await sql`SELECT slug,content FROM siliquanta.courses`;return original.map(c=>{const row=rows.find(r=>r.slug===c.slug);return row?{...c,...row.content,slug:c.slug}:c})}
async function loadBatches(slug?:string){if(!process.env.DATABASE_URL)return [];const sql=db();return await sql`SELECT id,course_slug,title,starts_on::text,schedule FROM siliquanta.batches WHERE published AND starts_on>=current_date AND (${slug||null}::text IS NULL OR course_slug=${slug||null}) ORDER BY starts_on,id`}
export const contentDefaults={heroTitle:'Turn logic into design.',heroDescription:'Learn and build your career in Physical Design, Design Verification and Analog Circuit Design through online training with EDA tools.',purposeTitle:'Bridge the gap between learning and design.',purposeDescription:'Our purpose is to make semiconductor design education structured, accessible and practical. We focus on fundamentals and real design workflows.',aboutDescription:'Siliquanta Technologies offers online VLSI and semiconductor training programs.'};
async function loadContent(){if(!process.env.DATABASE_URL)return contentDefaults;const sql=db();const rows=await sql`SELECT key,value FROM siliquanta.site_content`;return {...contentDefaults,...Object.fromEntries(rows.filter(r=>Object.hasOwn(contentDefaults,r.key)).map(r=>[r.key,r.value]))} as typeof contentDefaults}

// Public non-personal catalog data only; admin writes invalidate this tag.
export const getCourses = cache(unstable_cache(loadCourses, ['public-courses-v1'], catalogPolicy));
export const getContent = cache(unstable_cache(loadContent, ['public-site-copy-v1'], catalogPolicy));
// Upcoming dates stay fresh across day boundaries and never cache form or user data.
export const getBatches = cache(loadBatches);
