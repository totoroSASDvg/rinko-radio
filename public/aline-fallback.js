(()=>{
 const panel=document.getElementById('aline-backup'),frame=panel.querySelector('iframe'),originalStream=stream,originalClose=closeAudio;
 let ticket=0,timer,retries=0,warm=null,pending=null,wanted=false;
 function resetTimer(){clearTimeout(timer)}
 function hideBackup(){panel.hidden=true;frame.removeAttribute('src')}
 function show(){resetTimer();if(!wanted||current[6]!=='official')return;panel.hidden=false;if(!frame.getAttribute('src'))frame.src='https://ipget2.apple-line.com/radio_alineweb.php';id('status').textContent='A-Line 連線未成功，可重試或使用下方官網播放器'}
 async function prepare(force=false){
  if(!force&&warm&&Date.now()-warm.at<120000)return warm;
  if(pending)return pending;
  pending=(async()=>{const r=await fetch('https://api.ipify.org',{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const ip=(await r.text()).trim();if(!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip))throw Error();const proxy=window.RADIO_CONFIG?.alineProxyBase||location.origin;const source=await fetch(new URL('/aline/app-source?ip='+encodeURIComponent(ip),proxy),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!source.ok)throw Error();const data=await source.json();if(!/^https:\/\/applelineradiow-hichannel\.cdn\.hinet\.net\/live\/RA000001\/chunklist\.m3u8\?/.test(data.url))throw Error();warm={url:data.url,at:Date.now()};return warm})();
  try{return await pending}finally{pending=null}
 }
 function attach(url,attempt){
  if(attempt!==ticket||!wanted)return;
  if(hlsPlayer){hlsPlayer.destroy();hlsPlayer=null}audio.pause();audio.removeAttribute('src');audio.load();window.radioRecorder?.setSource(url,'A-Line Radio');
  timer=setTimeout(()=>{if(attempt===ticket&&(audio.paused||audio.readyState<2))recover()},20000);
  if(!audio.canPlayType('application/vnd.apple.mpegurl')&&window.Hls?.isSupported()){
   hlsPlayer=new Hls();hlsPlayer.loadSource(url);hlsPlayer.attachMedia(audio);hlsPlayer.on(Hls.Events.MANIFEST_PARSED,()=>{if(attempt===ticket)resumeRadio()});hlsPlayer.on(Hls.Events.ERROR,(_,data)=>{if(attempt===ticket&&data.fatal)recover()});
  }else{audio.src=url;resumeRadio()}
 }
 async function recover(){if(!wanted||current[6]!=='official')return;resetTimer();if(retries>=1){show();return}retries++;const attempt=++ticket;id('status').textContent='正在更新 A-Line 音源並重新連線…';try{const source=await prepare(true);attach(source.url,attempt)}catch{if(attempt===ticket)show()}}
 closeAudio=function(){wanted=false;ticket++;resetTimer();hideBackup();originalClose()};
 stream=async function(s,station=null){if(s[6]!=='official')return originalStream(s,station);closeAudio();select(s);worldActive=station;wanted=true;retries=0;const attempt=++ticket;$('aside').hidden=false;id('status').textContent='正在連線 A-Line…';metadata(s[0]);try{if(warm&&Date.now()-warm.at<120000){attach(warm.url,attempt)}else{const source=await prepare();attach(source.url,attempt)}}catch{if(attempt===ticket)show()}};
 audio.addEventListener('error',()=>{if(wanted)recover()});audio.addEventListener('playing',()=>{resetTimer();hideBackup()});audio.addEventListener('waiting',()=>{if(wanted){resetTimer();const attempt=ticket;timer=setTimeout(()=>{if(attempt===ticket)recover()},20000)}});
 id('stop').onclick=()=>closeAudio();
 document.getElementById('aline-retry').onclick=()=>{warm=null;stream(base.find(s=>s[6]==='official'))};
 window.addEventListener('online',()=>{warm=null;if(wanted)recover()});
 prepare().catch(()=>{});
})();
