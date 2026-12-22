import { SECTIONS, PROJECTS, EXPERIENCE, SKILLS, ABOUT, CONTACT, CREDIT, MUSIC } from './content.js';
import { startSfx } from './sfx.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const menu = $('#menu'), panel = $('#panel'), load = $('#load');
let stage = null, view = 'home', shot = 'wide', watching = null;

const BODY = {
  projects: () => PROJECTS.map((p, i) => `<details name="p"${i ? '' : ' open'}><summary>${esc(p.name)}<small>${esc(p.tag)}</small></summary>
    <div class="in">${p.shots ? `<div class="shots" tabindex="0" aria-label="Screenshots of ${esc(p.name)}">${p.shots.map((x, n) => `<img src="assets/shots/${esc(x)}.jpg" alt="${esc(p.name)} screenshot ${n + 1}" loading="lazy">`).join('')}</div>` : ''}${p.text.map(t => `<p>${esc(t)}</p>`).join('')}<a class="go" href="${esc(p.link)}" target="_blank" rel="noopener">View on GitHub</a></div></details>`).join(''),
  experience: () => EXPERIENCE.map(x => `<section class="job"><h3>${esc(x.title)}</h3><b>${esc(x.where)}</b>, ${esc(x.when)}<ul>${x.points.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`).join(''),
  skills: () => `<ul class="kit">${SKILLS.map(([n, t], i) => `<li${i ? '' : ' class="main"'}><strong>${esc(n)}</strong><span>${esc(t)}</span></li>`).join('')}</ul>`,
  about: () => ABOUT.map(t => `<p>${esc(t)}</p>`).join('') + '<a class="go" href="#contact">Get in touch</a>',
  contact: () => `<div class="links">${CONTACT.map(([n, t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener"><strong>${esc(n)}</strong>${esc(t)}</a>`).join('')}</div>
    <p class="credit">${esc(CREDIT.text)}<br>${CREDIT.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ')}</p>`
};

menu.innerHTML = SECTIONS.map(s => `<button type="button" data-id="${s.id}" data-t="${s.label}">${s.label}</button>`).join('');

function show(id) {
  const s = SECTIONS.find(x => x.id === id) || SECTIONS[0];
  view = s.id; shot = s.shot;
  document.body.dataset.view = view;
  for (const b of menu.children) {
    const on = b.dataset.id === view;
    b.classList.toggle('on', on);
    on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  }
  panel.classList.remove('show');
  if (BODY[view]) {
    panel.innerHTML = `<h2>${s.label}</h2>${BODY[view]()}`;
    panel.scrollTop = 0;
    void panel.offsetWidth;
    panel.classList.add('show');
  }
  stage?.go(shot);
  watch(s.watch);
}
const go = id => { if (location.hash.slice(1) === id) show(id); else location.hash = id; };

menu.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.id); });
menu.addEventListener('keydown', e => {
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
  e.preventDefault(); const k = [...menu.children]; k[(k.indexOf(document.activeElement) + d + k.length) % k.length].focus();
});
/* Her gaze travels over the matching elements, one by one, and jumps to the one under the cursor. */
function watch(sel) {
  clearInterval(watching); watching = null;
  if (!sel) { stage?.watch(null); return; }
  const list = [...panel.querySelectorAll(sel)]; let i = 0;
  const look = el => {
    list.forEach(x => x.classList.toggle('seen', x === el));
    stage?.watch(() => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  };
  look(list[0]);
  watching = setInterval(() => { const h = list.find(x => x.matches(':hover')); if (!h) look(list[i = (i + 1) % list.length]); }, 1500);
  list.forEach((el, n) => el.addEventListener('pointerenter', () => { i = n; look(el); }));
}

/* ---------- music: on by default, remembers if the visitor turned it off ---------- */
function music() {
  if (!MUSIC.src) { startSfx(() => true); return; }
  const btn = $('#sound'), a = new Audio(MUSIC.src); a.loop = true; a.volume = 0; a.preload = 'auto';
  let want = true, fade; try { want = localStorage.getItem('p2-music') !== 'off'; } catch {}
  startSfx(() => want);                  // the same button silences the button sounds
  const label = () => { const on = !a.paused; btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; };
  const ramp = (to, done) => { clearInterval(fade); fade = setInterval(() => { const d = to - a.volume; a.volume = Math.abs(d) < .02 ? to : a.volume + Math.sign(d) * .015; if (a.volume === to) { clearInterval(fade); done?.(); } }, 40); };
  const play = () => a.play().then(() => { ramp(MUSIC.volume); label(); return true; }, () => false);
  const save = () => { try { localStorage.setItem('p2-music', want ? 'on' : 'off'); } catch {} };
  a.addEventListener('error', () => { btn.hidden = true; });
  btn.hidden = false; label();
  btn.addEventListener('click', () => { want = a.paused; save(); want ? play() : ramp(0, () => { a.pause(); label(); }); });
  // Browsers only allow sound after a click or key press, so if it is refused, start on the first one.
  const first = e => { if (e.target.closest?.('#sound')) return off(); if (want && a.paused) play().then(ok => ok && off()); else off(); };
  const off = () => ['pointerup', 'keydown'].forEach(n => removeEventListener(n, first));
  ['pointerup', 'keydown'].forEach(n => addEventListener(n, first));
  if (want) play();
}

addEventListener('keydown', e => { if (e.key === 'Escape' && view !== 'home') go('home'); });
addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));

// The loading screen stays until the character is ready. If 3D fails, the page opens without her.
try {
  const { createStage } = await import('./stage.js');
  stage = await createStage($('#stage'), p => {
    load.querySelector('i').style.transform = `scaleX(${p})`; load.querySelector('b').textContent = Math.round(p * 100) + '%';
    if (p > .9) load.querySelector('span').textContent = 'Waking her up';
  });
  stage.go(shot, true);
  show(view);
  window.__stage = stage;
  // Open only after she has really been drawn.
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
} catch (err) {
  console.error(err);
  document.body.dataset.flat = '3D could not start here';
}
document.body.classList.add('ready');
// Add ?fps to the address to see the speed and which graphics card the browser is using.
if (stage && new URLSearchParams(location.search).has('fps')) {
  const box = document.body.appendChild(document.createElement('pre')); box.id = 'fps';
  setInterval(() => { const s = stage.stats(); box.textContent = `${s.fps || '...'} fps, quality ${s.quality}, ${s.size}\n${s.gpu}${s.software ? '\nNo graphics card in use: turn on hardware acceleration in the browser settings.' : ''}`; }, 500);
}
music();
