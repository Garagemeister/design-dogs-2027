/* Перерисовать 80 карточек assets/dl/ из колоды. Сначала: python3 build.py http://localhost:8127. Нужен Python с Pillow. */
import {spawn,spawnSync} from 'node:child_process';import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'dd27r-')),HERE=import.meta.dirname,R=path.join(HERE,'site'),OUT=process.argv[2]||path.join(HERE,'assets/dl');
const CW=378,CH=528; /* ровно 63:88 в целых точках: при дробных размерах кадр сдвигается и рамка справа тоньше. Размер как в колоде: часть отступов задана в точках, при другом заголовок съедет */
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(R,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/x'});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1');
await new Promise(r=>srv.on('listening',r));
const PORT=20000+Math.floor(Math.random()*20000);
const c=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--disable-gpu','--hide-scrollbars','--disable-component-update','--disable-background-networking','--remote-debugging-port='+PORT,'--user-data-dir='+TMP+'/ch','about:blank'],{stdio:'ignore'});
process.on('exit',()=>c.kill());
const W=ms=>new Promise(r=>setTimeout(r,ms));
let t;for(let i=0;i<60&&!t;i++){await W(200);try{t=(await(await fetch('http://127.0.0.1:'+PORT+'/json')).json()).find(x=>x.type=='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const P={};
ws.onmessage=m=>{m=JSON.parse(m.data);if(m.id)P[m.id]?.(m)};
const s=(method,params={})=>new Promise((r,j)=>{P[++id]=m=>m.error?j(Error(method+' '+m.error.message)):r(m.result);ws.send(JSON.stringify({id,method,params}))});
const ev=async e=>{const r=await s('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
await s('Page.enable');await s('Emulation.setDeviceMetricsOverride',{width:CW,height:CH,deviceScaleFactor:3,mobile:false});
await s('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
let n=0;
for(const L of['ru','en']){
 await s('Page.navigate',{url:'about:blank'});await s('Page.navigate',{url:`http://127.0.0.1:${srv.address().port}/cards/#${L}`});
 for(let i=0;i<50;i++){await W(100);if(await ev('location.href!="about:blank"&&document.readyState=="complete"'))break}
 /* обводку рисуем тенью: border Хром округляет до целой точки, и линия выходит тоньше */
 await ev(`{const e=document.createElement('style');e.textContent='html,body{background:none!important;overflow:hidden!important}body::before{display:none!important}body>*{visibility:hidden}.card.shot,.card.shot *{visibility:visible}.card.shot{position:fixed!important;left:0;top:0;width:${CW}px!important;height:${CH}px!important;max-width:none!important;perspective:none!important;z-index:9}.card.shot .tilt{transform:none!important;box-shadow:none!important;transition:none!important}.card.shot .frame::after{border:0!important;box-shadow:inset 0 0 0 .5cqi var(--line)!important}.card.shot :is(.holo,.spark,.glare){display:none!important}';document.head.append(e)}`);
 for(const lay of['corner','stats'])for(const ny of['1','0']){
  await ev(`document.querySelector('#lay [data-v="${lay}"]').click();document.querySelector('#ny [data-v="${ny}"]').click()`);
  const ids=await ev(`[...document.querySelectorAll('.dl')].map(b=>b.dataset.id)`);
  for(let i=0;i<ids.length;i++){
   await ev(`(async()=>{document.querySelectorAll('.shot').forEach(e=>e.classList.remove('shot'));const k=document.querySelectorAll('.card')[${i}];k.classList.add('shot');await Promise.all([...k.querySelectorAll('img')].map(x=>x.decode()));await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
   fs.writeFileSync(`${TMP}/${ids[i]}_${lay}_${ny=='1'?'ny':'regular'}_${L}.png`,Buffer.from((await s('Page.captureScreenshot',{format:'png'})).data,'base64'));n++;
  }}}
c.kill();srv.close();
fs.mkdirSync(OUT,{recursive:true});
const py=spawnSync('python3',['-c',`
import sys,glob,os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
def one(f):
    i=Image.open(f);al=i.convert('RGBA').split()[3];w,h=i.size
    # край карточки должен доходить до края файла с четырёх сторон
    assert min(al.getpixel(p) for p in((0,h//2),(w-1,h//2),(w//2,0),(w//2,h-1)))>250,'пустой край: '+f
    i.save(os.path.join(sys.argv[2],os.path.basename(f)[:-4]+'.webp'),quality=90,method=4)
list(ThreadPoolExecutor(4).map(one,glob.glob(sys.argv[1]+'/*.png')))
`,TMP,OUT],{stdio:'inherit'});
console.log('Карточек:',n);process.exit(py.status||(n!=80?1:0));
