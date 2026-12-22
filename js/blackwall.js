import * as THREE from 'three';

/* The Blackwall: a wall of corrupted red data split by a white-hot seam.
   It stands far away across a dark, faintly reflective floor. One full-screen shader.
   `far` is its size on screen: smaller = farther away.
   The shader is heavy, so it is drawn small into its own picture and that picture is stretched over the background. */
export function makeBlackwall(renderer) {
  const u = { t: { value: 0 }, aspect: { value: 1 }, shift: { value: new THREE.Vector2() }, surge: { value: 0 }, core: { value: .74 }, seam: { value: .5 }, far: { value: .3 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy * 2., 1., 1.); }',
    fragmentShader: /* glsl */`
      varying vec2 v; uniform float t, aspect, surge, core, seam, far; uniform vec2 shift;
      float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
      // thin lines at random places: s = lines per unit, w = thickness
      float wires(float x, float s, float w, float keep, float seed){
        float i = floor(x * s), r = h1(i + seed); if (r > keep) return 0.;
        float d = abs(fract(x * s) - .2 - .6 * h1(i + seed + 9.)) / s;
        float px = fwidth(x) * .7; return (1. - smoothstep(w, w + px + w, d)) * (.35 + .65 * h1(i + seed + 4.));
      }
      void main(){
        float sy = v.y - seam - shift.y, floorD = max(-sy, 0.);
        // below the horizon the floor mirrors the wall, broken up by ripples
        float ripple = floorD > 0. ? (n1(v.y * 420. + t * .7) - .5) * (.02 + floorD * .35) : 0.;
        float y = abs(sy) / far, x = (v.x - core) * aspect / far - shift.x / far + ripple;
        // corruption: some rows slip sideways for a moment
        float row = floor(y * 34.), beat = floor(t * 9.);
        float slip = step(.985 - surge * .12, h2(vec2(row, beat))) * (h2(vec2(beat, row)) - .5) * (.12 + surge * .3);
        x += slip; float ay = y;
        float fall = exp(-ay * 2.7), c = 0.;

        // long vertical wires, plus a farther layer that moves less
        c += wires(x, 9., .0011, .75, 1.) * (.16 + .5 * fall);
        c += wires(x * 1.3 + shift.x * .5, 24., .0005, .6, 31.) * (.07 + .5 * fall);
        // horizontal rails and short dashes
        c += wires(y, 7., .0010, .7, 77.) * (.12 + .3 * fall) * (.4 + .6 * n1(x * 2. + 7.));
        for (int k = 0; k < 2; k++) {
          float fk = float(k), rows = 34. + fk * 22., r = floor(y * rows), cell = floor(x * (5. + fk * 4.) + h1(r + fk * 50.) * 9. + t * .05 * (h1(r) - .5));
          float on = step(.74, h2(vec2(cell, r + fk * 13.))), px = fract(x * (5. + fk * 4.) + h1(r + fk * 50.) * 9. + t * .05 * (h1(r) - .5));
          float line = 1. - smoothstep(.05, .16, abs(fract(y * rows) - .5));
          c += on * line * smoothstep(0., .35, px) * smoothstep(1., .65, px) * (.10 + .32 * fall) * (.6 + .4 * sin(t * 1.3 + cell * 5. + r));
        }
        // embers: small slanted streaks drifting away from the seam
        vec2 g = vec2(x * 15. - y * 3.2, y * 15. - t * .22), id = floor(g), f = fract(g) - .5;
        float e = step(.8, h2(id)); f -= (vec2(h2(id + 3.), h2(id + 8.)) - .5) * .5;
        c += e * (1. - smoothstep(.02, .06, length(f * vec2(1., .32)))) * (.12 + .45 * fall) * (.5 + .5 * sin(t * 2. + h2(id) * 40.));

        // data columns bursting out of the seam
        float col = 0.;
        for (int k = 0; k < 3; k++) {
          float fk = float(k), s = 26. * pow(2.1, fk), i = floor(x * s), rnd = h1(i + fk * 91.);
          float env = .25 + .75 * n1(x * 2.6 + 11. + fk), live = .65 + .35 * n1(t * (1.2 + rnd * 3.) + rnd * 60.);
          float H = (.10 + .75 * pow(rnd, 2.) * env) * live * (1. + surge * .9);
          float bits = mix(1., step(.38, h2(vec2(i, floor(y * 120.) + floor(t * 5. * rnd)))), .75);
          col += bits * exp(-ay / H * 2.1) * (.30 + .5 * rnd) * env;
        }
        float hot = exp(-x * x * .16);                                   // brightest behind her
        float lineW = .005 + .006 * hot + surge * .008, glow = exp(-ay * 26.) * (.28 + 1.1 * hot);
        float cut = 1. - smoothstep(lineW * .2, lineW, y);
        float s = col * (.5 + .75 * hot) + glow * .75;
        vec3 deep = vec3(.42, .004, .018), red = vec3(1., .012, .055), pink = vec3(1., .22, .36);
        vec3 o = vec3(0.) + deep * c * 1.7 + mix(deep, red, clamp(s * 1.6, 0., 1.)) * s * 1.1;
        o += pink * pow(max(s - .55, 0.), 1.4) * .9 + mix(red, vec3(1., .72, .74), .35 + .65 * hot) * cut * (.55 + 1.9 * hot);
        // the wall has a ragged top edge and dissolves into the dark
        float top = .55 + .5 * n1(x * 3.1 + 5.) + .25 * n1(x * 17.) + surge * .2;
        o *= 1. - smoothstep(top * .55, top, y);
        o *= .35 + .65 * hot;
        if (floorD > 0.) {
          o *= .42 * exp(-floorD * 5.5);
          float z = .05 / (floorD + .004), gx = (v.x - core) * aspect * z * 9. - shift.x * 6., gz = z * 7. + t * .05;
          float gl = max(1. - smoothstep(0., fwidth(gx) * 1.3, abs(fract(gx) - .5)), 1. - smoothstep(0., fwidth(gz) * 1.3, abs(fract(gz) - .5)));
          o += deep * gl * .085 * smoothstep(0., .05, floorD) * exp(-floorD * 3.2) * hot;
        }
        // thin red haze hanging in front of it
        o += deep * (.16 * exp(-abs(sy) * 9.) + .03 * exp(-abs(sy) * 2.4)) * (.25 + .75 * hot);
        o += vec3(.0028, .0006, .0010);
        gl_FragColor = vec4(o, 1.);
      }`
  });
  const plane = new THREE.PlaneGeometry(1, 1), lens = new THREE.Camera(), room = new THREE.Scene();
  const source = new THREE.Mesh(plane, mat); source.frustumCulled = false; room.add(source);
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    uniforms: { map: { value: target.texture } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy * 2., 1., 1.); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D map; void main(){ gl_FragColor = vec4(texture2D(map, v).rgb, 1.); }'
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -100;
  return {
    mesh, u,
    resize(w, h) { const k = Math.min(1, Math.sqrt(.6e6 / (w * h))); target.setSize(Math.round(w * k), Math.round(h * k)); },
    draw() { renderer.setRenderTarget(target); renderer.render(room, lens); renderer.setRenderTarget(null); }
  };
}
