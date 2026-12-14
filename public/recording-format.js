// Extract AAC frames from the station's MPEG-TS stream. No microphone input.
(function(root){
 function join(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let offset=0;for(const p of parts){out.set(p,offset);offset+=p.length}return out}
 function extractAudio(input){
  const bytes=new Uint8Array(input),packets=[];let pmt=-1,aac=-1,kind='aac';
  for(let pos=0;pos+188<=bytes.length;pos+=188){
   if(bytes[pos]!==0x47)throw Error('直播音訊分段格式不支援');
   const pid=((bytes[pos+1]&31)<<8)|bytes[pos+2],start=!!(bytes[pos+1]&64),mode=(bytes[pos+3]>>4)&3;
   if(mode===0||mode===2)continue;let offset=pos+4;if(mode===3)offset+=1+bytes[offset];if(offset>=pos+188)continue;
   const data=bytes.subarray(offset,pos+188);packets.push({pid,start,data});
   if(!start)continue;const section=data.subarray(1+data[0]);
   if(pid===0&&section[0]===0){const end=3+(((section[1]&15)<<8)|section[2])-4;for(let i=8;i+4<=end;i+=4)if(section[i]||section[i+1]){pmt=((section[i+2]&31)<<8)|section[i+3];break}}
   if(pid===pmt&&section[0]===2){const end=3+(((section[1]&15)<<8)|section[2])-4;let i=12+(((section[10]&15)<<8)|section[11]);while(i+5<=end){if([15,3,4].includes(section[i])){kind=section[i]===15?'aac':'mp3';aac=((section[i+1]&31)<<8)|section[i+2];break}i+=5+(((section[i+3]&15)<<8)|section[i+4])}}
  }
  if(aac<0)throw Error('此直播目前不支援錄音，請改選 A-Line 或 MP3／AAC 電台');
  const payloads=[];let pes=[];
  function flush(){if(!pes.length)return;const packet=join(pes);pes=[];if(packet.length<9||packet[0]!==0||packet[1]!==0||packet[2]!==1)return;const declared=(packet[4]<<8)|packet[5],end=declared?Math.min(6+declared,packet.length):packet.length;payloads.push(packet.subarray(9+packet[8],end))}
  for(const packet of packets)if(packet.pid===aac){if(packet.start)flush();pes.push(packet.data)}flush();
  const raw=join(payloads),frames=[];if(kind==='mp3'){if(!raw.length)throw Error('這個直播分段沒有可儲存的音訊');return {data:raw,kind}}
  for(let i=0;i+7<=raw.length;){if(raw[i]!==255||(raw[i+1]&246)!==240){i++;continue}const size=((raw[i+3]&3)<<11)|(raw[i+4]<<3)|(raw[i+5]>>5);if(size<7||i+size>raw.length){i++;continue}frames.push(raw.subarray(i,i+size));i+=size}
  if(!frames.length)throw Error('這個直播分段沒有可儲存的 AAC 音訊');return {data:join(frames),kind}
 }
 function extractAAC(input){const decoded=extractAudio(input);if(decoded.kind!=='aac')throw Error('此直播分段為 MP3 音訊');return decoded.data}
 root.RadioRecordingFormat={extractAudio,extractAAC,join};
})(globalThis);
