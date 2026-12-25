// Рисует все написания имени в один атлас (R: чёткий текст, G: мягкое свечение).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { NAMES } from '../src/names.js';
const font = f => fs.readFileSync(`node_modules/@fontsource/alegreya/files/${f}.woff2`).toString('base64');
const faces = [['latin','U+0000-00FF'],['latin-ext','U+0100-024F,U+1E00-1EFF'],['cyrillic','U+0400-045F'],['greek','U+0370-03FF']]
  .map(([s,r]) => `@font-face{font-family:A;src:url(data:font/woff2;base64,${font(`alegreya-${s}-500-normal`)});unicode-range:${r}}`).join('');
const html = `<meta charset=utf-8><style>${faces}</style><pre id=o></pre><script>
const N=${JSON.stringify(NAMES)};
(async()=>{await Promise.all(N.slice(0,7).map(n=>document.fonts.load('500 72px A',n[0])));
const W=2048,H=112,PAD=18,c=document.createElement('canvas'),m=c.getContext('2d');
const F='500 72px A,"Segoe UI","Nirmala UI","Leelawadee UI","Yu Mincho","Microsoft YaHei","Malgun Gothic","Ebrima","Gadugi","Segoe UI Historic","Myanmar Text","Microsoft Himalaya","MV Boli","Segoe UI Symbol",sans-serif';
m.font=F;let x=0,y=0;const R=N.map(n=>{const w=Math.ceil(m.measureText(n[0]).width)+PAD*2;if(x+w>W){x=0;y+=H}const r=[x,y,w,H];x+=w;return r});
const HH=y+H;c.width=W;c.height=HH;
const draw=(g,blur)=>{g.fillStyle='#000';g.fillRect(0,0,W,HH);g.fillStyle='#fff';g.textBaseline='alphabetic';N.forEach((n,i)=>{const[r,s,w]=R[i];g.save();g.beginPath();g.rect(r,s,w,H);g.clip();g.font=F;g.direction=n[2]?'rtl':'ltr';g.textAlign='center';if(blur)g.filter='blur(7px)';g.fillText(n[0],r+w/2,s+76);g.restore()})};
draw(m,0);const a=m.getImageData(0,0,W,HH);draw(m,1);const b=m.getImageData(0,0,W,HH);
for(let i=0;i<a.data.length;i+=4){a.data[i+1]=b.data[i];a.data[i+2]=0}m.putImageData(a,0,0);
document.getElementById('o').textContent='@@'+JSON.stringify({w:W,h:HH,pad:PAD,rects:R,png:c.toDataURL('image/png')})+'@@'})()</script>`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'bake-')); const f = path.join(dir,'b.html'); fs.writeFileSync(f,html);
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const out = execFileSync(exe,['--headless=new','--disable-gpu',`--user-data-dir=${dir}/p`,'--virtual-time-budget=8000','--dump-dom',pathToFileURL(f).href],{timeout:40000,maxBuffer:1e8,stdio:['ignore','pipe','ignore']}).toString();
const { png, ...meta } = JSON.parse(out.match(/<pre id="o">@@(.*?)@@<\/pre>/s)?.[1] ?? 'null');
await sharp(Buffer.from(png.split(',')[1],'base64')).png({compressionLevel:9}).toFile('assets/atlas.png');
fs.writeFileSync('assets/atlas.json',JSON.stringify(meta));
console.log(meta.w,meta.h,fs.statSync('assets/atlas.png').size);
