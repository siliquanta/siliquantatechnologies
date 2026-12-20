export function blogCoverResponse(data?:string|null){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(!data)return new Response(null,{status:404,headers});
 const bytes=Uint8Array.from(Buffer.from(data,'base64'));
 return new Response(bytes,{headers:{...headers,'Content-Type':'image/webp','Content-Disposition':'inline','Content-Security-Policy':"default-src 'none'"}});
}
