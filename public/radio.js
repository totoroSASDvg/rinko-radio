const $=s=>document.querySelector(s),id=s=>$('#'+s),get=(k,d)=>JSON.parse(localStorage.getItem(k)||'null')??d,set=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
const icons=['M3 10v4m4-9v14m5-17v20m5-16v12m4-9v6','M3 20l6-16h6l6 16M12 6v3m0 5v4','M9 18V6l11-3v12M9 18a3 3 0 1 1-3-3h3m11 0a3 3 0 1 1-3-3h3','M4 14v-3a8 8 0 0 1 16 0v3M4 13h4v7H5l-1-1zM20 13h-4v7h3l1-1z','M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14','M3 17h18M4 21h16M6 13a6 6 0 1 1 12 0zM12 2v1M3 5l1 1m17-1-1 1','M12 21S2 15 2 8a5.4 5.4 0 0 1 10-2 5.4 5.4 0 0 1 10 2c0 7-10 13-10 13Z','M14 6l-6 6 6 6M4 5v14','M10 6l6 6-6 6M20 5v14','M6 4l13 8-13 8Z']
const icon=n=>'<svg viewBox="0 0 24 24" fill="'+(n===9?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n]+'"/></svg>'
const base=[
['警廣全國網','104.9','交通','路況快報・全國交通網','www.pbs.npa.gov.tw/ch/index',1],
['Hit FM 聯播網','91.5','音樂','華語流行・熱門新歌','www.hitoradio.com/mobile/onair.php',2],
['ICRT','100.7','英語','英語廣播・西洋音樂','www.icrt.com.tw/',3],
['教育廣播電臺','101.7','知識','語言學習・教育專題','www.ner.gov.tw/',4],
['漢聲廣播電臺','106.5','綜合','新聞時事・生活資訊','audio.voh.com.tw/TW/Program/ugC_AMFM.aspx',0],
['臺北廣播電臺','93.1','綜合','城市生活・在地文化','tradio.gov.taipei/',5],
['A-Line Radio','','音樂','流行音樂・生活資訊','www.apple-line.com/',2,'official']]
let custom=get('channels',[]),favorites=get('likes',[]),stations=()=>base.concat(custom),current=stations().find(s=>s[4]===get('last',''))||base[0],category='全部',audio=$('audio'),query=$('input[type=search]')
id('logo').innerHTML=icon(0);id('prev').innerHTML=icon(7);id('next').innerHTML=icon(8)
function clock(){$('time').textContent='TW '+new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit'})}clock();setInterval(clock,1000)
const liked=s=>favorites.includes(s[4])
function toggle(s){favorites=liked(s)?favorites.filter(x=>x!==s[4]):[...favorites,s[4]];set('likes',favorites);render()}
let hlsPlayer=null;
function closeOfficial(){}
function openOfficial(){worldActive=null;stream(current)}
function closeAudio(){window.radioRecorder?.stop('播放已關閉或換台，錄音已儲存');if(hlsPlayer){hlsPlayer.destroy();hlsPlayer=null}audio.pause();audio.removeAttribute('src');audio.load();$('aside').hidden=true}
function select(s){if(!s)return;if(current!==s)closeAudio();current=s;set('last',s[4]);render()}
function filtered(){return stations().filter(s=>(category==='全部'||category===s[2]||category==='收藏'&&liked(s))&&s.slice(0,4).join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))}
function move(n){const a=filtered(),i=a.indexOf(current);select(a[i<0?n>0?0:a.length-1:(i+n+a.length)%a.length])}
id('next').onclick=()=>move(1);id('prev').onclick=()=>move(-1);id('fav').onclick=()=>toggle(current);query.oninput=render
function render(){
const [name,f,c,d,u]=current
id('freq').textContent=current[6]?.mode==='external'?'WEB  /  官網收聽':current[6]?.mode==='relay'?'WEB  /  站內音源轉接':current[6]==='official'?'WEB  /  A-Line 直播':f?'FM  '+f+'  MHz  /  北部':'WEB  /  自訂串流'
$('h1').textContent=name;id('desc').textContent=d
id('play').innerHTML=icon(9)+(current[6]?.mode==='external'?'外部收聽':current[6]==='official'?'播放 A-Line':f?'官網收聽':'播放串流')
id('fav').innerHTML=icon(6);id('fav').style.color=liked(current)?'#b22d18':'';id('fav').className=liked(current)?'liked':''
id('fav').setAttribute('aria-pressed',liked(current))
id('dial').innerHTML=Array.from({length:101},(_,i)=>'<span class="'+(i===Math.round((+f-88)*5)?'active':i%10?'':'major')+'">'+(i%10?'':88+i/5)+'</span>').join('')
const a=filtered();id('prev').disabled=id('next').disabled=!a.length
const nav=$('nav'),offset=nav.scrollLeft;nav.replaceChildren()
for(const k of ['全部','收藏','音樂','交通','英語','知識','綜合','自訂']){let b=document.createElement('button');b.textContent=k;b.className=category===k?'on':'';b.onclick=()=>{category=k;render()};nav.append(b)}nav.scrollLeft=offset
const list=id('list');list.replaceChildren()
if(!a.length)list.innerHTML='<div id="empty">'+(query.value?'找不到符合的電台，請換個關鍵字。':category==='收藏'?'點電台旁的愛心，就能在這裡找到它。':'按右上角「新增電台」加入串流。')+'</div>'
for(let s of a){
let card=document.createElement('div');card.className='card'+(s===current?' selected':'')
card.innerHTML='<button class="station"><i class="art" style="background:'+['#b8afe8','#ffa071','#ed9eae','#98cdd8','#b7d5a1','#f1cd82'][s[5]]+'">'+icon(s[5])+'</i><span></span></button><button class="heart '+(liked(s)?'liked':'')+'">'+icon(6)+'</button>'
let label=card.querySelector('span');label.textContent=s[0];let sub=document.createElement('small');sub.textContent=(s[1]?'FM '+s[1]:'WEB')+' · '+s[2];label.append(sub);if(s[6]==='official'){let detail=document.createElement('small');detail.textContent='流行音樂・生活資訊';label.append(detail)}
card.firstChild.onclick=()=>{select(s);window.scrollTo({top:0,behavior:'smooth'})}
let heart=card.lastChild;heart.setAttribute('aria-label','收藏 '+s[0]);heart.setAttribute('aria-pressed',liked(s));heart.onclick=()=>toggle(s)
if(custom.includes(s)){let del=document.createElement('button');del.textContent='×';del.className='delete';del.title='刪除電台';del.onclick=()=>{if(confirm('刪除 '+s[0]+'？')){custom=custom.filter(x=>x!==s);set('channels',custom);if(liked(s))toggle(s);select(s===current?base[0]:current)}};card.append(del)}
list.append(card)}
}
id('play').onclick=()=>{if(current[6]==='official'){openOfficial();return}if(current[1]){window.open('https://'+current[4],'_blank','noopener,noreferrer');return}
$('aside').hidden=false;id('status').textContent='連線中…';audio.src=current[4];audio.play().catch(e=>{if(e.name!=='AbortError')id('status').textContent='無法播放，請確認網址與格式'})}
audio.onplaying=()=>id('status').textContent='播放中';audio.onpause=()=>id('status').textContent='已暫停';audio.onerror=()=>id('status').textContent='串流無法連線';id('stop').onclick=closeAudio
const modal=$('dialog');id('add').onclick=()=>modal.showModal();id('cancel').onclick=()=>modal.close()
$('dialog form').onsubmit=e=>{e.preventDefault();let form=e.target,url;try{url=new URL(form.stream.value);if(url.protocol!=='https:'||url.username||url.password)throw Error()}catch{return alert('請輸入正確的 HTTPS 網址')}
let s=custom.find(x=>x[4]===url.href);if(!s){s=[form.station.value.trim(),'','自訂','個人網路電台',url.href,0];custom.push(s);set('channels',custom)}
category='全部';query.value='';select(s);form.reset();modal.close()}
render()
