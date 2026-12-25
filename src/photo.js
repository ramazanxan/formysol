import * as THREE from 'three';
export const PORTRAIT_ASPECT = 0.76;
// Готовит карту яркости для портрета: фото из photo/, а пока его нет, имя от руки.
export async function portraitTexture(url, name) {
  const W = 760, H = 1000, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (url) {
    const im = new Image(); im.src = url; await im.decode();
    const s = Math.max(W/im.width, H/im.height), w = im.width*s, h = im.height*s;
    g.drawImage(im, (W-w)/2, (H-h)*.3, w, h);
    const d = g.getImageData(0, 0, W, H), a = d.data, hist = new Uint32Array(256);
    for (let i = 0; i < a.length; i += 4) { const l = (a[i]*.3 + a[i+1]*.59 + a[i+2]*.11)|0; a[i] = l; hist[l]++; }
    let lo = 0, hi = 255, acc = 0; const N = W*H; while ((acc += hist[lo]) < N*.02 && lo < 254) lo++; acc = 0; while ((acc += hist[hi]) < N*.02 && hi > lo+1) hi--;
    for (let i = 0; i < a.length; i += 4) {
      const p = i/4, x = (p%W)/W*2-1, y = ((p/W)|0)/H*2-1;
      let l = Math.min(1, Math.max(0, (a[i]-lo)/(hi-lo))); l = Math.pow(l, 1.32);
      const e = Math.min(1, (1-Math.abs(x))*7) * Math.min(1, (1-Math.abs(y))*7); l *= e*e*(3-2*e);
      const q = Math.min(1, Math.max(0, (Math.hypot(x*1.02, y*.92+.06)-.5)/.5)); l *= 1-.88*q*q*(3-2*q);
      a[i] = a[i+1] = a[i+2] = l*255;
    }
    g.putImageData(d, 0, 0);
  } else {
    await document.fonts.load('200px "Marck Script"', name);
    g.fillStyle = '#fff'; g.textAlign = 'center';
    // сердце-контур и имя внутри
    g.lineWidth = 20; g.strokeStyle = '#777'; g.beginPath();
    for (let i = 0; i <= 120; i++) { const t = i/120*Math.PI*2, x = 16*Math.sin(t)**3, y = 13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t); g.lineTo(W/2+x*21, H/2-20-y*21); }
    g.stroke(); let fs = 230; do { fs -= 4; g.font = `${fs}px "Marck Script"`; } while (g.measureText(name).width > 520);
    g.lineWidth = 6; g.strokeStyle = '#fff'; g.fillText(name, W/2, H/2+20); g.strokeText(name, W/2, H/2+20);
  }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
