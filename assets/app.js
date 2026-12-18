const boot = window.__BOOT__;
const mood = { ok: 0, bad: 0, tok: 0, tbad: 0 };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

async function load() {
  if (boot) return boot;
  const [cfg, data] = await Promise.all([
    fetch('site.config.json').then((r) => r.json()),
    fetch('data/projects.json').then((r) => r.json()),
  ]);
  return { cfg, data };
}

/* ---------- loader ---------- */
function runLoader(ready) {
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
    if (p >= 100 && performance.now() - t0 > 900) {
      $('#loader').classList.add('done');
      document.body.classList.add('ready');
      document.querySelectorAll('.hero .reveal').forEach((e, i) => setTimeout(() => e.classList.add('in'), 500 + i * 120));
    } else requestAnimationFrame(tick);
  };
  tick();
}

/* ---------- content ---------- */
const fmt = (n) => new Intl.NumberFormat('en', { notation: 'compact' }).format(n);
const ago = (d) => new Date(d).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });

function render({ cfg, data }) {
  $('#tagline').textContent = cfg.tagline;
  $('#yr').textContent = new Date().getFullYear();
  $('#gh-link').href = cfg.links.github;
  $('#gen').textContent = `Last sync: ${ago(data.generatedAt)}.`;
  const ps = data.projects;
  const downloads = ps.reduce((a, p) => a + p.downloads, 0);
  const stars = ps.reduce((a, p) => a + p.stars, 0);
  const stats = [
    [ps.length, 'libraries'],
    [ps.filter((p) => p.version).length, 'versions published'],
    ...(downloads > 0 ? [[downloads, 'downloads / month']] : []),
    ...(stars > 0 ? [[stars, 'GitHub stars']] : []),
    [0, 'runtime dependencies'],
  ];
  const sl = $('#stats');
  for (const [v, label] of stats) {
    const b = el('b', { textContent: '0' });
    b.dataset.to = String(v);
    sl.append(el('li', {}, b, el('span', { textContent: label })));
  }
  const grid = $('#grid');
  for (const p of ps) {
    const link = (href, text) => (href ? el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: text }) : '');
    grid.append(
      el('article', { className: 'card tilt reveal' },
        el('div', { className: 'pkg-top' }, el('span', { className: 'ver', textContent: `v${p.version}` }),
          p.stars > 0 || p.downloads > 0 ? el('span', { className: 'meta', textContent: `★ ${fmt(p.stars)} · ↓ ${fmt(p.downloads)}` }) : ''),
        el('h3', { textContent: p.name }),
        el('p', { textContent: p.description }),
        el('div', { className: 'tags' }, ...p.keywords.map((k) => el('span', { textContent: k }))),
        el('div', { className: 'install' }, el('code', { textContent: `npm i ${p.name}` }),
          el('button', { type: 'button', textContent: 'Copy', onclick: async (e) => {
            try { await navigator.clipboard.writeText(`npm i ${p.name}`); e.currentTarget.textContent = 'Copied'; }
            catch { e.currentTarget.textContent = 'Copy failed'; }
            const b = e.currentTarget; setTimeout(() => { b.textContent = 'Copy'; }, 2000);
          } })),
        el('div', { className: 'links' }, link(p.pages, 'Docs & playground'), link(p.npm, 'npm'), link(p.repo, 'GitHub'))),
    );
  }
  const tl = $('#timeline');
  const rel = ps.map((p) => ({ name: p.name, tag: p.release?.tag ?? `v${p.version}`, url: p.release?.url ?? p.npm, date: p.release?.date ?? p.updated }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  for (const r of rel) {
    tl.append(el('li', { className: 'reveal' }, el('time', { dateTime: r.date, textContent: ago(r.date) }), el('br'),
      el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', textContent: `${r.name} ${r.tag}` })));
  }
  if (cfg.links.email) $('#mail-cta').href = `mailto:${cfg.links.email}`; else $('#mail-cta').remove();
  const soc = $('#socials');
  const labels = { github: 'GitHub', npm: 'npm', reddit: 'Reddit', linkedin: 'LinkedIn', email: 'Email' };
  for (const [k, v] of Object.entries(cfg.links)) {
    if (!v || k === 'email') continue;
    soc.append(el('a', { className: k === 'github' ? 'btn primary' : 'btn', href: k === 'email' ? `mailto:${v}` : v, target: '_blank', rel: 'noopener noreferrer', textContent: labels[k] ?? k }));
  }
}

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
  const gl = cv.getContext('webgl', { antialias: true, alpha: true });
  if (!gl || reduce) { cv.style.display = 'none'; return; }
  const N = innerWidth < 700 ? 4500 : 9000;
  const pos = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2 * 3;
    const r = 0.55 + 0.25 * Math.cos(t * (2 / 3));
    const jitter = () => (Math.random() - 0.5) * 0.14;
    pos[i * 4] = r * Math.cos(t) + jitter();
    pos[i * 4 + 1] = r * Math.sin(t) + jitter();
    pos[i * 4 + 2] = 0.35 * Math.sin(t * (2 / 3) * 3 / 2 * 2) + jitter();
    pos[i * 4 + 3] = Math.random();
  }
  const vs = `attribute vec4 p;uniform float t,sc,asp;uniform mediump float ok,bad;uniform vec2 m;varying float v;
  mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  void main(){vec3 q=p.xyz;q.xz*=R(t*.25*(1.-.7*ok)+m.x*1.2+sc*3.);q.yz*=R(m.y*.8+sc*1.5);
  q+=.03*(1.-.6*ok+1.6*bad)*vec3(sin(t+p.w*40.),cos(t*1.3+p.w*30.),sin(t*.7+p.w*20.));q.x+=bad*.012*sin(t*30.+p.w*50.);
  float z=q.z;gl_Position=vec4(q.x*(1.-sc*.5)/asp+.35*(1.-sc),q.y*(1.-sc*.5)-.05,0.,1.);gl_Position.xy*=1.5/(2.2-z);
  gl_PointSize=(2.+3.*p.w)*(1.2+z)*min(1.6,1./asp+.6);v=.5+.5*sin(p.w*6.28+t+z*3.);}`;
  const fs = `precision mediump float;varying float v;uniform mediump float ok,bad;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d));
  vec3 c=mix(vec3(.49,.36,1.),vec3(.1,.89,.76),v);c=mix(c,vec3(.1,.89,.76),ok*.85);c=mix(c,vec3(1.,.36,.66),bad*.85);gl_FragColor=vec4(c,a*.85);}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  gl.useProgram(pr);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  let mx = 0, my = 0, sx = 0, sy = 0, sc = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
  const fit = () => {
    const d = Math.min(devicePixelRatio, 2);
    cv.width = innerWidth * d; cv.height = innerHeight * d;
    gl.viewport(0, 0, cv.width, cv.height);
  };
  addEventListener('resize', fit); fit();
  const contact = $('#contact');
  const fade = () => {
    const top = contact.getBoundingClientRect().top;
    const k = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight * 0.7)));
    cv.style.opacity = String(1 - 0.75 * k);
  };
  addEventListener('scroll', fade, { passive: true });
  fade();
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
    const k = 1 - Math.exp(-dt / 0.2);
    mood.ok += (mood.tok - mood.ok) * k; mood.bad += (mood.tbad - mood.bad) * k;
    gl.uniform1f(U('ok'), mood.ok); gl.uniform1f(U('bad'), mood.bad);
    gl.uniform1f(U('t'), ms / 1000); gl.uniform1f(U('sc'), sc);
    gl.uniform1f(U('asp'), Math.max(1, innerWidth / innerHeight));
    gl.uniform2f(U('m'), sx, sy);
    gl.drawArrays(gl.POINTS, 0, N);
  })(0);
}

/* ---------- go ---------- */
const ready = { done: false };
runLoader(ready);
splitWords();
load().then((d) => {
  render(d);
  reveals(); tilt(); cursor(); gl3d();
  ready.done = true;
});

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
{
  const url = 'https://poligold92.github.io/';
  const title = 'PoliGold — Small libraries, sharp tools';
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
{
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
      status.textContent = r.valid ? '✓ Valid' : `✗ Invalid: ${reasons[r.reason] ?? r.reason ?? 'rejected'}`;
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

