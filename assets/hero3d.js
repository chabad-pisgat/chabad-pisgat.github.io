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
  if (!box || mode === 'illustration') return;
  const tonight = chanukahTonight();
  if (mode === 'auto' && !tonight) return;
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
start().catch(() => {});
