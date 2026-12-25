// Собирает сайт в один файл dist/index.html (шрифты, фото и код внутри).
import esbuild from 'esbuild'; import sharp from 'sharp'; import fs from 'node:fs'; import http from 'node:http';
const b64 = (f, type) => `data:${type};base64,${fs.readFileSync(f).toString('base64')}`;
const face = (fam, pkg, file, w, r) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(${b64(`node_modules/@fontsource/${pkg}/files/${file}.woff2`,'font/woff2')}) format("woff2");unicode-range:${r}}`;
const DIR = process.env.PHOTO_DIR || 'photo';
const LAT = 'U+0000-00FF,U+2000-206F', CYR = 'U+0400-045F,U+0490-0491,U+2116';
// Какая часть фото идёт в портрет (доли ширины и высоты). Для другого снимка поменяй или поставь null.
const CROP = { left:.136, top:.067, width:.736, height:.555 };
async function portrait(file) {
  const up = await sharp(file).rotate().toBuffer({ resolveWithObject:true }), { width:w, height:h } = up.info; let s = sharp(up.data);
  if (CROP) s = s.extract({ left:Math.round(CROP.left*w), top:Math.round(CROP.top*h), width:Math.round(CROP.width*w), height:Math.round(CROP.height*h) });
  s = sharp(await s.resize(1000, 1300, { fit:'inside', withoutEnlargement:true }).grayscale().toBuffer());
  return s.clahe({ width:260, height:260, maxSlope:2 }).sharpen({ sigma:1.6 }).jpeg({ quality:86 }).toBuffer();
}
async function build() {
  const pic = fs.readdirSync(DIR).find(f => /\.(jpe?g|png|webp|avif|tiff?)$/i.test(f));
  const photo = pic ? 'data:image/jpeg;base64,'+(await portrait(DIR+'/'+pic)).toString('base64') : '';
  const r = await esbuild.build({ entryPoints:['src/main.js'], bundle:true, minify:true, write:false, format:'iife', target:'es2020', loader:{ '.png':'dataurl' }, logLevel:'error',
    plugins:[{ name:'photo', setup(b) { b.onResolve({ filter:/^virtual:photo$/ }, () => ({ path:'photo', namespace:'v' })); b.onLoad({ filter:/.*/, namespace:'v' }, () => ({ contents:`export default ${JSON.stringify(photo)}` })); } }] });
  const css = face('Alegreya','alegreya','alegreya-latin-500-normal',500,LAT)+face('Alegreya','alegreya','alegreya-cyrillic-500-normal',500,CYR)
    +face('Marck Script','marck-script','marck-script-latin-400-normal',400,LAT)+face('Marck Script','marck-script','marck-script-cyrillic-400-normal',400,CYR)+fs.readFileSync('src/style.css','utf8');
  const html = fs.readFileSync('src/index.html','utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
  fs.mkdirSync('dist', { recursive:true }); fs.writeFileSync('dist/index.html', html);
  if (!process.argv.includes('--serve')) { fs.mkdirSync('docs', { recursive:true }); fs.writeFileSync('docs/index.html', html); } // docs/ публикует GitHub Pages
  console.log(`dist/index.html ${(html.length/1e6).toFixed(2)} MB, портрет: ${pic ?? 'фото пока нет, рисую имя'}`); return html;
}
if (!process.argv.includes('--serve')) await build();
else http.createServer(async (q, s) => { if (q.url.split('?')[0] !== '/') { s.writeHead(404); return s.end(); } try { s.writeHead(200, { 'content-type':'text/html; charset=utf-8', 'cache-control':'no-store' }); s.end(await build()); } catch (e) { s.end('<pre>'+e.message); } }).listen(5188, '127.0.0.1', () => console.log('http://localhost:5188'));
