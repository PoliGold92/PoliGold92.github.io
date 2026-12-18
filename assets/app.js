const mood = { ok: 0, bad: 0, tok: 0, tbad: 0 };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

/* ---------- loader ---------- */
function runLoader(ready) {
  /* the intro plays once per browser session; afterwards pages open instantly */
  let seen = false;
  try { seen = sessionStorage.getItem('pg-seen') === '1'; sessionStorage.setItem('pg-seen', '1'); } catch { /* storage blocked */ }
  if (seen || reduce) {
    const l = $('#loader');
    l.style.display = 'none';
    document.body.classList.add('ready');
    document.querySelectorAll('.hero .reveal').forEach((e, i) => setTimeout(() => e.classList.add('in'), 80 + i * 90));
    return;
  }
  const n = $('#ld-n');
  const ring = $('#loader circle');
  let p = 0;
  const t0 = performance.now();
  const tick = () => {
    const target = ready.done ? 100 : 88;
    p += (target - p) * 0.08 + 0.4;
    if (p > 100) p = 100;
    n.textContent = Math.round(p);
    ring.style.strokeDashoffset = 276 - (276 * p) / 100;
    if (p >= 100 && performance.now() - t0 > 600) {
      $('#loader').classList.add('done');
      document.body.classList.add('ready');
      document.querySelectorAll('.hero .reveal').forEach((e, i) => setTimeout(() => e.classList.add('in'), 500 + i * 120));
    } else requestAnimationFrame(tick);
  };
  tick();
}

const fmt = (n) => new Intl.NumberFormat('en', { notation: 'compact' }).format(n);

/* ---------- motion ---------- */
function splitWords() {
  document.querySelectorAll('[data-split]').forEach((n) => {
    const words = n.textContent.split(' ');
    n.textContent = '';
    words.forEach((w, i) => {
      const o = el('span', { style: 'display:inline-block;overflow:hidden;vertical-align:top' });
      const s = el('span', { className: 'w', textContent: w + '\u00a0' });
      s.style.setProperty('--i', i);
      o.append(s);
      n.append(o);
    });
  });
}
function reveals() {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    e.target.querySelectorAll?.('[data-to]').forEach(count);
    if (e.target.matches('.stats')) e.target.querySelectorAll('[data-to]').forEach(count);
    io.unobserve(e.target);
  }), { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach((n) => { if (!n.closest('.hero') || n.matches('.stats')) io.observe(n); });
}
function count(b) {
  const to = Number(b.dataset.to);
  if (reduce || to === 0) { b.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1400);
    b.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function tilt() {
  document.querySelectorAll('.tilt').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', `${x * 100}%`);
      c.style.setProperty('--my', `${y * 100}%`);
      if (!reduce) c.style.transform = `rotateY(${(x - 0.5) * 12}deg) rotateX(${(0.5 - y) * 12}deg) translateZ(8px)`;
    });
    c.addEventListener('pointerleave', () => (c.style.transform = ''));
  });
}
function cursor() {
  const c = $('.cursor');
  let x = 0, y = 0, tx = 0, ty = 0;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; c.classList.add('on'); });
  document.querySelectorAll('a,.card').forEach((n) => {
    n.addEventListener('pointerenter', () => c.classList.add('big'));
    n.addEventListener('pointerleave', () => c.classList.remove('big'));
  });
  (function loop() { x += (tx - x) * 0.18; y += (ty - y) * 0.18; c.style.transform = `translate(${x}px,${y}px)`; requestAnimationFrame(loop); })();
}

/* ---------- WebGL: 3D particle torus-knot, reacts to pointer + scroll ---------- */
function gl3d() {
  const cv = $('#gl');
  const gl = cv.getContext('webgl', { antialias: innerWidth >= 700, alpha: true });
  if (!gl || reduce) { cv.style.display = 'none'; return; }
  const N = innerWidth < 700 ? 4500 : 9000;
  const jit = (a) => (Math.random() - 0.5) * a;
  /* four target shapes as vec4 (x, y, z, random) per particle */
  const shapes = [0, 1, 2, 3].map(() => new Float32Array(N * 4));
  const side = Math.ceil(Math.sqrt(N));
  for (let i = 0; i < N; i++) {
    const w = Math.random();
    // 0: torus knot
    const t = (i / N) * Math.PI * 2 * 3;
    const r = 0.55 + 0.25 * Math.cos(t * (2 / 3));
    shapes[0].set([r * Math.cos(t) + jit(0.14), r * Math.sin(t) + jit(0.14), 0.35 * Math.sin(t * (2 / 3) * 3 / 2 * 2) + jit(0.14), w], i * 4);
    // 1: sphere (fibonacci)
    const y = 1 - (2 * (i + 0.5)) / N;
    const rr = Math.sqrt(1 - y * y);
    const ph = i * 2.399963;
    shapes[1].set([0.7 * rr * Math.cos(ph) + jit(0.04), 0.7 * y + jit(0.04), 0.7 * rr * Math.sin(ph) + jit(0.04), w], i * 4);
    // 2: rolling wave sheet
    const gx = (i % side) / side - 0.5;
    const gz = Math.floor(i / side) / side - 0.5;
    shapes[2].set([gx * 1.7, 0.16 * Math.sin(gx * 10) + 0.16 * Math.cos(gz * 10) + jit(0.02), gz * 1.7, w], i * 4);
    // 3: double helix
    const th = (i / N) * Math.PI * 10 + (i % 2) * Math.PI;
    shapes[3].set([0.34 * Math.cos(th) + jit(0.04), ((i / N) - 0.5) * 1.7, 0.34 * Math.sin(th) + jit(0.04), w], i * 4);
  }
  const vs = `attribute vec4 p;attribute vec3 p2;uniform float t,sc,asp,ar,wu,fm,pf;uniform mediump float ok,bad;uniform vec2 m,pm,org;varying float v;
  mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  void main(){float kk=smoothstep(0.,1.,clamp(wu*2.6-length(p.xy-org)*.9,0.,1.));vec3 q=mix(p.xyz,p2,kk);
  float ef=smoothstep(0.,1.,clamp(fm*1.4-p.w*.4,0.,1.));vec3 sca=vec3(sin(p.w*91.)*2.2,cos(p.w*57.)*2.2,sin(p.w*33.)*1.2);q=mix(sca,q,ef);
  q.xz*=R(t*.25*(1.-.7*ok)+m.x*1.2+sc*3.);q.yz*=R(m.y*.8+sc*1.5);
  q+=.03*(1.-.6*ok+1.6*bad)*vec3(sin(t+p.w*40.),cos(t*1.3+p.w*30.),sin(t*.7+p.w*20.));q.x+=bad*.012*sin(t*30.+p.w*50.);
  float z=q.z;gl_Position=vec4(q.x*(1.-sc*.5)/asp+.35*(1.-sc),q.y*(1.-sc*.5)-.05,0.,1.);gl_Position.xy*=1.5/(2.2-z);
  vec2 dd=(gl_Position.xy-pm)*vec2(ar,1.);float rr=length(dd);gl_Position.xy+=dd/(rr+1e-3)/vec2(ar,1.)*pf*.2*exp(-rr*rr*12.);
  gl_PointSize=(2.+3.*p.w)*(1.2+z)*min(1.6,1./asp+.6);v=.5+.5*sin(p.w*6.28+t+z*3.);}`;
  const fs = `precision mediump float;varying float v;uniform mediump float ok,bad;uniform mediump vec3 ca,cb;uniform mediump float lt;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d));
  vec3 c=mix(ca,cb,v);c=mix(c,vec3(.1,.89,.76),ok*.85);c=mix(c,vec3(1.,.36,.66),bad*.85);c=mix(c,c*.5,lt);gl_FragColor=vec4(c,a*mix(.85,.95,lt));}`;
  const sh = (type, src) => { const s2 = gl.createShader(type); gl.shaderSource(s2, src); gl.compileShader(s2); return s2; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  gl.useProgram(pr);
  const bufs = shapes.map((a) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    return b;
  });
  const locP = gl.getAttribLocation(pr, 'p');
  const locP2 = gl.getAttribLocation(pr, 'p2');
  const bind = (from, to) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs[from]);
    gl.enableVertexAttribArray(locP);
    gl.vertexAttribPointer(locP, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs[to]);
    gl.enableVertexAttribArray(locP2);
    gl.vertexAttribPointer(locP2, 3, gl.FLOAT, false, 16, 0);
  };
  const U = (n) => gl.getUniformLocation(pr, n);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  /* shape morphing: scroll position picks the target, 1.5 s eased transition */
  const base = { home: 0, libraries: 1, about: 2, career: 3, contact: 0, principles: 2, releases: 1 }[document.body.dataset.page] ?? 0;
  let from = base, to = base, tStart = -1;
  bind(from, to);
  const wanted = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    return (base + Math.min(3, Math.floor((scrollY / max) * 4))) % 4;
  };
  /* palette: four colour pairs, one slow cycle of 20 s */
  const stops = [
    [[0.49, 0.36, 1], [0.1, 0.89, 0.76]],
    [[1, 0.36, 0.66], [0.36, 0.55, 1]],
    [[0.36, 0.55, 1], [0.1, 0.89, 0.76]],
    [[0.1, 0.89, 0.76], [0.49, 0.36, 1]],
  ];
  const palette = (sec) => {
    const ph = ((sec / 20) % 1) * 4;
    const i = Math.floor(ph);
    const f = ph - i;
    const e = f * f * (3 - 2 * f);
    const a = stops[i], b = stops[(i + 1) % 4];
    return [0, 1].map((c) => [0, 1, 2].map((x) => a[c][x] + (b[c][x] - a[c][x]) * e));
  };
  let wasLight = false;
  if (document.documentElement.dataset.theme === 'light') { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); wasLight = true; }
  let mx = 0, my = 0, sx = 0, sy = 0, sc = 0;
  let org = [0, 0], lastPtr = false, pmx = 0, pmy = 0, fmv = 0, fmT0 = -1;
  /* elastic cursor push: a damped spring (overshoots, then settles) drives the repulsion strength */
  let pfv = 0, pfVel = 0, pfTarget = 0, gyro = false;
  addEventListener('pointermove', (e) => {
    if (gyro) return;
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
    pmx = (e.clientX / innerWidth) * 2 - 1; pmy = 1 - (e.clientY / innerHeight) * 2;
    pfTarget = 1; lastPtr = true;
  });
  addEventListener('pointerdown', () => { pfVel += 14; });
  document.documentElement.addEventListener('pointerleave', () => { pfTarget = 0; });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') pfTarget = 0; });
  addEventListener('blur', () => { pfTarget = 0; });
  /* optional tilt (gyroscope) on touch devices, only after an explicit tap */
  if (matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window) {
    const it = document.documentElement.lang === 'it';
    const b = el('button', { type: 'button', className: 'tilt-btn', textContent: it ? 'Attiva inclinazione' : 'Enable tilt' });
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', async () => {
      try {
        if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') return;
      } catch { return; }
      gyro = true;
      b.setAttribute('aria-pressed', 'true');
      b.textContent = it ? 'Inclinazione attiva' : 'Tilt on';
      addEventListener('deviceorientation', (e) => {
        mx = Math.max(-0.5, Math.min(0.5, (e.gamma ?? 0) / 60));
        my = Math.max(-0.5, Math.min(0.5, ((e.beta ?? 45) - 45) / 60));
        pmx = mx * 2; pmy = -my * 2; pfTarget = 0.6; lastPtr = true;
      });
    });
    document.body.append(b);
  }
  const fit = () => {
    const d = Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2);
    cv.width = innerWidth * d; cv.height = innerHeight * d;
    gl.viewport(0, 0, cv.width, cv.height);
  };
  addEventListener('resize', fit); fit();
  let vis = true;
  let lastMs = 0;
  document.addEventListener('visibilitychange', () => (vis = !document.hidden));
  (function frame(ms) {
    requestAnimationFrame(frame);
    if (!vis || document.documentElement.dataset.motion === 'off') return;
    sx += (mx - sx) * 0.05; sy += (my - sy) * 0.05;
    sc += (Math.min(1, scrollY / innerHeight) - sc) * 0.08;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const dt = Math.min(0.05, (ms - (lastMs || ms)) / 1000); lastMs = ms;
    if (fmT0 < 0) fmT0 = ms;
    fmv = Math.min(1, (ms - fmT0) / 1400);
    pfVel += (-90 * (pfv - pfTarget) - 9 * pfVel) * dt; pfv += pfVel * dt;
    const kk = 1 - Math.exp(-dt / 0.2);
    mood.ok += (mood.tok - mood.ok) * kk; mood.bad += (mood.tbad - mood.bad) * kk;
    let mixv = 0;
    if (tStart >= 0) {
      const u = Math.min(1, (ms - tStart) / 2000);
      mixv = u;
      if (u >= 1) { from = to; tStart = -1; mixv = 0; bind(from, to); }
    } else {
      const w = wanted();
      if (w !== to) { to = w; tStart = ms; org = lastPtr ? [pmx * 0.9, pmy * 0.9] : [0, 0]; bind(from, to); }
    }
    const [ca, cb] = palette(ms / 1000);
    const light = document.documentElement.dataset.theme === 'light';
    if (light !== wasLight) { gl.blendFunc(gl.SRC_ALPHA, light ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); wasLight = light; }
    gl.uniform1f(U('lt'), light ? 1 : 0);
    gl.uniform1f(U('wu'), mixv);gl.uniform2f(U('org'), org[0], org[1]);gl.uniform1f(U('fm'), fmv);gl.uniform1f(U('ar'), innerWidth / innerHeight);gl.uniform2f(U('pm'), pmx, pmy);gl.uniform1f(U('pf'), pfv);
    gl.uniform3f(U('ca'), ...ca); gl.uniform3f(U('cb'), ...cb);
    gl.uniform1f(U('ok'), mood.ok); gl.uniform1f(U('bad'), mood.bad);
    gl.uniform1f(U('t'), ms / 1000); gl.uniform1f(U('sc'), sc);
    gl.uniform1f(U('asp'), Math.max(1, innerWidth / innerHeight));
    gl.uniform2f(U('m'), sx, sy);
    gl.drawArrays(gl.POINTS, 0, N);
  })(0);
}

/* ---------- go ---------- */
const ready = { done: false };
if ($('#loader')) runLoader(ready);
else document.body.classList.add('ready');
splitWords();
reveals(); tilt(); cursor();
(window.requestIdleCallback ?? ((f) => setTimeout(f, 300)))(gl3d, { timeout: 1200 });
ready.done = true;
if ($('.page-head')) document.querySelectorAll('.page-head .reveal').forEach((e, i) => setTimeout(() => e.classList.add('in'), 120 + i * 100));

/* legacy anchors from the one-page version */
if (location.pathname === '/' && location.hash) {
  const map = { '#libraries': '/libraries/', '#career': '/career/', '#about': '/about/', '#contact': '/contact/', '#news': '/libraries/', '#stack': '/', '#playground': '/libraries/eu-identifiers/#playground' };
  if (map[location.hash]) location.replace(map[location.hash]);
}

/* copy buttons */
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-copy]');
  if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
  catch { b.textContent = 'Copy failed'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
});

/* mobile menu */
{
  const btn = $('.menu-btn');
  const navEl = $('#primary-nav');
  const close = () => { btn.setAttribute('aria-expanded', 'false'); navEl.classList.remove('open'); };
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    navEl.classList.toggle('open', open);
    if (open) navEl.querySelector('a')?.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navEl.classList.contains('open')) { close(); btn.focus(); }
    if (e.key === 'Tab' && navEl.classList.contains('open')) {
      const f = [btn, ...navEl.querySelectorAll('a')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  navEl.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
}

{
  const line = document.getElementById('career-line');
  if (line) {
    const items = [...line.children];
    items.forEach((li) => li.querySelectorAll('.chips li').forEach((c, i) => c.style.setProperty('--i', String(i))));
    const update = () => {
      const r = line.getBoundingClientRect();
      const mark = innerHeight * 0.6;
      line.style.setProperty('--p', `${Math.min(1, Math.max(0, (mark - r.top) / r.height)) * 100}%`);
      items.forEach((li) => li.classList.toggle('on', li.getBoundingClientRect().top < mark));
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }
}

/* ---------- pause animations (WCAG 2.2.2) ---------- */
{
  const root = document.documentElement;
  const btn = el('button', { type: 'button', className: 'motion-toggle' });
  const sync = () => {
    const off = root.dataset.motion === 'off';
    btn.setAttribute('aria-pressed', String(off));
    btn.textContent = off ? 'Play animations' : 'Pause animations';
  };
  try { if (localStorage.getItem('motion') === 'off') root.dataset.motion = 'off'; } catch { /* storage unavailable */ }
  btn.addEventListener('click', () => {
    const off = root.dataset.motion !== 'off';
    if (off) root.dataset.motion = 'off'; else delete root.dataset.motion;
    try { localStorage.setItem('motion', off ? 'off' : 'on'); } catch { /* storage unavailable */ }
    sync();
  });
  sync();
  document.body.append(btn);
}

/* ---------- share this site ---------- */
if ($('#share')) {
  const shareBox = $('#share');
  const url = shareBox.dataset.url ?? 'https://poligold92.github.io/';
  const title = shareBox.dataset.title ?? 'PoliGold — Small libraries, sharp tools';
  const msg = $('#share-msg');
  const say = (t) => { msg.textContent = t; setTimeout(() => { msg.textContent = ''; }, 3000); };
  $('#sh-li').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  $('#sh-rd').href = `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
  $('#copy-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); say('Link copied to the clipboard.'); }
    catch { say('Could not copy. Please copy the address from the browser bar.'); }
  });
  if (navigator.share) {
    const n = $('#sh-native');
    n.hidden = false;
    n.addEventListener('click', () => { navigator.share({ title, url }).catch(() => undefined); });
  }
}

/* ---------- playground ---------- */
if ($('#pg-form')) {
  let lastValid = null;
  let inView = false;
  const applyMood = () => {
    mood.tok = inView && lastValid === true ? 1 : 0;
    mood.tbad = inView && lastValid === false ? 1 : 0;
  };
  const section = $('#playground');
  if (section) new IntersectionObserver(([e]) => { inView = e.isIntersecting; applyMood(); }, { threshold: 0.2 }).observe(section);
  const form = $('#pg-form');
  const status = $('#pg-status');
  const out = $('#pg-out');
  const reasons = {
    empty: 'Nothing to check.',
    'unknown-country': 'Unknown country prefix.',
    format: 'The shape does not match the country format.',
    checksum: 'The check digits do not match.',
  };
  import('./vendor/eu-identifiers.js').then((lib) => {
    const run = () => {
      const v = $('#pg-in').value;
      const mode = $('#pg-mode').value;
      const r = mode === 'piva' ? lib.validatePartitaIva(v) : mode === 'eori' ? lib.validateEori(v) : lib.validateVat(v);
      status.className = r.valid ? 'ok' : 'bad';
      lastValid = r.valid; applyMood();
      status.textContent = '';
      status.append(el('span', { className: 'ic', textContent: r.valid ? '✓' : '✕' }), el('span', { textContent: r.valid ? `Valid${r.formatted ? ` · ${r.formatted}` : ''}` : `Invalid: ${reasons[r.reason] ?? r.reason ?? 'rejected'}` }));
      out.textContent = JSON.stringify(r, null, 2);
    };
    form.addEventListener('input', run);
    form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
    form.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
      $('#pg-in').value = b.dataset.v;
      $('#pg-mode').value = b.dataset.m;
      run();
    }));
    run();
  }).catch(() => { status.textContent = 'The playground could not load. Try reloading the page.'; });
}


/* ---------- fatturapa and a11y-statement playgrounds (lazy) ---------- */
if ($('#pg-invoice') || $('#pg-a11y')) {
  import('./playgrounds.js').then((m) => m.init({ el, $, mood })).catch(() => {
    const box = $('#inv-status') ?? $('#a11y-status');
    if (box) box.textContent = 'The playground could not load. Try reloading the page.';
  });
}

/* ---------- theme toggle ---------- */
{
  const root = document.documentElement;
  const btn = $('.theme-btn');
  const sync = () => {
    const light = root.dataset.theme === 'light';
    btn.setAttribute('aria-pressed', String(light));
    btn.setAttribute('aria-label', light ? btn.dataset.toDark : btn.dataset.toLight);
    $('meta[name="theme-color"]')?.setAttribute('content', light ? '#f7f6fb' : '#07060d');
  };
  btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* storage unavailable */ }
    sync();
  });
  sync();
}

/* ---------- extra motion: scroll progress, staggered reveals, magnetic buttons ---------- */
{
  const bar = el('div', { className: 'progress', 'aria-hidden': 'true' });
  document.body.append(bar);
  const upd = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    bar.style.transform = `scaleX(${Math.min(1, scrollY / max)})`;
  };
  addEventListener('scroll', upd, { passive: true });
  addEventListener('resize', upd);
  upd();
  document.querySelectorAll('.grid > .reveal, .pillars > .reveal, .peek li, .timeline li').forEach((n, i) => {
    n.style.setProperty('--d', `${(i % 6) * 80}ms`);
  });
  if (!reduce && matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.btn, .more').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        if (document.documentElement.dataset.motion === 'off') return;
        const r = b.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * 0.18;
        const y = (e.clientY - (r.top + r.height / 2)) * 0.28;
        b.style.translate = `${x}px ${y}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  }
}
