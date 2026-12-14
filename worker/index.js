export default {
 async fetch(request) {
  const path = new URL(request.url).pathname;
  const origin=request.headers.get('Origin');
  const allowedOrigin='https://totorosasdvg.github.io';
  const cors=origin&&origin.toLowerCase()===allowedOrigin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
  if(request.method==='OPTIONS'&&path.startsWith('/aline/'))return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'Range','Access-Control-Max-Age':'86400'}});
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
  if(path.startsWith('/aline/')) {
   const name=path.slice(7);
   if(name!=='chunklist.m3u8'&&!/^media_\d+\.ts$/.test(name)) return new Response('Not found',{status:404});
   try {
    const upstream=await fetch('http://202-39-43-67.hinet-ip.hinet.net:1935/live/RA000001/'+name,{signal:AbortSignal.timeout(15000),redirect:'manual'});
    if(!upstream.ok){console.error('A-Line upstream status',upstream.status);return new Response('Stream unavailable',{status:502})}
    return new Response(request.method==='HEAD'?null:upstream.body,{headers:{...cors,'Content-Type':name.endsWith('.m3u8')?'application/vnd.apple.mpegurl':'video/mp2t','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
   } catch(error) {console.error('A-Line upstream error',error.message);return new Response('Stream unavailable',{status:502}); }
  }
  const asset=assets[path==='/'?'/index.html':path];
  if(!asset)return new Response('Not found',{status:404});
  return new Response(request.method==='HEAD'?null:asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 }
};
