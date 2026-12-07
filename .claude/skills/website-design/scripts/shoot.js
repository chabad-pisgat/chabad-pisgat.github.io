#!/usr/bin/env node
// Screenshot review: node shoot.js <built-site-dir> <out-dir> [reference.png]
// Serves the site, captures desktop (1280) and mobile (390) full pages, reports console errors and
// horizontal overflow, slices long pages into strips, and (optionally) builds compare.png:
// reference on the right, ours on the left, both scaled to 640px wide.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [root, out, ref] = process.argv.slice(2);
if (!root || !out) { console.error('usage: shoot.js <site-dir> <out-dir> [reference.png]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.xml': 'application/xml', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
}).listen(0, async () => {
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  for (const [n, w, h] of [['desktop', 1280, 800], ['mobile', 390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
    const file = path.join(out, `${n}.png`); await p.screenshot({ path: file, fullPage: true });
    const info = await p.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, menorah3d: !!document.querySelector('.scene3d') }));
    console.log(n, JSON.stringify(info), errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no console errors', info.scrollWidth > innerWidthOf(n) ? 'HORIZONTAL OVERFLOW' : '');
    await p.close();
  }
  await b.close(); srv.close();
  // slicing + compare via python/PIL (available in this environment)
  const py = `
from PIL import Image
import sys,os
out=sys.argv[1]; ref=sys.argv[2] if len(sys.argv)>2 else ''
for n,step in [('desktop',2000),('mobile',1700)]:
  im=Image.open(os.path.join(out,n+'.png')); w,h=im.size
  for i in range((h+step-1)//step):
    c=im.crop((0,i*step,w,min(h,(i+1)*step)))
    if w>800: c=c.resize((w*3//5,c.size[1]*3//5))
    c.save(os.path.join(out,f'{n}-{i}.png'))
if ref:
  a=Image.open(os.path.join(out,'desktop.png')); r=Image.open(ref)
  def fit(x): return x.resize((640,int(x.size[1]*640/x.size[0])))
  a,r=fit(a),fit(r); H=min(max(a.size[1],r.size[1]),2400)
  c=Image.new('RGB',(1290,H),'white'); c.paste(a.crop((0,0,640,min(H,a.size[1]))),(0,0)); c.paste(r.crop((0,0,640,min(H,r.size[1]))),(650,0))
  c.save(os.path.join(out,'compare.png')); print('compare.png: ours (left) | reference (right)')
`;
  require('child_process').execFileSync('python3', ['-c', py, out, ...(ref ? [ref] : [])], { stdio: 'inherit' });
});
function innerWidthOf(n) { return n === 'desktop' ? 1280 : 390; }
