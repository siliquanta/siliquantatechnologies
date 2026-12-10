import {clerkMiddleware} from '@clerk/nextjs/server';
import {NextResponse,type NextRequest,type NextFetchEvent} from 'next/server';
const clerk=clerkMiddleware();
export default function middleware(req:NextRequest,event:NextFetchEvent){const path=req.nextUrl.pathname;if(path!=='/admin'&&!req.cookies.getAll().some(c=>/^__session(?:_|$)/.test(c.name)&&c.value)){if(path.startsWith('/api/'))return NextResponse.json({error:'Unauthorized'},{status:401});return NextResponse.redirect(new URL('/admin',req.url))}return clerk(req,event)}
export const config={matcher:['/admin/:path*','/api/admin/:path*']};
