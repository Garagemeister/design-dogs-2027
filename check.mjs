import {spawn} from 'node:child_process';import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const S=fs.mkdtempSync(path.join(os.tmpdir(),'dd27-')),R=path.join(import.meta.dirname,'site'),LIVE=/^https?:/.test(process.argv[2]||''),B=LIVE?process.argv[2].replace(/\/$/,''):'http://localhost:8127',BREAK=process.argv[2]=='break';
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const bad=[];const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(!p.endsWith('/')&&fs.existsSync(path.join(R,p,'index.html'))){r.writeHead(301,{location:p+'/'});return r.end()}if(p.endsWith('/'))p+='index.html';const f=path.join(R,p);if(!fs.existsSync(f)||(BREAK&&p.includes('img/pug'))){bad.push(p);r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/x'});fs.createReadStream(f).pipe(r)}).listen(8127,'127.0.0.1');
const D=S+'/dls'+Date.now();fs.mkdirSync(D);
const PORT=20000+Math.floor(Math.random()*20000); /* свой порт на каждый прогон: иначе можно подключиться к забытому Хрому */
const c=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--disable-gpu','--disable-component-update','--disable-features=OptimizationHints,OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction','--disable-background-networking','--remote-debugging-port='+PORT,'--user-data-dir='+S+'/cht'+Date.now(),'about:blank'],{stdio:'ignore'});
process.on('exit',()=>c.kill());for(const e of['uncaughtException','unhandledRejection'])process.on(e,x=>{console.log('✗ ПРОГОН ОБОРВАЛСЯ',x?.cause?.code||x);process.exit(1)});
const W=ms=>new Promise(r=>setTimeout(r,ms));setTimeout(()=>{console.log('ТАЙМАУТ');c.kill();process.exit(1)},LIVE?110000:55000);
let t;for(let i=0;i<60&&!t;i++){await W(200);try{t=(await(await fetch('http://127.0.0.1:'+PORT+'/json')).json()).find(x=>x.type=='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const P={},err=[],ext=new Set;
ws.onmessage=m=>{m=JSON.parse(m.data);if(m.id)P[m.id]?.(m);if(m.method=='Runtime.exceptionThrown')err.push(m.params.exceptionDetails.exception?.description);if(m.method=='Network.responseReceived'&&m.params.response.status>=400)bad.push(new URL(m.params.response.url).pathname);if(m.method=='Network.requestWillBeSent'&&!/^(blob:|data:)/.test(m.params.request.url)&&!m.params.request.url.startsWith(B))ext.add(m.params.request.url)};
const s=(method,params={})=>new Promise(r=>{P[++id]=r;ws.send(JSON.stringify({id,method,params}))});
const ev=async e=>{const r=await s('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw Error(e+' '+JSON.stringify(r.result.exceptionDetails));return r.result.result.value};
const go=async u=>{await s('Page.navigate',{url:'about:blank'});await s('Page.navigate',{url:B+u});for(let i=0;i<50;i++){await W(80);if(await ev('location.href!="about:blank"&&document.readyState=="complete"'))break}await ev('document.fonts.ready.then(()=>1)')};
const shot=async(n,w,h)=>{await s('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<600});await W(350);fs.writeFileSync(`${S}/shot-${n}.png`,Buffer.from((await s('Page.captureScreenshot')).result.data,'base64'))};
let fail=0;const ok=(n,v,x='')=>{if(!v)fail++;console.log(v?'✓':'✗',n,x)};
for(const d of['Page','Runtime','Network'])await s(d+'.enable');await s('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:D});
const broken=()=>ev(`(async()=>{await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode().catch(()=>{})));return [...document.images].filter(i=>i.getAttribute('src')&&!i.naturalWidth).length})()`);
await go('/');ok('новый посетитель видит русскую версию',await ev('document.documentElement.lang')=='ru');await shot('quiz-desktop',1280,800);ok('викторина: картинки',await broken()==0);
await shot('quiz-mobile',390,844);
await ev(`document.getElementById('start').click()`);for(let i=0;i<8;i++){await ev(`document.querySelectorAll('.opt')[${i%2}].click()`);await W(330)}
const r=await ev(`({v:!document.getElementById('vRes').hidden,n:document.getElementById('rName').textContent,img:document.getElementById('rImg').src,dl:!document.getElementById('dl').hidden,sh:[...document.querySelectorAll('#share a')].map(a=>decodeURIComponent(a.href)),over:document.documentElement.scrollWidth-innerWidth})`);
ok('результат показан',r.v&&r.n,r.n);ok('кнопка скачивания видна',r.dl);ok('ссылки «Поделиться»',r.sh.length==3&&r.sh.every(x=>/\/(\w+)(#en)?([&\n]|$)/.test(x)&&x.includes(B+'/')&&!x.includes('/t/')),r.sh[0]);ok('нет прокрутки вбок на телефоне',r.over<=0,r.over);ok('результат: картинки',await broken()==0);
await shot('result-mobile',390,844);await shot('result-desktop',1280,800);
await ev(`document.getElementById('dl').click()`);await W(1500);
ok('на компьютере кнопки «Поделиться карточкой» нет',await ev(`document.getElementById('shc').hidden`));
await s('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
const mock=await s('Page.addScriptToEvaluateOnNewDocument',{source:`navigator.canShare=d=>!!d.files;navigator.share=d=>{window.__s={text:d.text,name:d.files[0].name,type:d.files[0].type,size:d.files[0].size,file:d.files[0],act:navigator.userActivation.isActive};return window.__fail?Promise.reject(new DOMException('x',window.__fail)):Promise.resolve()}`});
await s('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
for(const l of['ru','en']){await go('/#'+l);for(let i=0;i<60&&await ev(`document.getElementById('shc').disabled||document.getElementById('shc').hidden`);i++)await W(100);
 const tap=()=>s('Runtime.evaluate',{expression:`document.getElementById('shc').click()`,userGesture:true});await tap();await W(200);
 const d=await ev(`(async()=>{const s=window.__s;if(!s)return null;const b=await createImageBitmap(s.file);return {text:s.text,name:s.name,type:s.type,size:s.size,act:s.act,w:b.width,h:b.height}})()`);
 ok('карточка файлом '+l,d&&d.type=='image/jpeg'&&d.w>600&&d.size<2e6&&d.act&&d.text.endsWith('\n'+B+'/'+d.name.match(/_(\w+)\.jpg/)[1]+(l=='en'?'#en':'')),JSON.stringify(d));
 await ev(`window.__fail='AbortError'`);await tap();await W(150);const q1=await ev(`document.getElementById('toast').textContent`);await ev(`window.__fail='NotAllowedError'`);await tap();await W(150);const q2=await ev(`document.getElementById('toast').textContent`);
 ok('отмена молчит, сбой объясняется '+l,!q1&&!!q2,q2);if(l=='ru')await shot('share-mobile',390,844)}
await s('Page.removeScriptToEvaluateOnNewDocument',{identifier:mock.result.identifier});await s('Emulation.setTouchEmulationEnabled',{enabled:false});
await go('/#en');ok('викторина по #en на английском',await ev('document.documentElement.lang')=='en');
await go('/cards/#ru');ok('колода: 10 карточек, картинки',await ev(`document.querySelectorAll('.card').length`)==10&&await broken()==0);await shot('cards-desktop',1280,800);await shot('cards-mobile',390,844);
ok('колода → викторина',await ev(`document.getElementById('quiz').href`)==B+'/#ru');
for(const [ny,lay] of [['0','stats'],['1','corner']]){await ev(`document.querySelector('#ny [data-v="${ny}"]').click();document.querySelector('#lay [data-v="${lay}"]').click();document.querySelectorAll('.dl')[8].click()`);await W(1200)}
const f=fs.readdirSync(D);const pn=f.filter(x=>fs.readFileSync(D+'/'+x).subarray(1,4)=='PNG'),jp=f.filter(x=>fs.readFileSync(D+'/'+x).readUInt16BE(0)==0xffd8);ok('скачано: из викторины JPEG, из колоды 2 PNG',f.length==3&&pn.length==2&&jp.length==1,f.join(', '));console.log('  файлы:',D);
for(const k of fs.readdirSync(R+'/t'))for(const [a,l] of[[`/${k}`,'ru'],[`/${k}`,'en'],[`/t/${k}/`,'ru']]){await go(`${a}#${l}`);const h=await ev(`document.getElementById('go').href`),o=await ev(`document.querySelector('[property="og:image"]').content`);const st=(await fetch(o)).status;ok(`открытка ${a} ${l}`,await ev('document.documentElement.lang')==l&&await broken()==0&&h==B+'/#'+l&&st==200)}
await shot('totem',1280,800);
for(const o of['quiz','cards'])ok('обложка '+o,await (async()=>{const r=await fetch(B+'/og/'+o+'.jpg'),n=(await r.arrayBuffer()).byteLength;return r.status==200&&n<300000})());
let miss=0;for(const k of fs.readdirSync(R+'/t'))for(const y of['corner','stats'])for(const n of['ny','regular'])for(const l of['ru','en'])if(!fs.existsSync(`${R}/dl/${k}_${y}_${n}_${l}.webp`))miss++;ok('все 80 карточек для скачивания',!miss);
ok('нет ошибок в скриптах',!err.length,err.join());ok('нет чужих адресов',!ext.size,[...ext].join());ok('нет ненайденных файлов',!bad.filter(x=>x!='/favicon.ico').length,[...new Set(bad)].join());
console.log('ошибок:',fail);c.kill();srv.close();process.exit(fail?1:0);
