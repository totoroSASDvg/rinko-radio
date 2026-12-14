// Pure helpers for the public Radio Browser directory.
(function(root){
 const PAGE_SIZE=60,ALINE_UUID='be11dee8-9ce2-4ff9-90c8-2ac8e4e36a56';
 function safeURL(value){try{const u=new URL(String(value||'').trim());return /^(https?:)$/.test(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}}
 function info(st){if(st.builtin)return {url:st.url,key:st.url,inline:true,homepage:'https://www.apple-line.com/'};const url=safeURL(st.url_resolved)||safeURL(st.url),homepage=safeURL(st.homepage);return {url,homepage,key:url||homepage||st.stationuuid,inline:!!url&&url.startsWith('https:'),external:homepage||url}}
 function query(criteria,offset=0){const popular=criteria.mode!=='all',p=new URLSearchParams({limit:String(PAGE_SIZE+1),offset:String(offset),hidebroken:String(popular),order:popular?'clickcount':'name',reverse:String(popular)});if(criteria.country)p.set('countrycode',criteria.country);if(criteria.name.trim())p.set('name',criteria.name.trim());return p}
 function mergePage(previous,raw,offset){if(!Array.isArray(raw))throw Error('目錄回傳格式不正確');const batch=raw.slice(0,PAGE_SIZE),seen=new Set(),stations=[];for(const st of [...previous,...batch]){if(!st||typeof st.name!=='string')continue;const key=st.stationuuid||[st.name,info(st).key].join('|');if(seen.has(key))continue;seen.add(key);stations.push(st)}return {stations,offset:offset+batch.length,more:raw.length>PAGE_SIZE}}
 function withAline(stations,criteria,aline){const clean=s=>s.toLowerCase().replace(/[\s-]/g,'');const match=clean('A-Line Radio 流行音樂 生活資訊').includes(clean(criteria.name));return criteria.country==='TW'&&match?[aline,...stations.filter(st=>st.stationuuid!==ALINE_UUID)]:stations}
 root.RadioDirectory={PAGE_SIZE,ALINE_UUID,safeURL,info,query,mergePage,withAline};
})(globalThis);
