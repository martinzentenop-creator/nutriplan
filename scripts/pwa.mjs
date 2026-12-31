// Convierte la exportación web (dist/) en una app instalable (PWA): ícono, pantalla completa y uso sin conexión.
// Uso: npm run build:pwa   (con WEB_BASE_URL=/subcarpeta si no se publica en la raíz del dominio)
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const base = (process.env.WEB_BASE_URL ?? '').replace(/\/+$/, '');
const dist = 'dist';
const img = 'assets/images';
copyFileSync(`${img}/icon.png`, `${dist}/icon-1024.png`);
copyFileSync(`${img}/pwa-512.png`, `${dist}/icon-512.png`);
copyFileSync(`${img}/pwa-192.png`, `${dist}/icon-192.png`);
copyFileSync(`${img}/pwa-180.png`, `${dist}/apple-touch-icon.png`);
// Lector de códigos de barras: se sirve desde la propia app para no depender de otro sitio.
copyFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', `${dist}/zxing_reader.wasm`);

writeFileSync(`${dist}/manifest.webmanifest`, JSON.stringify({
  name: 'NutriPlan', short_name: 'NutriPlan', description: 'Come bien, según tu objetivo', lang: 'es',
  start_url: `${base}/`, scope: `${base}/`, display: 'standalone', orientation: 'portrait',
  background_color: '#0a0a0a', theme_color: '#0a0a0a',
  icons: [192, 512, 1024].map((s) => ({ src: `${base}/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })),
}));

let html = readFileSync(`${dist}/index.html`, 'utf8');
if (!html.includes('</head>') || !/<html lang="[^"]*"/.test(html)) throw new Error('index.html inesperado');
if (!html.includes('manifest.webmanifest')) {
  html = html
    .replace(/<html lang="[^"]*"/, '<html lang="es"')
    .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />')
    .replace('</head>', `<link rel="manifest" href="${base}/manifest.webmanifest" />
<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png" />
<meta name="theme-color" content="#0a0a0a" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black" />
<meta name="apple-mobile-web-app-title" content="NutriPlan" />
<style>html,body{background:#0a0a0a;overscroll-behavior:none}</style>
<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('${base}/sw.js').catch(()=>{}))</script>
</head>`);
}
writeFileSync(`${dist}/index.html`, html);
writeFileSync(`${dist}/404.html`, html); // GitHub Pages: las rutas internas (/profile, /strava…) cargan la app

const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
writeFileSync(`${dist}/sw.js`, `const C='nutriplan-${version}',B='${base}/';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll([B,...${JSON.stringify([...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]))}])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('nutriplan-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(B))return;
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(x=>{if(x.ok&&u.pathname===B){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(B,y)))}return x}).catch(()=>caches.match(B)));return}
 e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>{if(x.ok){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(r,y)))}return x})))});
self.addEventListener('push',e=>{let n={};try{n=e.data.json().notification||{}}catch{}
 e.waitUntil(self.registration.showNotification(n.title||'NutriPlan',{body:n.body,tag:n.tag,lang:'es',icon:B+'icon-192.png',data:n.navigate||B}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL(e.notification.data||B,location.origin).href;
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async w=>{const c=w.find(x=>new URL(x.url).pathname.startsWith(B));
  if(c)try{await c.focus();if(await c.navigate(u))return}catch{}
  return clients.openWindow(u)}))});
`);
writeFileSync(`${dist}/.nojekyll`, ''); // para que GitHub Pages publique la carpeta _expo
if (!existsSync(`${dist}/_expo`)) throw new Error('Falta dist/_expo: ejecuta antes "expo export -p web"');
console.log(`PWA lista en ${dist}/ (base "${base || '/'}")`);
