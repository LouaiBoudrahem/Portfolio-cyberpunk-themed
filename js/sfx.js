import { SFX } from './content.js';

/* Button sounds: the files named in SFX (content.js). The simple built-in ones below stand in if a file is missing. */
const MADE = {
  hover(c, out, t) {
    tone(c, out, t, 'square', 1700, 2500, .035, .10);
    hiss(c, out, t, 5200, .025, .16);
  },
  click(c, out, t) {
    hiss(c, out, t, 2400, .045, .5);
    tone(c, out, t, 'sawtooth', 440, 90, .15, .34);
    tone(c, out, t + .028, 'square', 1250, 1180, .05, .12);
    tone(c, out, t + .075, 'square', 1870, 1800, .07, .09);
  }
};
function env(c, out, t, len, peak) {
  const g = c.createGain(); g.connect(out);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  return g;
}
function tone(c, out, t, type, from, to, len, peak) {
  const o = c.createOscillator(); o.type = type; o.connect(env(c, out, t, len, peak));
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); o.start(t); o.stop(t + len);
}
function hiss(c, out, t, freq, len, peak) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4;
  s.connect(f).connect(env(c, out, t, len, peak)); s.start(t);
}

let ctx = null, out = null, on = () => true; const files = {};     // name -> sound, or null while it loads
function wake() {                          // browsers only allow sound after the first click or key press
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = SFX.volume; out.connect(ctx.destination);
}
// Load right away, so the very first click already has its sound.
function load() {
  const decoder = new OfflineAudioContext(1, 1, 48000);
  for (const n of ['hover', 'click']) if (SFX[n]) {
    files[n] = null;
    fetch(SFX[n]).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => decoder.decodeAudioData(b)).then(b => { files[n] = b; }, () => { delete files[n]; });
  }
}
function play(name) {
  if (!ctx || ctx.state === 'closed' || !on()) return;
  if (files[name]) { const s = ctx.createBufferSource(); s.buffer = files[name]; s.connect(out); s.start(); }
  else if (!(name in files)) MADE[name](ctx, out, ctx.currentTime + .005);
}

const TARGETS = 'button, summary, a[href]';
export function startSfx(allowed) {
  on = allowed; load();
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || !ctx) return;
    const b = e.target.closest?.(TARGETS); if (b && !b.contains(e.relatedTarget)) play('hover');
  });
  document.addEventListener('click', e => { if (e.target.closest?.(TARGETS)) play('click'); }, true);
}
export { MADE };
