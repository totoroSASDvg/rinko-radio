import fs from 'node:fs';
const assets={};for(const file of fs.readdirSync('public')){const type=file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8';assets['/'+file]={type,body:fs.readFileSync('public/'+file,'utf8')}}
fs.mkdirSync('dist/server',{recursive:true});fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\nconst relayRegistry='+fs.readFileSync('worker/relay-registry.json','utf8')+';\n'+fs.readFileSync('worker/index.js','utf8'));
