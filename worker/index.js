// RFC 1321 MD5 for the broadcaster's ASCII playback-signature input.
// Signing parameters are supplied through server secrets and never shipped as assets.
function alineMD5(input){
 const data=new TextEncoder().encode(input),n=Math.ceil((data.length+9)/64)*64,padded=new Uint8Array(n);padded.set(data);padded[data.length]=128;
 const view=new DataView(padded.buffer);view.setUint32(n-8,data.length*8,true);view.setUint32(n-4,Math.floor(data.length/536870912),true);
 const shifts=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];let state=[0x67452301,0xefcdab89,0x98badcfe,0x10325476];
 for(let offset=0;offset<n;offset+=64){let [a,b,c,d]=state;
  for(let i=0;i<64;i++){let f,g;if(i<16){f=(b&c)|(~b&d);g=i}else if(i<32){f=(d&b)|(~d&c);g=(5*i+1)%16}else if(i<48){f=b^c^d;g=(3*i+5)%16}else{f=c^(b|~d);g=(7*i)%16}
   const shift=shifts[Math.floor(i/16)*4+i%4],value=(a+f+Math.floor(Math.abs(Math.sin(i+1))*4294967296)+view.getUint32(offset+g*4,true))|0;
   const next=(b+((value<<shift)|(value>>>(32-shift))))|0;a=d;d=c;c=b;b=next;
  }state=state.map((x,i)=>(x+[a,b,c,d][i])|0);
 }
 const result=new Uint8Array(16),out=new DataView(result.buffer);state.forEach((v,i)=>out.setInt32(i*4,v,true));return btoa(String.fromCharCode(...result)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function appAlineSource(request,cors,env){
 const headers={...cors,'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'},ip=new URL(request.url).searchParams.get('ip')||'';
 const parts=ip.split('.');if(parts.length!==4||parts.some(p=>!/^\d{1,3}$/.test(p)||Number(p)>255)||parts.map(Number).join('.')!==ip)return new Response('{"error":"Invalid playback IP"}',{status:400,headers});
 if(!env?.ALINE_SIGNING_1||!env?.ALINE_SIGNING_2)return new Response('{"error":"Playback service unavailable"}',{status:503,headers});
 const now=Math.floor(Date.now()/1000)+28800,expire1=now+300,expire2=now+172800,resource='/live/RA000001/';
 const query=new URLSearchParams({token1:alineMD5(resource+expire1+ip+env.ALINE_SIGNING_1),token2:alineMD5(resource+expire2+ip+env.ALINE_SIGNING_2),expire1:String(expire1),expire2:String(expire2)});
 return Response.json({url:'https://applelineradiow-hichannel.cdn.hinet.net'+resource+'chunklist.m3u8?'+query,refreshAfter:240},{headers});
}

async function presence(request,env,cors){
 const u=new URL(request.url),headers={...cors,'Content-Type':'application/json','Cache-Control':'no-store'};
 try{
  if(request.method==='POST'){
   const token=u.searchParams.get('id');if(!/^[0-9a-f-]{36}$/.test(token||''))return new Response('{}',{status:400,headers});
   await env.DB.prepare('INSERT INTO radio_presence (id, seen) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET seen=excluded.seen').bind(token,Date.now()).run();
   await env.DB.prepare('DELETE FROM radio_presence WHERE seen < ?').bind(Date.now()-120000).run();
  }else if(request.method!=='GET')return new Response('{}',{status:405,headers});
  const row=await env.DB.prepare('SELECT COUNT(*) AS count FROM radio_presence WHERE seen >= ?').bind(Date.now()-120000).first();
  return Response.json({count:row.count,windowSeconds:120},{headers});
 }catch{return new Response(JSON.stringify({count:null}),{status:503,headers})}
}

const alineDiscovery='https://ipget2.apple-line.com/alinePlayer.php';
function alineTarget(value){
 try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='applelineradiow-hichannel.cdn.hinet.net'&&!u.port&&!u.username&&!u.password&&/^\/live\/RA000001\/(?:playlist\.m3u8|chunklist(?:_[0-9]+)?\.m3u8|media_[0-9]+\.ts)$/.test(u.pathname)?u:null}catch{return null}
}
function rewriteAline(text,base,origin){
 if(!text.trimStart().startsWith('#EXTM3U'))throw Error('Invalid playlist');
 const resource=value=>{const target=alineTarget(new URL(value,base).href);if(!target)throw Error('Invalid resource');return origin+'/aline/resource?source='+encodeURIComponent(target.href)};
 return text.split(/\r?\n/).map(line=>!line.trim()?line:line.startsWith('#')?line.replace(/URI="([^"]+)"/g,(_,value)=>'URI="'+resource(value)+'"'):resource(line.trim())).join('\n');
}
async function alineRelay(request,cors){
 const url=new URL(request.url),root=['/aline/chunklist.m3u8','/aline/source'].includes(url.pathname);let stage='discovery';
 if(!root&&url.pathname!=='/aline/resource')return new Response('Not found',{status:404,headers:cors});
 try{
  let target;
  if(root){
   const discovery=await fetch(alineDiscovery+'?_='+Date.now(),{headers:{'Cache-Control':'no-cache','User-Agent':'Mozilla/5.0','Referer':'https://ipget2.apple-line.com/radio_alineweb.php'},signal:AbortSignal.timeout(15000),redirect:'manual'});
   if(!discovery.ok)throw Error('discovery-'+discovery.status);
   target=alineTarget((await discovery.text()).trim());
  }else target=alineTarget(url.searchParams.get('source'));
  if(!target)return new Response('Unsupported resource',{status:400,headers:cors});
  if(url.pathname==='/aline/source')return Response.json({url:target.href},{headers:{...cors,'Cache-Control':'no-store'}});
  stage='upstream';const upstream=await fetch(target.href,{headers:{'Referer':'https://ipget2.apple-line.com/radio_alineweb.php','User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(15000),redirect:'manual'});
  if(!upstream.ok){await upstream.body?.cancel();throw Error('upstream-'+upstream.status)}
  const playlist=target.pathname.endsWith('.m3u8');
  const body=playlist?rewriteAline(await upstream.text(),target.href,url.origin):upstream.body;
  const headers={...cors,'Content-Type':playlist?'application/vnd.apple.mpegurl':'video/mp2t','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(request.method==='HEAD'){if(!playlist)await upstream.body?.cancel();return new Response(null,{headers})}
  return new Response(body,{headers});
 }catch(error){return new Response('A-Line stream unavailable' ,{status:502,headers:{...cors,'Cache-Control':'no-store','X-Aline-Error':/^((discovery|upstream)-[0-9]+|Invalid playlist|Invalid resource)$/.test(error.message)?error.message:stage+'-'+error.name}})}
}


function relayURL(value){try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||/^(localhost|.*\.(local|internal))$/i.test(u.hostname))return null;if(/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)){const [a,b]=u.hostname.split('.').map(Number);if(a===0||a===10||a===127||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a>=224)return null}if(u.hostname.includes(':'))return null;return u}catch{return null}}
function relayResource(value,entry){const u=relayURL(value),base=new URL(entry.url);if(!u||u.origin!==base.origin||!u.pathname.startsWith(base.pathname.slice(0,base.pathname.lastIndexOf('/')+1))||!/\.(m3u8|ts|m4s|mp4|aac|mp3)$/i.test(u.pathname))return null;try{if(decodeURIComponent(u.pathname).split('/').some(p=>p==='..'||p==='.'))return null}catch{return null}return u.href}
function relayMediaTarget(path,search,entry){try{const relative=decodeURIComponent(path);if(!relative||relative.startsWith('/')||/[\\:?#]/.test(relative)||relative.split('/').some(part=>part==='..'||part==='.'))return null;const base=new URL(entry.url);base.pathname=base.pathname.slice(0,base.pathname.lastIndexOf('/')+1)+relative;base.search=search;return relayResource(base.href,entry)}catch{return null}}
function rewriteRadioPlaylist(text,entry,id,origin,baseURL){
 if(!text.trimStart().startsWith('#EXTM3U')||text.length>1048576)throw Error('Not an HLS playlist');
 const resource=value=>{const target=relayResource(new URL(value,baseURL).href,entry);if(!target)throw Error('Unsupported playlist resource');const u=new URL(target),base=new URL(entry.url),directory=base.pathname.slice(0,base.pathname.lastIndexOf('/')+1),relative=u.pathname.slice(directory.length);return origin+'/relay/'+id+'/media/'+relative.split('/').map(encodeURIComponent).join('/')+u.search};
 return text.split(/\r?\n/).map(line=>{const value=line.trim();if(!value)return '';if(value.startsWith('#EXT-X-KEY:')&&!value.includes('METHOD=NONE'))throw Error('Encrypted streams are not relayed');if(value.startsWith('#'))return line.replace(/URI="([^"]+)"/g,(_,url)=>'URI="'+resource(url)+'"');return resource(value)}).join('\n')
}
async function fetchRadioSource(url,request){
 let target=relayURL(url);if(!target)throw Error('Unsupported stream URL');
 for(let hops=0;hops<4;hops++){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000),headers={'User-Agent':'RinkoRadio/1.2'};const range=request.headers.get('Range');if(range&&/^bytes=\d*-\d*$/.test(range))headers.Range=range;
  let response;try{response=await fetch(target.href,{method:request.method==='HEAD'?'HEAD':'GET',headers,redirect:'manual',signal:controller.signal})}finally{clearTimeout(timer)}
  if(response.status>=300&&response.status<400){const next=relayURL(new URL(response.headers.get('Location')||'',target).href);await response.body?.cancel();if(!next||!(next.hostname===target.hostname||next.hostname.endsWith('.rcs.revma.com')&&target.hostname.endsWith('.rcs.revma.com')))throw Error('Unsupported stream redirect');target=next;continue}
  return {response,url:target.href}
 }
 throw Error('Too many stream redirects')
}
async function radioRelay(request,cors){
 const url=new URL(request.url),catalog=typeof relayRegistry==='undefined'?{}:relayRegistry;
 if(url.pathname==='/relay/catalog.json')return new Response(JSON.stringify(Object.entries(catalog).filter(([,r])=>r.verified).map(([id,r])=>({id,kind:r.kind,originalUrl:r.originalUrl}))),{headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
 const match=url.pathname.match(/^\/relay\/([0-9a-f-]{36})\/(?:stream\.(m3u8|mp3|aac)|media\/(.+))$/i),entry=match&&catalog[match[1]];
 if(!entry)return new Response('Unknown radio station',{status:404,headers:cors});
 const isResource=match[3]!==undefined;const target=isResource?relayMediaTarget(match[3],url.search,entry):entry.url;
 if(!target)return new Response('Unsupported radio resource',{status:400,headers:cors});
 try{
  const {response, url:finalURL}=await fetchRadioSource(target,request);if(!response.ok)return new Response('Radio source unavailable',{status:502,headers:cors});
  const type=response.headers.get('Content-Type')||'',playlist=!isResource&&entry.kind==='hls'||/\.m3u8(?:$|\?)/i.test(target)||/mpegurl/i.test(type);
  if(/text\/html/i.test(type)){await response.body?.cancel();throw Error('Source returned a web page')}
  const headers={...cors,'Content-Type':playlist?'application/vnd.apple.mpegurl':type||({mp3:'audio/mpeg',aac:'audio/aac'}[entry.kind]||'video/mp2t'),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Expose-Headers':'Content-Type, Content-Length, Content-Range, Accept-Ranges'};
  if(request.method==='HEAD')return new Response(null,{headers});
  if(playlist){const text=await response.text();return new Response(rewriteRadioPlaylist(text,entry,match[1],url.origin,finalURL),{headers})}
  for(const key of ['Content-Range','Accept-Ranges']){const value=response.headers.get(key);if(value)headers[key]=value}
  return new Response(response.body,{status:response.status,headers})
 }catch(error){console.error('Radio relay',match[1],error.message);return new Response('Radio source unavailable',{status:502,headers:cors})}
}
export default {
 async fetch(request, env) {
  const path = new URL(request.url).pathname;
  const origin=request.headers.get('Origin');
  const allowedOrigin='https://totorosasdvg.github.io';
  const cors=origin&&origin.toLowerCase()===allowedOrigin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
  if(request.method==='OPTIONS'&&(path.startsWith('/aline/')||path.startsWith('/relay/')||path==='/presence'))return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET, HEAD, POST, OPTIONS','Access-Control-Allow-Headers':'Range','Access-Control-Max-Age':'86400'}});
  if(path==='/presence'){const o=request.headers.get('Origin');if(o&&o!==new URL(request.url).origin&&o.toLowerCase()!==allowedOrigin)return new Response('Forbidden',{status:403});return presence(request,env,cors)}
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
  if(path.startsWith('/relay/'))return radioRelay(request,cors);
  if(path==='/aline/app-source')return appAlineSource(request,cors,env);
  if(path.startsWith('/aline/'))return alineRelay(request,cors);
  const asset=assets[path==='/'?'/index.html':path];
  if(!asset)return new Response('Not found',{status:404});
  return new Response(request.method==='HEAD'?null:asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 }
};
