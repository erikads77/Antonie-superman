// 3D-laag voor Zeist Rush: scooters, pictogrammen boven plekken, lichtzuilen, vonken, bloom en de echte gebouwen (3D BAG).
// Twee canvassen over de kaart. #fx is de lichtlaag (mix-blend-mode:screen: zwart is doorzichtig, licht telt op) voor gloed,
// sporen en zuilen. #fx2 is de vaste laag: poppetjes en pictogrammen, dekkend en met een donkere rand, zodat je ze herkent.
// De camera komt elke frame uit MapLibre (custom layer), dus alles staat precies op de kaart.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const FX = { ok: false, city: true };
let map, toLL, renderer, composer, scene, camera, world, renderer2, scene2, world2;
let bloom = true, slow = 0, frames = 0, lastT = 0, clock = 0;
const focus = { x: 0, y: 0 };
const L = new THREE.Matrix4(), S = new THREE.Vector3(), bill = new THREE.Quaternion();
const qz = new THREE.Quaternion(), qx = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
const riders = new Map(), icons = [], beams = [], bursts = [];
let pois = [], poiT = 0;

const basic = (color, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color, side: THREE.DoubleSide }, o));
const glow = (color, opacity) => basic(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; parent.add(m); return m; };

const texCache = new Map();
function emojiMat(em) {
  if (texCache.has(em)) return texCache.get(em);
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"); g.font = "96px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(em, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  texCache.set(em, m); return m;
}

/* ---------- vaste laag: dekkende onderdelen met een donkere rand ---------- */
const lam = new Map();
const lambert = c => { const k = new THREE.Color(c).getHex(); if (!lam.has(k)) lam.set(k, new THREE.MeshLambertMaterial({ color: k })); return lam.get(k); };
const INK = new THREE.MeshBasicMaterial({ color: 0x080a14, side: THREE.BackSide });
const SHADOW = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .38, depthWrite: false });
const GEO = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 18, 12), wheel: new THREE.CylinderGeometry(1, 1, 1, 14), disc: new THREE.CircleGeometry(1, 24), ring: new THREE.RingGeometry(.8, 1, 32), cone: new THREE.ConeGeometry(1, 1, 4) };
// part: een blok, bol of wiel op maat; ink > 0 geeft een rand van die dikte (omgekeerde schil)
function part(parent, geo, mat, sx, sy, sz, x, y, z, ink = 0) {
  const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.frustumCulled = false; parent.add(m);
  if (ink) { const o = new THREE.Mesh(geo, INK); o.scale.set(1 + ink / sx, 1 + ink / sy, 1 + ink / sz); o.frustumCulled = false; m.add(o); }
  return m;
}
const DARK = 0x1a1e2c, POLICE_BLUE = 0x1848b8, HIVIS = 0xd9f51f;

/* ---------- scooter met bestuurder, politiescooter of bus ---------- */
// kind "civ": burger of vluchter, look = [jas, helm, scooter, rugzak] als kleuren, elk een groot, eigen vlak.
// kind "police": jager, wit met blauw en geel en een zwaailicht; de ring op de weg heeft de kleur van de speler.
// kind "bus": de vluchter zit in de bus.
function makeBody(kind, color, look, me, mark) {
  const g = new THREE.Group(), dark = lambert(DARK);
  const sh = part(g, GEO.disc, SHADOW, 4.2, kind === "bus" ? 8.5 : 5.6, 1, 0, 0, .12);
  const out = { g, pack: null, bar: null, chev: null };
  if (kind !== "civ" || me) { const r = part(g, GEO.ring, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), 7.2, 7.2, 1, 0, 0, .2); r.renderOrder = 1; }
  if (me) {                                                   // pijl boven je eigen poppetje
    out.chev = part(g, GEO.cone, new THREE.MeshBasicMaterial({ color: 0xffffff }), 1.9, 2.6, 1.9, 0, 0, 16, .7);
    out.chev.rotation.x = -Math.PI / 2;
  }
  if (mark) {                                                 // gele pijl en ring: past bij het signalement
    part(g, GEO.ring, new THREE.MeshBasicMaterial({ color: 0xffd84d, side: THREE.DoubleSide }), 7.2, 7.2, 1, 0, 0, .2).renderOrder = 1;
    out.chev = part(g, GEO.cone, new THREE.MeshBasicMaterial({ color: 0xffd84d }), 1.9, 2.6, 1.9, 0, 0, 16, .7);
    out.chev.rotation.x = -Math.PI / 2;
  }
  if (kind === "bus") {
    part(g, GEO.box, lambert(0xf4f6fb), 4.2, 14, 4.2, 0, 0, 3.6, .6);
    part(g, GEO.box, lambert(0x12b5a6), 4.3, 14.1, 1.3, 0, 0, 2.1);
    part(g, GEO.box, dark, 4.3, 12.2, 1.5, 0, -.3, 4.4);       // ramen
    part(g, GEO.box, dark, 3.6, .3, 1.9, 0, 7, 4.2);            // voorruit
    part(g, GEO.box, new THREE.MeshBasicMaterial({ color: 0xffd84d }), 2.6, .32, .7, 0, 7, 5.5); // lijnbord
    for (const y of [4.6, -4.6]) for (const x of [-1.9, 1.9]) { const w = part(g, GEO.wheel, dark, 1.2, .9, 1.2, x, y, 1.2); w.rotation.z = Math.PI / 2; }
    return out;
  }
  const pol = kind === "police";
  const cS = lambert(pol ? 0xf4f6fb : look[2]), cJ = lambert(pol ? 0x14224a : look[0]), cH = lambert(pol ? 0xffffff : look[1]), cB = lambert(pol ? 0xf4f6fb : look[3]);
  // scooter
  part(g, GEO.box, cS, 2.6, 6.8, 1.0, 0, 0, 1.9, .5);                                        // treeplank
  part(g, GEO.box, cS, 2.6, 3.3, 2.0, 0, -1.9, 3.0, .5);                                     // kont
  part(g, GEO.box, cS, 2.9, 1.0, 3.9, 0, 3.1, 3.6, .5).rotation.x = -.22;                    // voorschild
  if (pol) { part(g, GEO.box, lambert(POLICE_BLUE), 2.7, 6.9, .45, 0, 0, 1.9); part(g, GEO.box, lambert(HIVIS), 3.0, .5, 1.1, 0, 3.55, 3.6).rotation.x = -.22; }
  part(g, GEO.box, dark, 2.2, 3.0, .6, 0, -1.7, 4.2);                                        // zadel
  part(g, GEO.box, dark, 4.4, .6, .6, 0, 2.7, 6.0);                                          // stuur
  for (const y of [3.5, -3.5]) { const w = part(g, GEO.wheel, dark, 1.4, 1.1, 1.4, 0, y, 1.4, .3); w.rotation.z = Math.PI / 2; }
  part(g, GEO.ball, new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), .6, .6, .6, 0, 3.85, 4.5); // koplamp
  // bestuurder
  part(g, GEO.box, cJ, 3.1, 2.1, 3.5, 0, -1.0, 6.3, .5).rotation.x = .16;                    // jas
  for (const x of [-1.75, 1.75]) part(g, GEO.box, cJ, .95, 3.5, .95, x, .9, 6.7).rotation.x = -.32; // armen
  for (const x of [-.85, .85]) part(g, GEO.box, lambert(0x29324f), 1.05, 2.7, 1.05, x, .5, 4.0); // benen
  if (pol) part(g, GEO.box, lambert(HIVIS), 3.2, 2.2, .9, 0, -1.0, 6.6).rotation.x = .16;    // gele band
  part(g, GEO.ball, cH, 1.8, 1.8, 1.8, 0, -.5, 9.7, .5);                                     // helm
  part(g, GEO.box, dark, 2.3, .9, 1.0, 0, .85, 9.8);                                         // vizier
  if (pol) part(g, GEO.box, lambert(POLICE_BLUE), 3.7, 3.7, .5, 0, -.5, 9.9);                // blauwe band om de helm
  out.pack = part(g, GEO.box, cB, 2.9, 1.8, 3.1, 0, -3.0, 6.5, .5);                          // rugzak of koffer
  if (pol) {
    part(g, GEO.box, lambert(POLICE_BLUE), 3.0, 1.9, .8, 0, -3.0, 6.5);
    part(g, GEO.box, dark, .35, .35, 3.2, 0, -3.6, 9.4);                                     // mast
    out.bar = part(g, GEO.box, new THREE.MeshBasicMaterial({ color: POLICE_BLUE }), 2.6, .9, .9, 0, -3.6, 11.3, .4); // zwaailicht
  }
  return out;
}
function makeRider(color, look, kind, me, mark) {
  const g = new THREE.Group(), c = new THREE.Color(color);
  const halo = add(g, new THREE.CircleGeometry(9, 28), glow(c, kind === "civ" && !me ? .1 : .3), 0, 0, .3); // gloed op de weg
  const lamp = add(g, new THREE.SphereGeometry(1.6, 10, 8), glow(0x2a6bff, .9), 0, -3.6, 11.3); lamp.visible = false; // gloed van het zwaailicht
  if (kind !== "civ" || me) {                                                           // koplamp: alleen spelers en jagers
    const beam = new THREE.Shape(); beam.moveTo(-1, 4); beam.lineTo(-6, 26); beam.lineTo(6, 26); beam.lineTo(1, 4);
    add(g, new THREE.ShapeGeometry(beam), glow(0xfff3c4, .13), 0, 0, .4);
  }
  const flame = add(g, new THREE.ConeGeometry(1.5, 9, 10), glow(0xffa63d, .9), 0, -9, 2.2); // boostvlam
  flame.rotation.x = Math.PI; flame.visible = false;
  // spoor
  const N = 28, pos = new Float32Array(N * 6), colr = new Float32Array(N * 6), idx = [];
  for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const f = 1 - i / N; colr.set([c.r * f, c.g * f, c.b * f], (i * 2 + k) * 3); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); tg.setAttribute("color", new THREE.BufferAttribute(colr, 3)); tg.setIndex(idx);
  const trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: kind === "civ" && !me ? .25 : .8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  trail.frustumCulled = false; world.add(trail);
  const body = makeBody(kind, c, look, me, mark);
  g.scale.setScalar(1.9); body.g.scale.setScalar(1.9); world.add(g); world2.add(body.g);
  return { g, g2: body.g, pack: body.pack, bar: body.bar, chev: body.chev, kind, flame, trail, pts: [], halo, lamp, base: c, x: 0, y: 0, h: 0, vh: null, lean: 0 };
}
FX.rider = (id, s) => {
  if (!FX.ok) return;
  let r = riders.get(id); const kind = s.bus ? "bus" : s.look ? "civ" : "police", sig = kind + (s.mark ? "!" : "") + (s.color || "#3df2ff") + (s.look ? s.look.join("") : "");
  if (r && r.sig !== sig) { FX.dropRider(id); r = null; }                // ander uiterlijk (bus, nieuwe identiteit): opnieuw opbouwen
  if (!r) { r = makeRider(s.color || "#3df2ff", s.look, kind, id === "me", !!s.mark); r.sig = sig; riders.set(id, r); }
  r.x = s.x; r.y = s.y; r.h = s.h; r.boost = !!s.boost; r.carry = !!s.carry; r.siren = !!s.siren;
};
FX.dropRider = id => { const r = riders.get(id); if (r) { world.remove(r.g); world.remove(r.trail); world2.remove(r.g2); riders.delete(id); } };
FX.clearRiders = () => { for (const id of [...riders.keys()]) FX.dropRider(id); };

/* ---------- pictogrammen boven winkels: een donker bordje met een gekleurde rand ---------- */
const pinCache = new Map();
function pinMat(em, color) {
  const k = em + color; if (pinCache.has(k)) return pinCache.get(k);
  const c = document.createElement("canvas"); c.width = c.height = 160;
  const g = c.getContext("2d"), col = "#" + new THREE.Color(color).getHexString();
  g.beginPath(); g.arc(80, 80, 68, 0, 7); g.fillStyle = "rgba(10,13,28,.94)"; g.fill(); g.lineWidth = 11; g.strokeStyle = col; g.stroke();
  g.font = "84px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(em, 80, 87);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  pinCache.set(k, m); return m;
}
const TYPE_COLOR = { f: 0xff4fa3, g: 0xffd84d, s: 0x8dff6a, b: 0xb48cff, h: 0x3df2ff, l: 0xffffff, bus: 0x7a5cff, p: 0xff3355, t: 0xffffff, cash: 0xffd84d };
FX.setPois = list => { pois = list; poiT = 0; };
function makeIcon() {
  const g = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), pinMat("🍽️", 0xffffff)); plane.frustumCulled = false; plane.renderOrder = 5; plane.visible = false; world2.add(plane);
  const stem = add(g, new THREE.BoxGeometry(.5, .5, 15), glow(0xffffff, .55), 0, 0, 8);
  const ring = add(g, new THREE.RingGeometry(4, 5.2, 24), glow(0xffffff, .5), 0, 0, .4);
  g.visible = false; world.add(g);
  return { g, plane, stem, ring, phase: Math.random() * 6 };
}
function assignIcons() {
  const near = pois.map(p => ({ p, d: Math.hypot(p.x - focus.x, p.y - focus.y) })).filter(o => o.d < 520).sort((a, b) => a.d - b.d).slice(0, 36);
  while (icons.length < near.length) icons.push(makeIcon());
  icons.forEach((ic, i) => {
    const o = near[i]; ic.g.visible = ic.plane.visible = !!o; if (!o) return;
    const c = TYPE_COLOR[o.p.t] || 0xffffff;
    ic.g.position.set(o.p.x, o.p.y, 0); ic.plane.position.set(o.p.x, o.p.y, 24); ic.plane.material = pinMat(o.p.em, c); ic.stem.material.color.setHex(c); ic.ring.material.color.setHex(c);
  });
}

/* ---------- lichtzuilen ---------- */
function makeBeam() {
  const g = new THREE.Group();
  const col = add(g, new THREE.CylinderGeometry(3.2, 3.2, 260, 18, 1, true), glow(0xffffff, .3), 0, 0, 130); col.rotation.x = Math.PI / 2;
  const core = add(g, new THREE.CylinderGeometry(.8, .8, 260, 8, 1, true), glow(0xffffff, .8), 0, 0, 130); core.rotation.x = Math.PI / 2;
  const rings = [0, 1, 2].map(() => add(g, new THREE.RingGeometry(9, 10.6, 32), glow(0xffffff, .7), 0, 0, .5));
  const icon = add(g, new THREE.PlaneGeometry(26, 26), emojiMat("📦"), 0, 0, 52);
  g.visible = false; world.add(g);
  return { g, col, core, rings, icon };
}
FX.setBeams = list => {
  if (!FX.ok) return;
  while (beams.length < list.length) beams.push(makeBeam());
  beams.forEach((b, i) => {
    const t = list[i]; b.g.visible = !!t; if (!t) return;
    b.g.position.set(t.x, t.y, 0); const c = new THREE.Color(t.color);
    b.col.material.color.copy(c); b.core.material.color.copy(c); b.rings.forEach(r => r.material.color.copy(c));
    b.icon.material = emojiMat(t.em); b.g.scale.setScalar(t.big ? 1.25 : .85);
  });
};

/* ---------- vonken ---------- */
FX.burst = (x, y, color, n = 70) => {
  if (!FX.ok) return;
  const pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 70; vel.push([Math.cos(a) * s, Math.sin(a) * s, 25 + Math.random() * 90]); pos.set([x, y, 4], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 5, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  p.frustumCulled = false; world.add(p); bursts.push({ p, vel, life: 1 });
};

/* ---------- echte gebouwen (3D BAG, LoD 2.2) ---------- */
// Deze laag tekent in de kaart zelf (niet op het effectcanvas), zodat gebouwen elkaar en de straat netjes afdekken.
// Hoort bij de luchtfoto-look; in de neon-look tekent de basiskaart haar eigen blokken (FX.city = false).
// Dakvlakken krijgen licht op hun helling, muren een raster van ramen waarvan een deel brandt.
const VS = `#version 300 es
in vec3 a_pos; in float a_tint; uniform mat4 u_m; out vec3 v_p; out float v_t;
void main(){ v_p = a_pos * .1; v_t = a_tint / 250.; gl_Position = u_m * vec4(a_pos, 1.); }`;
const FS = `#version 300 es
precision highp float;
in vec3 v_p; in float v_t; uniform float u_wall; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 n = normalize(cross(dFdx(v_p), dFdy(v_p)));
  vec3 L = normalize(vec3(-.45, -.55, .7));
  vec3 c;
  if (u_wall < .5) {
    if (n.z < 0.) n = -n;
    float slope = smoothstep(.02, .3, 1. - n.z);
    vec3 base = mix(mix(vec3(.15, .18, .27), vec3(.2, .22, .3), v_t), mix(vec3(.4, .2, .16), vec3(.2, .2, .26), step(.6, v_t)), slope);
    c = base * (.4 + .95 * max(dot(n, L), 0.)) + vec3(.05, .16, .3) * slope * .3;
  } else {
    vec2 t = normalize(vec2(-n.y, n.x) + 1e-5);
    if (t.x < 0. || (abs(t.x) < 1e-4 && t.y < 0.)) t = -t;
    float u = dot(v_p.xy, t) / 2.6, v = v_p.z / 3.;
    vec2 cell = floor(vec2(u, v)), f = fract(vec2(u, v));
    float win = step(.22, f.x) * step(f.x, .78) * step(.3, f.y) * step(f.y, .82);
    float r = h(cell + v_t * 91.);
    vec3 wall = mix(vec3(.12, .13, .22), vec3(.22, .16, .15), v_t) * (.55 + .6 * abs(dot(n.xy, L.xy)));
    vec3 glass = mix(vec3(.03, .05, .1), mix(vec3(1., .8, .45), vec3(.5, .9, 1.), step(.93, r)), step(.6, r));
    float fade = clamp(1. - fwidth(u) * 1.8, 0., 1.);
    c = mix(wall + vec3(.25, .2, .12) * .3, mix(wall, glass, win), fade);
    c *= .7 + .3 * smoothstep(0., 6., v_p.z);
  }
  o = vec4(c, 1.);
}`;
FX.loadCity = async (m, ll, url) => {
  try {
    const res = await fetch(url); if (!res.ok) return false;
    const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)).replace(/\0+$/, ""));
    const pad = b => b + (4 - b % 4) % 4; let off = 4 + n;
    const parts = [];
    for (const c of meta.chunks) for (const [nv, ni, wall] of [[c.rv, c.ri, 0], [c.wv, c.wi, 1]]) {
      const v = new Int16Array(buf, off, nv * 3); off += pad(nv * 6);
      const t = new Uint8Array(buf, off, nv); off += pad(nv);
      const i = new Uint32Array(buf, off, ni); off += ni * 4;
      parts.push({ o: c.o, v, t, i, wall });
    }
    let prog, uM, uWall; const M = new Float32Array(16);
    const first = m.getStyle().layers.find(l => l.type === "symbol");
    m.addLayer({
      id: "city", type: "custom", renderingMode: "3d",
      onAdd(_, gl) {
        if (!(gl instanceof WebGL2RenderingContext)) return;
        const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
        prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
        gl.bindAttribLocation(prog, 0, "a_pos"); gl.bindAttribLocation(prog, 1, "a_tint"); gl.linkProgram(prog);
        uM = gl.getUniformLocation(prog, "u_m"); uWall = gl.getUniformLocation(prog, "u_wall");
        for (const p of parts) {
          p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, p.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, p.t, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_BYTE, false, 0, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.i, gl.STATIC_DRAW);
          const mc = maplibregl.MercatorCoordinate.fromLngLat(ll({ x: p.o[0], y: p.o[1] }), 0); p.mx = mc.x; p.my = mc.y; p.s = mc.meterInMercatorCoordinateUnits() * .1;
        }
        gl.bindVertexArray(null);
      },
      render(gl, args) {
        if (!prog || !FX.city || m.getZoom() < 13.5) return;
        const a = (args && args.defaultProjectionData && args.defaultProjectionData.mainMatrix) || (args && args.modelViewProjectionMatrix) || args;
        gl.useProgram(prog); gl.disable(gl.CULL_FACE);
        for (const p of parts) {
          for (let r = 0; r < 4; r++) { M[r] = a[r] * p.s; M[4 + r] = -a[4 + r] * p.s; M[8 + r] = a[8 + r] * p.s; M[12 + r] = a[r] * p.mx + a[4 + r] * p.my + a[12 + r]; }
          gl.uniformMatrix4fv(uM, false, M); gl.uniform1f(uWall, p.wall);
          gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.i.length, gl.UNSIGNED_INT, 0);
        }
        gl.bindVertexArray(null);
      }
    }, first && first.id);
    m.triggerRepaint();
    return true;
  } catch (e) { console.error("Stad uit:", e); return false; }
};

FX.focus = (x, y) => { focus.x = x; focus.y = y; };

/* ---------- tekenen ---------- */
function resize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, bloom ? 1.5 : 1.25);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h);
  renderer2.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer2.setSize(w, h, false);
}
function draw(args) {
  const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000 || 0); lastT = now; clock += dt;
  // prestaties bewaken: op trage telefoons gaat bloom uit
  if (bloom && dt > 0) { frames++; if (dt > .034) slow++; if (frames >= 120) { if (slow > 70) { bloom = false; resize(); } frames = slow = 0; } }

  const m = (args && args.defaultProjectionData && args.defaultProjectionData.mainMatrix) || (args && args.modelViewProjectionMatrix) || args;
  const mc = maplibregl.MercatorCoordinate.fromLngLat(toLL(focus), 0), s = mc.meterInMercatorCoordinateUnits();
  L.makeTranslation(mc.x, mc.y, 0).scale(S.set(s, -s, s));
  camera.projectionMatrix.fromArray(m).multiply(L);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  world.position.set(-focus.x, -focus.y, 0); world2.position.copy(world.position);
  qz.setFromAxisAngle(Z, -map.getBearing() * Math.PI / 180); qx.setFromAxisAngle(X, map.getPitch() * Math.PI / 180);
  bill.copy(qz).multiply(qx);

  for (const r of riders.values()) {
    if (r.vh == null) r.vh = r.h;
    const d = ((r.h - r.vh + 540) % 360) - 180; r.vh += d * Math.min(1, dt * 9); r.lean += (Math.max(-1, Math.min(1, d / 40)) - r.lean) * Math.min(1, dt * 8);
    r.g.position.set(r.x, r.y, 0); r.g.rotation.set(0, r.lean * .5, -r.vh * Math.PI / 180, "ZYX");
    r.g2.position.copy(r.g.position); r.g2.rotation.copy(r.g.rotation);
    r.flame.visible = r.boost && !r.siren && r.kind !== "bus";
    r.lamp.visible = r.siren;
    if (r.siren) { const blue = (clock * 3.2) % 1 < .5, c = blue ? 0x2a6bff : 0xff2233; r.lamp.material.color.setHex(c); r.halo.material.color.setHex(c); r.halo.material.opacity = .7; r.halo.scale.setScalar(2.4); if (r.bar) r.bar.material.color.setHex(blue ? 0x4f8dff : 0xff3344); }
    else { r.halo.material.color.copy(r.base); r.halo.material.opacity = r.kind === "civ" && !r.chev ? .1 : .3; r.halo.scale.setScalar(1); if (r.bar) r.bar.material.color.setHex(POLICE_BLUE); }
    r.flame.scale.setScalar(.8 + Math.random() * .5);
    if (r.pack && r.kind === "civ") r.pack.visible = r.carry;
    if (r.chev) r.chev.position.z = 16.5 + Math.sin(clock * 4) * .9;
    r.pts.unshift([r.x, r.y]); if (r.pts.length > 28) r.pts.pop();
    const a = r.trail.geometry.attributes.position, hr = r.vh * Math.PI / 180, px = Math.cos(hr), py = -Math.sin(hr), w = r.boost ? 4 : 2.2;
    for (let i = 0; i < 28; i++) { const p = r.pts[Math.min(i, r.pts.length - 1)]; a.setXYZ(i * 2, p[0] - px * w, p[1] - py * w, .6); a.setXYZ(i * 2 + 1, p[0] + px * w, p[1] + py * w, .6); }
    a.needsUpdate = true;
  }
  if ((poiT -= dt) <= 0) { poiT = .4; assignIcons(); }
  for (const ic of icons) if (ic.g.visible) { ic.plane.quaternion.copy(bill); ic.plane.position.z = 25 + Math.sin(clock * 2 + ic.phase) * 1.5; ic.ring.rotation.z = clock; }
  for (const b of beams) if (b.g.visible) {
    b.icon.quaternion.copy(bill); b.icon.position.z = 52 + Math.sin(clock * 3) * 4;
    b.rings.forEach((r, i) => { const f = (clock * .7 + i / 3) % 1; r.scale.setScalar(.4 + f * 2.4); r.material.opacity = .8 * (1 - f); });
    b.col.material.opacity = .22 + .1 * Math.sin(clock * 5);
  }
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i], a = b.p.geometry.attributes.position; b.life -= dt * 1.3;
    for (let k = 0; k < b.vel.length; k++) { const v = b.vel[k]; v[2] -= 130 * dt; a.setXYZ(k, a.getX(k) + v[0] * dt, a.getY(k) + v[1] * dt, Math.max(.5, a.getZ(k) + v[2] * dt)); }
    a.needsUpdate = true; b.p.material.opacity = Math.max(0, b.life);
    if (b.life <= 0) { world.remove(b.p); b.p.geometry.dispose(); bursts.splice(i, 1); }
  }
  if (bloom) composer.render(); else renderer.render(scene, camera);
  renderer2.render(scene2, camera);
}

FX.init = (m, ll) => {
  try {
    map = m; toLL = ll;
    const canvas = document.getElementById("fx");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 1);
    scene = new THREE.Scene(); camera = new THREE.Camera(); world = new THREE.Group(); scene.add(world);
    const canvas2 = document.getElementById("fx2");
    renderer2 = new THREE.WebGLRenderer({ canvas: canvas2, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer2.setClearColor(0x000000, 0);
    scene2 = new THREE.Scene(); world2 = new THREE.Group(); scene2.add(world2);
    scene2.add(new THREE.HemisphereLight(0xffffff, 0x8a8fa8, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-.45, -.55, .8); scene2.add(sun);
    composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .75, .55, .12)); composer.addPass(new OutputPass());
    resize(); addEventListener("resize", resize);
    map.addLayer({ id: "fx", type: "custom", renderingMode: "3d", render(gl, args) { try { draw(args); } catch (e) { console.error(e); } } });
    FX.ok = true; canvas.hidden = false; canvas2.hidden = false;
  } catch (e) { console.error("FX uit:", e); FX.ok = false; }
  return FX.ok;
};
window.FX = FX;
window.dispatchEvent(new Event("fxready"));
