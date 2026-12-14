let worldResults=[],worldActive=null,requestId=0,worldController,worldOffset=0,worldMore=true,worldLoading=false;
let worldCriteria={country:'',name:'',mode:'popular'};
const alineWorld={name:'A-Line Radio',stationuuid:RadioDirectory.ALINE_UUID,countrycode:'TW',country:'台灣',language:'流行音樂・生活資訊',codec:'AAC',url:'www.apple-line.com/',builtin:true};
const countryNames=new Intl.DisplayNames(['zh-Hant'],{type:'region'});
function worldStations(){return RadioDirectory.withAline(worldResults,worldCriteria,alineWorld)}
const apiHosts=['https://de1.api.radio-browser.info','https://at1.api.radio-browser.info'];
async function directory(path,signal){let error;for(const host of apiHosts){try{const response=await fetch(host+'/json/'+path,{cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(14000)]):AbortSignal.timeout(14000)});if(!response.ok)throw Error('目錄暫時無法使用');return await response.json()}catch(e){error=e;if(signal?.aborted)throw e}}throw error}
function mediaState(state){if('mediaSession' in navigator)navigator.mediaSession.playbackState=state}
function metadata(name){if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:name,artist:'聽浪 Radio',album:'全球即時廣播'})}}
try{if('audioSession' in navigator)navigator.audioSession.type='playback'}catch{}
audio.preload='none';
audio.addEventListener('playing',()=>{mediaState('playing');metadata(worldActive?.name||current[0]);id('status').textContent='播放中 · '+(worldActive?.name||current[0])});
audio.addEventListener('pause',()=>mediaState('paused'));
audio.addEventListener('error',()=>{mediaState('none');id('status').textContent='此串流目前無法播放，請改選其他電台'});
async function resumeRadio(){try{await audio.play()}catch(e){if(e.name!=='AbortError')id('status').textContent='播放未成功，請再按播放或改選其他電台'}}
async function stream(s,station=null){closeAudio();worldActive=station;select(s);worldActive=station;$('aside').hidden=false;id('status').textContent='連線中 · '+s[0];metadata(s[0]);const proxyBase=window.RADIO_CONFIG?.alineProxyBase||location.origin;const url=s[6]==='official'?new URL('/aline/chunklist.m3u8',proxyBase).href:s[6]?.mode==='relay'?s[6].url:s[4];const fallback=id('stream-fallback');const homepage=RadioDirectory.safeURL(station?.homepage||s[6]?.fallback);fallback.hidden=!homepage;if(homepage)fallback.href=homepage;window.radioRecorder?.setSource(url,s[0]);if(/\.m3u8(?:$|\?)/.test(url)&&!audio.canPlayType('application/vnd.apple.mpegurl')&&window.Hls?.isSupported()){hlsPlayer=new Hls();hlsPlayer.loadSource(url);hlsPlayer.attachMedia(audio);hlsPlayer.on(Hls.Events.MANIFEST_PARSED,resumeRadio);hlsPlayer.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal){hlsPlayer?.destroy();hlsPlayer=null;id('status').textContent='直播暫時無法連線，請稍後重試或使用官網收聽'}})}else{audio.src=url;await resumeRadio()}}
function externalStation(s){const url=RadioDirectory.safeURL(s[6]?.url);if(!url)return;select(s);window.open(url,'_blank','noopener,noreferrer')}
function stationData(st){const data=RadioDirectory.info(st);return [st.name,'','自訂',[st.country,st.language].filter(Boolean).join(' · '),data.key,0,...(data.relay?[{mode:'relay',url:data.relay.url,fallback:data.homepage}]:data.inline?[]:[{mode:'external',url:data.external}])]}
function playWorld(station){if(station.builtin){stream(base.find(s=>s[6]==='official'),station);return}const s=stationData(station);if(s[6]?.mode==='external'){externalStation(s);return}stream(s,station)}
id('play').onclick=()=>{if(current[6]?.mode==='external'){externalStation(current);return}if(current[6]==='official'){worldActive=null;openOfficial();return}if(current[1]){worldActive=null;window.open('https://'+current[4],'_blank','noopener,noreferrer')}else stream(current,worldResults.find(x=>(x.url_resolved||x.url)===current[4])||null)};
function skipWorld(step){const choices=worldStations().filter(st=>{const data=RadioDirectory.info(st);return data.inline||data.external});if(worldActive&&choices.length){let i=choices.indexOf(worldActive);playWorld(choices[(i+step+choices.length)%choices.length])}else{move(step);id('play').click()}}
if('mediaSession' in navigator)for(const [action,handler]of Object.entries({play:resumeRadio,pause:()=>audio.pause(),stop:()=>{closeAudio();mediaState('none')},previoustrack:()=>skipWorld(-1),nexttrack:()=>skipWorld(1)})){try{navigator.mediaSession.setActionHandler(action,handler)}catch{}}
function drawWorld(){
 const list=id('world-list');list.replaceChildren();const stations=worldStations();
 for(const [rank,st] of stations.entries()){
  const data=RadioDirectory.info(st),card=document.createElement('div');card.className='card';
  const play=document.createElement('button');play.className='station';play.disabled=!data.inline&&!data.external;
  const art=document.createElement('i');art.className='art';art.style.background=data.inline?'#98cdd8':'#f1cd82';art.textContent=st.builtin?'♫':String(rank+1);art.style.font='bold 20px monospace';
  const title=document.createElement('span');title.textContent=st.name;
  const detail=document.createElement('small');const country=/^[A-Z]{2}$/.test(st.countrycode||'')?countryNames.of(st.countrycode):st.country;detail.textContent=[country,st.language,st.codec==='UNKNOWN'?'':st.codec].filter(Boolean).join(' · ');
  const method=document.createElement('small');method.textContent=st.builtin?'已加入 · 站內直播':data.relay?'站內播放 · 音源轉接':data.inline?'站內播放':data.homepage?'官網收聽 · 外部音源':'外部收聽 · HTTP 音源';
  const status=document.createElement('small');status.textContent=st.builtin?'流行音樂・生活資訊':(st.lastcheckok===0?'目錄檢測未通過 · ':'')+'目錄點擊數 '+Number(st.clickcount||0).toLocaleString('zh-TW');
  title.append(method,detail,status);play.append(art,title);play.onclick=()=>playWorld(st);
  const fav=document.createElement('button'),saved=favorites.includes(data.key);fav.className='heart'+(saved?' liked':'');fav.innerHTML=icon(6);fav.setAttribute('aria-label','收藏 '+st.name);fav.setAttribute('aria-pressed',saved);fav.disabled=play.disabled;
  fav.onclick=()=>{if(st.builtin){toggle(base.find(s=>s[6]==='official'));drawWorld();return}let s=custom.find(s=>s[4]===data.key);if(!s){s=stationData(st);custom.push(s);set('channels',custom)}else if(data.relay&&s[6]?.mode!=='relay'){const replacement=stationData(st);custom[custom.indexOf(s)]=replacement;s=replacement;set('channels',custom)}toggle(s);drawWorld()};card.append(play,fav);list.append(card)
 }
 const more=id('world-more');more.hidden=!worldMore;more.disabled=worldLoading;more.textContent=worldLoading?'載入中…':'載入更多電台';id('world-refresh').disabled=worldLoading;
}
function worldSummary(){const stations=worldStations(),inline=stations.filter(st=>RadioDirectory.info(st).inline).length;const region=worldCriteria.country?countryNames.of(worldCriteria.country):'全世界';return region+' · 已顯示 '+stations.length+' 台（站內播放 '+inline+'／外部收聽 '+(stations.length-inline)+'）'+(worldMore?'，可繼續載入':'，已載入此搜尋的全部結果')+' · '+(worldCriteria.mode==='all'?'依名稱排序，包含目錄檢測未通過的電台':'依目錄點擊數排序，非官方收聽率')}
async function searchWorld(append=false){
 if(append&&(worldLoading||!worldMore))return;
 const ticket=++requestId;worldController?.abort();worldController=new AbortController();
 if(!append){worldCriteria={country:id('country').value,name:id('world-query').value.trim(),mode:id('world-mode').value};worldResults=[];worldOffset=0;worldMore=true}
 const region=worldCriteria.country?countryNames.of(worldCriteria.country):'全世界';id('world').querySelector('h2').textContent='🌍 '+region+(worldCriteria.mode==='all'?'全部電台':'熱門電台');worldLoading=true;drawWorld();id('world-message').textContent=append?'正在載入更多電台…':'正在更新'+region+'電台清單…';
 try{
  const raw=await directory('stations/search?'+RadioDirectory.query(worldCriteria,worldOffset),worldController.signal);if(ticket!==requestId)return;
  const page=RadioDirectory.mergePage(worldResults,raw,worldOffset);worldResults=page.stations;worldOffset=page.offset;worldMore=page.more;
  id('world-message').textContent=worldStations().length?worldSummary():'沒有符合的電台，請換個關鍵字。';id('world-updated').textContent='更新時間：'+new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})+'（台灣時間）';
 }catch(error){if(ticket!==requestId||error.name==='AbortError')return;id('world-message').textContent='目錄暫時無法連線，已顯示的電台與收藏仍可使用。請按更新清單或載入更多重試。'}
 finally{if(ticket===requestId){worldLoading=false;drawWorld()}}
}
id('world-search').onsubmit=event=>{event.preventDefault();searchWorld()};
id('country').onchange=()=>{id('world-query').value='';searchWorld()};id('world-mode').onchange=()=>searchWorld();id('world-more').onclick=()=>searchWorld(true);id('world-refresh').onclick=()=>searchWorld();
directory('countries').then(countries=>{const value=id('country').value,known=new Set([...id('country').options].map(o=>o.value));for(const country of countries){if(!/^[A-Z]{2}$/.test(country.iso_3166_1)||known.has(country.iso_3166_1))continue;const option=document.createElement('option');option.value=country.iso_3166_1;option.textContent=countryNames.of(country.iso_3166_1)||country.name;id('country').append(option)}id('country').value=value}).catch(()=>{});
searchWorld();

async function loadStreamRelays(){
 try{const proxy=window.RADIO_CONFIG?.alineProxyBase||location.origin,response=await fetch(new URL('/relay/catalog.json',proxy),{cache:'no-store'});if(!response.ok)return;RadioDirectory.setRelays(await response.json(),proxy);let changed=false;custom=custom.map(s=>{const data=RadioDirectory.info({url:s[4]});if(s[6]?.mode==='external'&&data.relay){changed=true;const updated=[...s];updated[6]={mode:'relay',url:data.relay.url,fallback:s[6].url};if(current===s)current=updated;return updated}return s});if(changed){set('channels',custom);render()}drawWorld();if(!worldLoading&&worldResults.length)id('world-message').textContent=worldSummary()}catch{}
}
loadStreamRelays();
