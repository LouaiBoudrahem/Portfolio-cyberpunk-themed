import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeBlackwall } from './blackwall.js';
import { CHARACTER as C, SHOTS, WALL_SIZE } from './content.js';

const { damp, clamp, degToRad: rad, lerp } = THREE.MathUtils;
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Picture quality steps: how many pixels to draw, and whether bright parts glow.
const LEVELS = [{ pixels: 2.6e6, glow: true }, { pixels: 1.7e6, glow: true }, { pixels: 1.1e6, glow: true }, { pixels: .7e6, glow: true }, { pixels: .45e6, glow: false }];

export async function createStage(canvas, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
  // Which chip is drawing? "software" means the browser has no graphics card to use and draws on the processor.
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const software = /swiftshader|llvmpipe|basic render|software/i.test(gpu);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050102);
  const camera = new THREE.PerspectiveCamera(26, 1, .01, 200);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .2;

  /* ---------- character ---------- */
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(C.url, e => onProgress(Math.min(1, e.loaded / Math.max(e.total, C.bytes)) * .9));
  const root = gltf.scene, holder = new THREE.Group();
  root.rotation.y += rad(C.yaw);
  holder.add(root); scene.add(holder);
  root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (C.hide.includes(o.name)) o.visible = false; } });

  // Two-sided see-through materials (her hair) are otherwise set up again twice per frame, on the processor.
  root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.forceSinglePass = true; });
  shareSkeletons(root);

  // The file's own pose looks straight ahead, so "forward" is measured before the animation starts.
  root.updateMatrixWorld(true);
  const { head, eyes } = findRig(root);
  const neutral = new Map([head, ...eyes].filter(Boolean).map(o => [o, o.getWorldQuaternion(new Q4())]));

  // The arms play as a separate layer: in close-ups they drop, so the gun leaves her face clear.
  const mixer = new THREE.AnimationMixer(root);
  const clip = typeof C.clip === 'number' ? gltf.animations[C.clip] : THREE.AnimationClip.findByName(gltf.animations, C.clip);
  let arms = null;
  if (clip) {
    const isArm = tr => C.arms.test(tr.name), part = (n, f) => mixer.clipAction(new THREE.AnimationClip(n, clip.duration, clip.tracks.filter(f)));
    part('body', tr => !isArm(tr)).play();
    if (clip.tracks.some(isArm)) { arms = part('arms', isArm); arms.play(); }
    mixer.timeScale = C.clipSpeed; mixer.update(0);
  }
  root.updateMatrixWorld(true);

  const wp = o => o.getWorldPosition(new V3());
  const mid = eyes.length ? eyes.reduce((s, e) => s.add(wp(e)), new V3()).divideScalar(eyes.length)
                          : head ? wp(head) : new THREE.Box3().setFromObject(root).getCenter(new V3());
  const gap = eyes.length > 1 ? wp(eyes[0]).distanceTo(wp(eyes[1])) : .062;
  // Scale so one eye gap = 1 unit, centred between the eyes.
  holder.scale.setScalar(1 / gap); holder.position.copy(mid).multiplyScalar(-1 / gap);
  holder.updateMatrixWorld(true);

  const joints = [head, ...eyes].filter(Boolean).map(o => ({ o, saved: o.quaternion.clone(), rest: neutral.get(o) }));
  const headJ = head && joints[0], eyeJ = joints.filter(j => j !== headJ);
  const anchor = new THREE.Object3D(); (head || holder).attach(anchor);
  anchor.position.copy((head || holder).worldToLocal(new V3(0, 0, 0)));

  /* ---------- light: soft key in front, the Blackwall burning red behind her ---------- */
  const lamp = (color, power, x, y, z, angle = .7) => {
    const l = new THREE.SpotLight(color, power, 0, angle, .8, 1.2);
    l.position.set(x, y, z); l.target.position.set(0, -3, 0); scene.add(l, l.target); return l;
  };
  const key = lamp(0xfff0ea, 50, -9, 6, 16);
  lamp(0xff5a6a, 9, 9, -8, 13);
  const rimR = lamp(0xff1030, 105, 13, 3, -9, 1), rimL = lamp(0xff2440, 95, -13, 4, -9, 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  for (const l of [key, rimR, rimL]) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 4; l.shadow.camera.far = 45; l.shadow.bias = -.0004; l.shadow.normalBias = .03; l.shadow.radius = 5; }
  root.traverse(o => { if (o.isMesh) { const clear = [].concat(o.material).some(m => m.transparent); o.castShadow = o.receiveShadow = !clear; } });   // her hair is 14 see-through layers: shadows on each one cost more than the rest of her

  // Each lamp refreshes its shadow in turn, one every other frame. She moves slowly, so it never shows.
  const casters = [key, rimR, rimL]; for (const l of casters) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }

  const wall = makeBlackwall(renderer); scene.add(wall.mesh);

  /* ---------- camera ---------- */
  const keys = ['az', 'el', 'dist', 'fov', 'x', 'y', 'follow', 'arms'];
  const copy = s => ({ ...s, aim: [...s.aim] });
  let from = copy(SHOTS.wide), now = copy(SHOTS.wide), to = SHOTS.wide, t = 1;
  const ease = x => x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2;
  const headPos = new V3(), drift = new V3(), aim = new V3(), off = new V3();
  const pointer = { x: 0, y: 0, on: false, last: -99 }, par = { x: 0, y: 0 };
  addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = 1 - e.clientY / innerHeight * 2; pointer.on = true; pointer.last = time; });
  document.documentElement.addEventListener('pointerleave', () => { pointer.on = false; });

  let watched = null;                    // when set, she looks at this screen point instead of the cursor
  const asked = parseInt(new URLSearchParams(location.search).get('quality'));   // ?quality=1 (fast) to 5 (sharp) fixes it for testing
  let level = asked >= 1 && asked <= LEVELS.length ? LEVELS.length - asked : software ? LEVELS.length - 1 : 0, swing = 0, headYaw = 0, surge = 0;
  let W = 1, H = 1, portrait = false, composer = null, bloom = null;
  function resize() {
    W = innerWidth; H = innerHeight; portrait = W / H < 1 || W <= 820;
    const { pixels, glow } = LEVELS[level];
    const dpr = Math.min(devicePixelRatio, 1.5, Math.sqrt(pixels / (W * H)));   // never more than this many pixels
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    if (!composer) {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
      composer.renderTarget1.samples = 0;                       // only the scene itself needs smooth edges
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .42, .65, .9));
      composer.addPass(new OutputPass());
      const full = bloom.setSize; bloom.setSize = (w, h) => full.call(bloom, w / 2, h / 2);   // the glow is a blur, so half size is plenty
    }
    bloom.enabled = glow;
    composer.setPixelRatio(dpr); composer.setSize(W, H); wall.resize(W * dpr, H * dpr);
  }
  addEventListener('resize', resize); resize();

  function placeCamera(dt) {
    if (t < 1) {
      t = Math.min(1, t + dt / 1.5); const k = ease(t);
      for (const n of keys) now[n] = n === 'dist' ? Math.exp(lerp(Math.log(from.dist), Math.log(to.dist), k)) : lerp(from[n], to[n], k);
      for (let i = 0; i < 3; i++) now.aim[i] = lerp(from.aim[i], to.aim[i], k);
    }
    anchor.getWorldPosition(headPos);
    drift.lerp(headPos, 1 - Math.exp(-7 * dt));
    par.x = damp(par.x, calm ? 0 : pointer.x, 2.5, dt); par.y = damp(par.y, calm ? 0 : pointer.y, 2.5, dt);
    // Close-ups swing with her head, so the framing holds while she moves.
    swing = damp(swing, headYaw, 1.6, dt);
    const az = rad(now.az + par.x * 2.6) + swing * now.follow * .85, el = rad(now.el - par.y * 1.6);
    // On tall screens step back so the character fits the narrower frame.
    const dist = now.dist * (portrait ? 1.35 : clamp(1.55 / (W / H), 1, 1.35));
    aim.fromArray(now.aim).addScaledVector(drift, now.follow);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(aim);
    camera.lookAt(aim); camera.fov = now.fov; camera.aspect = W / H;
    const home = clamp((now.dist - 19) / 12, 0, 1);              // phones: text sits below her
    const sx = portrait ? lerp(.55, .68, home) : now.x, sy = portrait ? lerp(.3, .36, home) : now.y;
    camera.setViewOffset(W, H, (.5 - sx) * W, (.5 - sy) * H, W, H);
    camera.updateMatrixWorld();
  }

  /* ---------- gaze: aim at the cursor, relative to wherever the head is facing ---------- */
  const look = new V3(), ray = new V3(), face = new Q4(), inv = new Q4(), turn = new Q4(), wq = new Q4(), pq = new Q4(), dir = new V3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const gaze = { x: 0, y: 0, nx: 0, ny: 0, next: 0 };
  const rotateWorld = (o, d) => { o.parent.getWorldQuaternion(pq); o.getWorldQuaternion(wq).premultiply(d); o.quaternion.copy(pq.invert()).multiply(wq); o.updateMatrixWorld(true); };
  const angles = (p, o) => { o.getWorldPosition(dir); dir.subVectors(p, dir).applyQuaternion(inv); return [Math.atan2(dir.x, dir.z), Math.atan2(dir.y, Math.hypot(dir.x, dir.z))]; };
  function faceFrame() { headJ.o.getWorldQuaternion(face); face.multiply(wq.copy(headJ.rest).invert()); inv.copy(face).invert(); }
  function delta(yaw, pitch) { eul.set(-pitch, yaw, 0); return turn.setFromEuler(eul).premultiply(face).multiply(inv); }
  const st = { hy: 0, hp: 0, e: eyeJ.map(() => ({ y: 0, p: 0 })) };

  function updateGaze(dt) {
    if (!headJ) return;
    // No cursor (touch, or it left the window): look around slowly, mostly at the visitor.
    if (time > gaze.next) { gaze.next = time + 1.2 + Math.random() * 2.6; const idle = !pointer.on || time - pointer.last > 9; gaze.nx = idle ? (Math.random() - .5) * .7 : 0; gaze.ny = idle ? (Math.random() - .5) * .35 : 0; gaze.idle = idle; }
    const w = watched?.();
    const px = w ? w[0] / W * 2 - 1 : gaze.idle && !(time - pointer.last < .3) ? gaze.nx : pointer.x, py = w ? 1 - w[1] / H * 2 : gaze.idle && !(time - pointer.last < .3) ? gaze.ny : pointer.y;
    const q = w ? 9 : 14; gaze.x = damp(gaze.x, px, q, dt); gaze.y = damp(gaze.y, py, q, dt);
    // Cursor as a point floating between the camera and her face.
    camera.updateProjectionMatrix();
    ray.set(gaze.x, gaze.y, .5).unproject(camera).sub(camera.position).normalize();
    camera.getWorldDirection(dir);
    look.copy(camera.position).addScaledVector(ray, now.dist * (watched ? .8 : .55) / Math.max(.2, ray.dot(dir)));
    // Never focus closer than a few hand-widths, or she goes cross-eyed.
    ray.subVectors(look, headPos); look.copy(headPos).addScaledVector(ray.normalize(), Math.max(30, now.dist * .55));
    faceFrame();
    dir.set(0, 0, 1).applyQuaternion(face); headYaw = Math.atan2(dir.x, dir.z);
    const [y0, p0] = angles(look, headJ.o), f = C.headFollow;
    st.hy = damp(st.hy, clamp(y0, -.9, .9) * f, 4, dt); st.hp = damp(st.hp, clamp(p0, -.5, .5) * f, 4, dt);
    rotateWorld(headJ.o, delta(st.hy, st.hp));
    faceFrame();
    eyeJ.forEach((j, i) => {
      const [y, p] = angles(look, j.o), s = st.e[i];
      s.y = damp(s.y, clamp(y, -rad(C.eyeYaw), rad(C.eyeYaw)), 22, dt); s.p = damp(s.p, clamp(p, -rad(C.eyePitch), rad(C.eyePitch)), 22, dt);
      // Start from the eye's resting direction so animated eyes don't fight the cursor.
      j.o.parent.getWorldQuaternion(pq); j.o.quaternion.copy(pq.invert()).multiply(wq.copy(face).multiply(j.rest));
      rotateWorld(j.o, delta(s.y, s.p));
    });
  }

  let time = 0, last = performance.now(), auto = true;
  function step(dt) {
    time += dt;
    for (const j of joints) j.o.quaternion.copy(j.saved);   // undo last frame's look before animating
    if (!calm) mixer.update(dt);
    for (const j of joints) j.saved.copy(j.o.quaternion);
    root.updateMatrixWorld(true);
    placeCamera(dt); updateGaze(dt);
    if (arms) arms.setEffectiveWeight(now.arms);
    // The wall flares when a section opens, and flickers now and then on its own.
    surge = damp(surge, 0, 2.2, dt);
    const flick = calm ? 0 : .1 * Math.sin(time * 27) * (Math.sin(time * 1.3) > .75 ? 1 : .12);
    rimR.intensity = 105 * (1 + flick + surge * .8); rimL.intensity = 95 * (1 - flick * .6 + surge * .8);
    const u = wall.u, close = clamp((31 - now.dist) / 26, 0, 1);
    u.t.value = calm ? 3 : time; u.aspect.value = W / H; u.surge.value = calm ? 0 : surge; u.far.value = WALL_SIZE * (1 + close * .3);
    u.core.value = portrait ? .55 : now.x; u.seam.value = portrait ? .56 : .42;
    u.shift.value.set((now.az + par.x * 2.6) * .006, par.y * .012);
  }
  // Slow graphics card? Step down until it runs smoothly: fewer pixels first, the glow last.
  let frame = 0, sum = 0, count = 0, fps = 0;
  function pace(ms) {
    if (document.hidden || time < 1 || ms > 1500) { sum = count = 0; return; }   // loading or tab switch
    sum += ms; if (++count < 12 || sum < 900) return;
    fps = 1000 * count / sum; sum = count = 0;
    if (fps < 48 && !asked && level < LEVELS.length - 1) { level++; resize(); }
  }
  function draw() {
    // The wall is drawn at reduced size into its own picture, every other frame unless the camera is flying.
    if (frame % 2 === 0 || t < 1) wall.draw();
    if (frame % 2) { casters[(frame >> 1) % casters.length].shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }
    frame++; composer.render();
  }
  // Send every texture and shader to the graphics card before the page opens.
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const textures = new Set(); root.traverse(o => { if (o.isMesh) for (const v of Object.values(o.material)) if (v?.isTexture) textures.add(v); });
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); let sent = 0;
  for (const x of textures) { x.anisotropy = aniso; renderer.initTexture(x); onProgress(.9 + .08 * ++sent / textures.size); if (sent % 4 === 0) await new Promise(r => setTimeout(r)); }
  await renderer.compileAsync(scene, camera);
  step(0); wall.draw();
  onProgress(1);

  renderer.setAnimationLoop(() => {
    const n = performance.now(), ms = n - last; last = n;
    if (auto) { step(Math.min(.05, ms / 1000)); draw(); pace(ms); }
  });

  return {
    go(name, instant) {
      const s = SHOTS[name] || SHOTS.wide; if (s === to && t === 1) return;
      from = copy(now); to = s; t = instant || calm ? .9999 : 0; if (!instant) surge = 1;
    },
    watch(fn) { watched = fn; },
    stats: () => ({ fps: Math.round(fps), gpu, software, quality: `${LEVELS.length - level} of ${LEVELS.length}`, size: `${canvas.width} x ${canvas.height}` }),
    info: { clips: gltf.animations.map(a => `${a.name} ${a.duration.toFixed(1)}s`), head: head?.name, eyes: eyes.map(e => e.name), gap },
    // for testing: advance by hand and draw one frame
    manual(seconds) { auto = false; for (let s = 0; s < seconds; s += .033) step(.033); if (seconds > .1) for (const l of casters) l.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; draw(); },
    resume() { auto = true; }, pointer, SHOTS, scene, renderer
  };
}

/* Every mesh arrives with its own copy of the same 107 bones. One shared copy is updated once per frame. */
function shareSkeletons(root) {
  const known = new Map();
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const k = o.skeleton.bones.map(b => b.uuid).join() + o.skeleton.boneInverses.map(m => m.elements.map(v => v.toFixed(5)).join()).join();
    if (known.has(k)) o.skeleton = known.get(k); else known.set(k, o.skeleton);
  });
}

/* Finds the head and eye joints by name; separate eye meshes work too. */
function findRig(root) {
  const all = []; root.traverse(o => all.push(o));
  const bones = all.filter(o => o.isBone), pool = bones.length ? bones : all;
  const named = n => all.find(o => o.name === n || o.name.startsWith(n + '_'));
  const head = C.head ? named(C.head) : pool.find(o => /(^|[^a-z])head(?!.*(end|top|nub))/i.test(o.name)) || pool.find(o => /head/i.test(o.name));
  let eyes = C.eyes ? C.eyes.map(named).filter(Boolean) : [];
  if (!eyes.length) {
    const e = pool.filter(o => /eye/i.test(o.name) && !/lash|lid|brow|end|nub|target|socket|shadow/i.test(o.name));
    const side = re => e.find(o => re.test(o.name));
    eyes = [side(/left|(^|[_.\- ])l([_.\- ]|$)|eyel|leye/i), side(/right|(^|[_.\- ])r([_.\- ]|$)|eyer|reye/i)].filter(Boolean);
  }
  if (!eyes.length) {
    for (const m of all.filter(o => o.isMesh && !o.isSkinnedMesh && /eye/i.test(o.name) && !/lash|lid|brow/i.test(o.name)).slice(0, 2)) {
      m.geometry.computeBoundingBox();                       // spin the mesh about its own centre
      const pivot = new THREE.Group(); pivot.name = m.name + '_pivot';
      pivot.position.copy(m.localToWorld(m.geometry.boundingBox.getCenter(new V3())));
      m.parent.worldToLocal(pivot.position); m.parent.add(pivot); pivot.updateMatrixWorld(true); pivot.attach(m); eyes.push(pivot);
    }
  }
  return { head, eyes };
}
