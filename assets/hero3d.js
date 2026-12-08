/* חנוכייה בתלת־ממד (בסגנון חב"ד – קנים אלכסוניים ישרים).
   נטען רק כשבחרו "menorah3d", או ב"auto" בימי חנוכה. אם אין תמיכה – נשאר האיור הרגיל. */
const box = document.querySelector('.hero-art');
const mode = box && box.dataset.hero;

function chanukahTonight() {
  // כמה נרות מדליקים הערב: כ"ד בכסלו בערב = נר 1 ... ב' בטבת/א' בטבת = נר 8
  const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { month: 'long', day: 'numeric', timeZone: 'Asia/Jerusalem' });
  const now = Date.now();
  for (let k = 0; k < 8; k++) {
    const p = fmt.formatToParts(new Date(now - k * 864e5));
    const m = p.find(x => x.type === 'month').value, d = +p.find(x => x.type === 'day').value;
    if (m === 'Kislev' && d === 24) return k + 1;
  }
  return 0;
}

async function start() {
  if (!box) return;
  const tonight = chanukahTonight();
  if (mode === 'illustration' || (mode === 'auto' && !tonight)) {
    if (box.classList.contains('hero-map')) return startPin();
    return;
  }
  const c = document.createElement('canvas');
  if (!c.getContext('webgl2') && !c.getContext('webgl')) return;
  const THREE = await import(new URL(box.dataset.three, document.baseURI).href);
  const lit = tonight || 8;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  cam.position.set(0, 1.9, 10.5); cam.lookAt(0, 1.25, 0);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1d2754, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 6); scene.add(key);

  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a63c, metalness: 0.85, roughness: 0.28 });
  const wax = new THREE.MeshStandardMaterial({ color: 0xfaf6ea, roughness: 0.6 });
  const flameM = new THREE.MeshBasicMaterial({ color: 0xffc23d });
  const coreM = new THREE.MeshBasicMaterial({ color: 0xfff4c8 });
  const g = new THREE.Group(); scene.add(g);

  const rod = (a, b, r) => {
    const v = new THREE.Vector3().subVectors(b, a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 20), gold);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    g.add(m);
  };
  const TOP = 2.3, STEP = 0.5;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.18, 40), gold); base.position.y = 0.09; g.add(base);
  rod(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, TOP + 0.35, 0), 0.07);
  const tips = [];
  for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) {
    const x = s * i * STEP;
    rod(new THREE.Vector3(0, TOP - i * STEP * 1.25, 0), new THREE.Vector3(x, TOP, 0), 0.045);
    tips.push(new THREE.Vector3(x, TOP, 0));
  }
  rod(new THREE.Vector3(-4 * STEP, TOP, 0), new THREE.Vector3(4 * STEP, TOP, 0), 0.03);
  tips.sort((a, b) => b.x - a.x); // מימין לשמאל, כמו סדר ההוספה
  const shamash = new THREE.Vector3(0, TOP + 0.35, 0);

  const flames = [];
  const candle = (p, on, tall) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.12, 20), gold); cup.position.copy(p).setY(p.y + 0.06); g.add(cup);
    const h = tall ? 0.5 : 0.42;
    const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, h, 16), wax); cd.position.copy(p).setY(p.y + 0.12 + h / 2); g.add(cd);
    if (!on) return;
    const f = new THREE.Group(); f.position.copy(p).setY(p.y + 0.12 + h + 0.12);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), flameM); outer.scale.set(1, 2.1, 1);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), coreM); inner.scale.set(1, 1.8, 1); inner.position.y = -0.03;
    f.add(outer, inner); g.add(f);
    const light = new THREE.PointLight(0xffb347, 0.5, 2.4); light.position.copy(f.position); g.add(light);
    flames.push({ f, light, ph: Math.random() * 6 });
  };
  tips.forEach((p, i) => candle(p, i < lit, false));
  candle(shamash, true, true);

  const art = box.querySelector('.scene');
  c.className = 'scene3d'; c.setAttribute('aria-hidden', 'true');
  box.appendChild(c);
  if (art) art.classList.add('behind');
  const cap = box.querySelector('.hero-cap');
  if (cap && tonight) { cap.textContent = 'הערב מדליקים ' + tonight + (tonight === 1 ? ' נר' : ' נרות') + ' חנוכה'; cap.hidden = false; }

  const size = () => { const w = c.clientWidth, h = c.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(c); size();
  const tick = t => {
    const s = t / 1000;
    if (!still) g.rotation.y = Math.sin(s * 0.35) * 0.45;
    for (const q of flames) { const k = 1 + Math.sin(s * 9 + q.ph) * 0.08 + Math.sin(s * 23 + q.ph) * 0.05; q.f.scale.set(1, k, 1); q.light.intensity = 0.45 * k; }
    renderer.render(scene, cam);
    if (!still) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ===== סיכת "בית חב"ד" בתלת־ממד שמרחפת מעל השכונה =====
   התמונה המקורית (עם הסיכה המצוירת) נשארת אם אין WebGL / JS. כשהתלת־ממד מוכן –
   מחליפים לתמונה בלי הסיכה (‎-clean) ומציגים את הסיכה החיה באותה נקודה. */
// נקודת המגע של הסיכה בקרקע וגודל הראש, בפיקסלים של כל קובץ תמונה
const PIN_AT = { '1920': [1485, 604, 82], '1280': [990, 403, 55], mobile: [476, 566, 76] };

async function startPin() {
  const img = box.querySelector('.scene img');
  if (!img) return;
  const c = document.createElement('canvas');
  if (!c.getContext('webgl2') && !c.getContext('webgl')) return;
  const THREE = await import(new URL(box.dataset.three, document.baseURI).href);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { await document.fonts.load('700 80px Fredoka', 'בית חב"ד'); } catch (e) {}

  const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(24, 3 / 4, 0.1, 100);
  // frame: visible height = 7.6*4/3 head radii, ground at 80% of the height
  cam.position.set(0, 8.9, 22.7); cam.lookAt(0, 3.03, 0);

  // סביבה להשתקפות מתכת: שמיים כהים, אור זהב מלמטה (אורות השכונה)
  const envScene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 top = vec3(0.03,0.05,0.12); vec3 band = vec3(1.0,0.72,0.32)*2.2; vec3 low = vec3(0.22,0.10,0.03); vec3 c = mix(low, band, smoothstep(-0.6,-0.05,h)); c = mix(c, top, smoothstep(-0.05,0.45,h)); gl_FragColor = vec4(c, 1.0); }'
  }));
  envScene.add(sky);
  for (const [x, y, z, k] of [[5, 5, 7, 9], [-7, 1, 3, 2.5]]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.85).multiplyScalar(k) }));
    l.position.set(x, y, z); envScene.add(l);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(envScene, 0.03).texture;
  const key = new THREE.DirectionalLight(0xfff2d6, 1.4); key.position.set(4, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb040, 1.2); rim.position.set(-5, -2, -4); scene.add(rim);

  // צורת הסיכה: עיגול + שתי ישרות משיקות לחוד
  const R = 1, D = 1.55, phi = Math.acos(R / D);
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.lineTo(Math.cos(-Math.PI / 2 + phi) * R, D + Math.sin(-Math.PI / 2 + phi) * R);
  sh.absarc(0, D, R, -Math.PI / 2 + phi, 3 * Math.PI / 2 - phi, false);
  sh.lineTo(0, 0);
  const DEPTH = 0.34, BEV = 0.12;
  const body = new THREE.ExtrudeGeometry(sh, { depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: 0.09, bevelSegments: 6, curveSegments: 64 });
  body.translate(0, 0, -DEPTH / 2);
  const gold = new THREE.MeshStandardMaterial({ color: 0xe9a93a, metalness: 1, roughness: 0.2 });
  const pin = new THREE.Group();
  pin.add(new THREE.Mesh(body, gold));

  // הפנים: דיסק כהה עם הכיתוב בזהב
  const tc = document.createElement('canvas'); tc.width = tc.height = 512;
  const x = tc.getContext('2d');
  const gr = x.createRadialGradient(220, 200, 20, 256, 256, 256);
  gr.addColorStop(0, '#6b3a12'); gr.addColorStop(1, '#2a1306');
  x.fillStyle = gr; x.beginPath(); x.arc(256, 256, 256, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,214,140,.55)'; x.lineWidth = 10; x.beginPath(); x.arc(256, 256, 244, 0, 7); x.stroke();
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 150px Fredoka, Rubik, Arial, sans-serif';
  const tg = x.createLinearGradient(0, 120, 0, 400);
  tg.addColorStop(0, '#fff1c4'); tg.addColorStop(0.5, '#f6c25a'); tg.addColorStop(1, '#d48a1f');
  x.fillStyle = tg; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 8; x.shadowOffsetY = 4;
  x.fillText('בית', 256, 178); x.fillText('חב"ד', 256, 346);
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.76, 64), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.25, roughness: 0.45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }));
  face.position.set(0, D, DEPTH / 2 + BEV + 0.005); pin.add(face);
  const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -face.position.z; pin.add(back);
  scene.add(pin);

  // הילה מאחורי הסיכה, בריכת אור וצל על הקרקע
  const radial = (stops) => {
    const g = document.createElement('canvas'); g.width = g.height = 128;
    const q = g.getContext('2d'), rg = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([o, col]) => rg.addColorStop(o, col)); q.fillStyle = rg; q.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial([[0, 'rgba(255,220,150,.55)'], [0.45, 'rgba(255,170,60,.18)'], [1, 'rgba(255,150,40,0)']]), blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(5.2, 5.2, 1); scene.add(halo);
  const flat = (tex, blend, op) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: blend, opacity: op }));
    m.rotation.x = -Math.PI / 2; scene.add(m); return m;
  };
  const pool = flat(radial([[0, 'rgba(255,236,190,1)'], [0.35, 'rgba(255,190,90,.5)'], [1, 'rgba(255,160,40,0)']]), THREE.AdditiveBlending, 0.9);
  const shadow = flat(radial([[0, 'rgba(20,10,0,.75)'], [0.5, 'rgba(20,10,0,.3)'], [1, 'rgba(20,10,0,0)']]), THREE.NormalBlending, 1);
  shadow.position.y = 0.01;

  c.className = 'pin3d'; c.setAttribute('aria-hidden', 'true');
  box.appendChild(c);

  // מיקום הקנבס מעל הנקודה במסך, לפי object-fit:cover ו-object-position של התמונה
  const variant = () => /mobile/.test(img.currentSrc) ? 'mobile' : /1280/.test(img.currentSrc) ? '1280' : '1920';
  const place = () => {
    const [ax, ay, ar] = PIN_AT[variant()];
    const nw = img.naturalWidth, nh = img.naturalHeight, bw = box.clientWidth, bh = box.clientHeight;
    if (!nw || !bw) return;
    const k = Math.max(bw / nw, bh / nh);
    const pos = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const sx = (bw - nw * k) * (isNaN(pos[0]) ? 0.5 : pos[0]) + ax * k;
    const sy = (bh - nh * k) * (isNaN(pos[1]) ? 0.5 : pos[1]) + ay * k;
    const w = ar * k * 7.6, h = w * 4 / 3;
    // קרקע (y=0) נמצאת ב-80% מגובה הקנבס
    Object.assign(c.style, { width: w + 'px', height: h + 'px', left: (sx - w / 2) + 'px', top: (sy - h * 0.8) + 'px' });
    renderer.setSize(w, h, false);
  };

  // החלפה לתמונה בלי הסיכה המצוירת
  const swap = () => new Promise(res => {
    const done = () => { img.removeEventListener('load', done); res(); };
    img.addEventListener('load', done);
    box.querySelectorAll('.scene source').forEach(s => { s.srcset = s.srcset.replace(/\.webp$/, '-clean.webp'); });
    img.src = img.getAttribute('src').replace(/\.webp$/, '-clean.webp');
    setTimeout(done, 4000);
  });
  if (!img.complete) await new Promise(r => img.addEventListener('load', r, { once: true }));
  await swap();
  place();
  new ResizeObserver(place).observe(box);
  img.addEventListener('load', place);
  box.classList.add('pin-on');

  let vis = true, raf = 0;
  const tick = t => {
    raf = 0;
    const s = t / 1000;
    const lift = 0.62 + (still ? 0 : Math.sin(s * 1.6) * 0.16);
    pin.position.y = lift;
    pin.rotation.y = still ? -0.32 : Math.sin(s * 0.7) * 0.42;
    halo.position.set(0, lift + D, -0.4);
    const k = 1 - (lift - 0.46) * 0.6;
    shadow.scale.set(1.25 * k, 0.75 * k, 1); shadow.material.opacity = 0.55 * k;
    pool.scale.set(4.2, 2.2, 1); pool.material.opacity = 0.7 + (still ? 0 : Math.sin(s * 1.6) * 0.1);
    renderer.render(scene, cam);
    if (!still && vis) raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(tick); }).observe(box);
  raf = requestAnimationFrame(tick);
}

start().catch(() => {});
