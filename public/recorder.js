// Records network audio only. Never requests microphone or screen access.
(function(){
 const startButton=id('record-start'),stopButton=id('record-stop'),message=id('record-message'),files=id('record-files');
 let source=null,session=null,pendingDownloads=new Set();
 function ready(){startButton.disabled=!!session||!source||audio.paused;stopButton.disabled=!session}
 function setSource(url,name){stop('換台已停止錄音');source={url:new URL(url,location.href).href,name};ready()}
 function tick(){if(!session)return;const elapsed=Math.floor((Date.now()-session.started)/1000);message.textContent='錄音中 · '+session.source.name+' · '+String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0')+' · '+(session.bytes/1048576).toFixed(1)+' MB'}
 async function request(url,s,kind='bytes'){
  const response=await fetch(url,{signal:s.controller.signal,credentials:'same-origin',cache:'no-store'});
  if(!response.ok)throw Error('直播音源無法讀取（'+response.status+'）');return kind==='text'?response.text():new Uint8Array(await response.arrayBuffer())
 }
 async function hls(s){
  let url=s.source.url,text=await request(url,s,'text');
  if(text.includes('#EXT-X-STREAM-INF:')){const lines=text.split(/\r?\n/);let variant;for(let i=0;i<lines.length;i++)if(lines[i].startsWith('#EXT-X-STREAM-INF:')){variant=lines.slice(i+1).find(x=>x.trim()&&!x.startsWith('#'));break}if(!variant)throw Error('無法讀取直播清單');url=new URL(variant,url).href;text=await request(url,s,'text')}
  const seen=new Set();let first=true;
  while(session===s&&!s.controller.signal.aborted){
   if(!text.startsWith('#EXTM3U'))throw Error('無法讀取直播清單');
   if(text.includes('#EXT-X-KEY:')&&!text.includes('METHOD=NONE'))throw Error('此直播的音源不支援錄音');
   if(text.includes('#EXT-X-MAP:'))throw Error('此直播格式目前不支援錄音，請改選 A-Line 或 MP3／AAC 電台');
   let segments=text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#')).map(x=>new URL(x,url).href);
   // Begin with the newest complete segment, then keep only subsequent segments.
   if(first){for(const old of segments.slice(0,-1))seen.add(old);segments=segments.slice(-1);first=false}
   for(const segment of segments){if(seen.has(segment))continue;seen.add(segment);const data=await request(segment,s);if(session!==s)return;const decoded=RadioRecordingFormat.extractAudio(data);if(s.bytes&&s.ext!==decoded.kind)throw Error('音訊格式已變更，已保留變更前的錄音');s.parts.push(decoded.data);s.bytes+=decoded.data.byteLength;s.ext=decoded.kind;s.type=decoded.kind==='mp3'?'audio/mpeg':'audio/aac';if(s.bytes>=250*1048576){stop('已達單檔上限，錄音已儲存');return}}
   if(text.includes('#EXT-X-ENDLIST')){stop('直播已結束，錄音已儲存');return}
   await new Promise(resolve=>{const done=()=>{clearTimeout(timer);s.controller.signal.removeEventListener('abort',done);resolve()};const timer=setTimeout(done,2500);s.controller.signal.addEventListener('abort',done,{once:true})});
   if(s.controller.signal.aborted)return;text=await request(url,s,'text')
  }
 }
 async function direct(s){
  const response=await fetch(s.source.url,{signal:s.controller.signal,credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error('直播音源無法讀取');
  const type=(response.headers.get('content-type')||'').split(';')[0];
  if(/mpegurl/i.test(type)){await response.body?.cancel();return hls(s)}
  if(type==='audio/mpeg'||/\.mp3(?:$|\?)/i.test(s.source.url)){s.type='audio/mpeg';s.ext='mp3'}
  else if(/audio\/(aac|aacp)/i.test(type)||/\.aac(?:$|\?)/i.test(s.source.url)){s.type='audio/aac';s.ext='aac'}
  else {await response.body?.cancel();throw Error('此電台格式目前不支援錄音，請改選 A-Line 或 MP3／AAC 電台')}
  if(!response.body?.getReader)throw Error('此瀏覽器無法儲存直播，請使用 Safari 或 Chrome');const reader=response.body.getReader();
  while(session===s){const {done,value}=await reader.read();if(done){stop('直播已結束，錄音已儲存');return}if(value?.byteLength){s.parts.push(value);s.bytes+=value.byteLength;if(s.bytes>=250*1048576){stop('已達單檔上限，錄音已儲存');return}}}
 }
 function save(s){if(!s.bytes)return false;const blob=new Blob(s.parts,{type:s.type}),url=URL.createObjectURL(blob);pendingDownloads.add(url);const date=new Date(s.started),stamp=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')+'_'+[date.getHours(),date.getMinutes(),date.getSeconds()].map(n=>String(n).padStart(2,'0')).join('-');const name=s.source.name.replace(/[\\/:*?"<>|]/g,'_')+'_'+stamp+'.'+s.ext;let row=document.createElement('div');row.className='recording-file';let link=document.createElement('a');link.href=url;link.download=name;link.onclick=()=>pendingDownloads.delete(url);link.textContent='下載 '+name+'（'+(s.bytes/1048576).toFixed(1)+' MB）';let preview=document.createElement('audio');preview.controls=true;preview.preload='none';preview.src=url;preview.setAttribute('aria-label','試聽 '+name);row.append(link,preview);files.prepend(row);return true}
 function stop(reason='錄音已完成，請點下方下載儲存'){
  const s=session;if(!s)return;session=null;s.controller.abort();clearInterval(s.timer);const saved=save(s);s.parts=[];message.textContent=saved?reason:'尚未收到音訊，沒有產生錄音檔';ready()
 }
 async function start(){
  if(session||!source||audio.paused)return;const s={source:{...source},parts:[],bytes:0,started:Date.now(),controller:new AbortController(),type:'audio/aac',ext:'aac'};session=s;ready();tick();s.timer=setInterval(tick,1000);
  try{if(/\.m3u8(?:$|\?)/i.test(s.source.url))await hls(s);else await direct(s)}catch(error){if(error.name==='AbortError'||session!==s)return;const detail=error instanceof TypeError?'此電台不允許讀取錄音音源，請改錄 A-Line 或其他電台':error.message;stop('連線中斷，已保留收到的音訊');message.textContent=detail+(s.bytes?'；已保留的錄音可在下方下載':'')}
 }
 startButton.onclick=start;stopButton.onclick=()=>stop();audio.addEventListener('playing',ready);audio.addEventListener('pause',()=>{stop('播放已暫停，錄音已儲存');ready()});audio.addEventListener('error',()=>{stop('播放已中斷，錄音已儲存');ready()});
 window.addEventListener('beforeunload',event=>{if(session||pendingDownloads.size){event.preventDefault();event.returnValue=''}});
 window.radioRecorder={setSource,stop};ready();
})();
