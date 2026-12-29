import * as THREE from "three";
import { Font, FontLoader, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { T, focusAt, ss } from "./timeline";

const CARDS = 40; // nombre visé de cartes : chaque projet est répété pour s'en approcher
const R = 4.2;
const FOV_TUNNEL = 60;
const BLUE = new THREE.Color("#1637E8");
const BLUE2 = new THREE.Color("#0E28C4");
const ORANGE = new THREE.Color("#FF5A12");
const ORANGE2 = new THREE.Color("#FF7424");
const CLAIR = new THREE.Color("#F1F4FF");
const INK = new THREE.Color("#070C3D");
const INK2 = new THREE.Color("#0B1354");

const cardVert = /* glsl */ `
uniform vec2 uSize; uniform float uCurve, uVel, uTime;
varying vec2 vUv; varying float vDepth;
void main(){
  vUv = uv; vec3 p = position; vec2 q = p.xy * uSize;
  p.z += -q.x*q.x*uCurve + sin(q.x*2.2 + q.y*1.6 + uTime*3.)*uVel*.22;
  vec4 mv = modelViewMatrix * vec4(p,1.);
  vDepth = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const cardFrag = /* glsl */ `
uniform sampler2D uMap; uniform vec2 uSize, uRes, uCenter; uniform vec3 uFogA, uFogB; uniform vec4 uMask; uniform float uNear, uFar, uHover, uAlpha, uWipe, uFree;
varying vec2 vUv; varying float vDepth;
void main(){
  vec2 uv = vUv; if(!gl_FrontFacing) uv.x = 1.-uv.x;
  vec2 q = (vUv-.5)*uSize; float rad = .12, bd = .05;
  vec2 d = abs(q)-uSize*.5+rad;
  float sd = length(max(d,0.))+min(max(d.x,d.y),0.)-rad;
  float aa = fwidth(sd);
  float a = 1.-smoothstep(-aa,0.,sd);
  // les cartes se dissolvent là où il y a du texte (gauche, droite, bas, haut)
  vec2 sc = gl_FragCoord.xy/uRes;
  float mk = smoothstep(uMask.x-.12,uMask.x,sc.x)*(1.-smoothstep(uMask.y,uMask.y+.1,sc.x))
           * smoothstep(uMask.z-.08,uMask.z,sc.y)*(1.-smoothstep(uMask.w,uMask.w+.06,sc.y));
  a *= mix(mk,1.,uFree);
  if(a < .02) discard;
  float wr = length((sc-.5)*vec2(uRes.x/uRes.y,1.)-uCenter);
  vec3 uFog = mix(uFogA,uFogB,1.-smoothstep(uWipe-.02,uWipe,wr));
  vec2 iuv = (uv-.5)*(uSize/(uSize-bd*2.))/(1.+uHover*.05)+.5;
  vec3 c = texture2D(uMap, clamp(iuv,0.,1.), -.75).rgb; // biais négatif : petits textes plus nets
  c = mix(c, vec3(.9,.92,1.), smoothstep(-bd-aa,-bd,sd));
  if(!gl_FrontFacing) c = mix(c, uFog, .45);
  c = mix(c, uFog, smoothstep(uNear,uFar,vDepth)*.94);
  gl_FragColor = vec4(c, a*uAlpha);
}`;
/** Portrait : couleurs de la photo intactes, seul le bas se dissout sous le texte. */
const portraitFrag = /* glsl */ `
uniform sampler2D uMap; uniform vec2 uRes; uniform vec4 uMask; varying vec2 vUv;
void main(){
  vec4 c = texture2D(uMap, vUv); vec2 sc = gl_FragCoord.xy/uRes;
  c.a *= smoothstep(uMask.z-.08,uMask.z,sc.y);
  if(c.a < .02) discard;
  gl_FragColor = c;
}`;
const portraitVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/** Pellicule de la page contact : ruban sombre perforé, même ondulation que `wave`. */
const filmVert = /* glsl */ `
uniform vec2 uSize; uniform float uTime; varying vec2 vP;
void main(){ vP = position.xy*uSize; vec3 p = vec3(vP,0.); p.y += sin(p.x*.42+uTime*.5)*.1; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const filmFrag = /* glsl */ `
uniform vec2 uSize; uniform float uShift; uniform vec3 uColor; varying vec2 vP;
void main(){
  float u = uSize.y, step_ = u*.115;
  vec2 q = vec2(mod(vP.x+uShift,step_)-step_*.5, abs(vP.y)-u*.445);
  vec2 d = abs(q)-vec2(u*.033,u*.026)+u*.012;
  float sd = length(max(d,0.))+min(max(d.x,d.y),0.)-u*.012, aa = fwidth(vP.y);
  float a = smoothstep(-aa*.5,aa*.5,sd);
  if(a < .02) discard;
  gl_FragColor = vec4(uColor,a);
}`;
const bgFrag = /* glsl */ `
uniform vec3 uA, uB, uA2, uB2; uniform float uWipe; uniform vec2 uCenter; uniform float uAspect, uTime, uTwist, uSpin, uAmount;
varying vec2 vUv;
void main(){
  vec2 p = (vUv-.5)*vec2(uAspect,1.)-uCenter; float r = length(p);
  float s = sin(atan(p.y,p.x)*7. + log(r+.03)*uTwist - uSpin);
  float w = fwidth(s)+.02;
  float band = smoothstep(-w,w,s) * smoothstep(.02,.35,r);
  vec3 c = mix(mix(uA,uB,band*uAmount), mix(uA2,uB2,band*uAmount), 1.-smoothstep(uWipe-.004,uWipe+.004,r));
  gl_FragColor = vec4(c,1.);
}`;
const postFrag = /* glsl */ `
uniform sampler2D tMap; uniform float uForce, uTime, uAspect, uVig, uClean; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 d = vUv-.5; float r2 = dot(d*vec2(uAspect,1.)/max(uAspect,1.),d*vec2(uAspect,1.)/max(uAspect,1.));
  float n = h(gl_FragCoord.xy+fract(uTime)*61.);
  float blur = uForce*.16*(.15+r2*3.); float ca = (.0012+r2*.006)*(1.-uClean)+uForce*.012;
  vec3 c = vec3(0.);
  for(int i=0;i<8;i++){
    float k = 1.-blur*((float(i)+n)/8.);
    c.r += texture2D(tMap,.5+d*k*(1.+ca)).r;
    c.g += texture2D(tMap,.5+d*k).g;
    c.b += texture2D(tMap,.5+d*k*(1.-ca)).b;
  }
  c = clamp(c/8.,0.,1.);
  c *= 1.-smoothstep(.12,.42,r2)*uVig*(1.-uClean);
  gl_FragColor = vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (n-.5)*mix(.035,.006,uClean);
}`;
const fsVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }`;

type Pose = { p: THREE.Vector3; q: THREE.Quaternion; s: number; c: number };
type Card = {
  i: number; project: number; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  w: number; h: number; hover: number; open: number;
  film: number; // place sur la pellicule, en hauteurs de photogramme
};
type Letter = { mesh: THREE.Mesh; base: THREE.Vector3; pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Vector3; rv: THREE.Vector3; seed: number };
type Word = { group: THREE.Group; letters: Letter[]; width: number; height: number };

export type SceneOptions = {
  canvas: HTMLCanvasElement;
  covers: { src: string; hd: string; ratio: number }[];
  portrait: string; title: string; final: string[]; words: string[];
  reduced: boolean;
  onHover: (project: number | null) => void;
};

/** Décode l'image hors du fil principal : l'animation ne se fige pas pendant le chargement. */
async function loadTexture(src: string, anisotropy: number) {
  const img = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" }).loadAsync(src);
  const t = new THREE.Texture(img);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
}
const newPose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1, c: 0 });
const damp = THREE.MathUtils.damp;

export class SpiralScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  private rt: THREE.WebGLRenderTarget;
  private postScene = new THREE.Scene();
  private postCam = new THREE.Camera();
  private bg!: THREE.ShaderMaterial;
  private post!: THREE.ShaderMaterial;
  private cards: Card[] = [];
  private portraitMesh!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private portraitRatio = 1;
  private hero!: Word; private end!: Word; private words: Word[] = [];
  private film!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private filmLen = 0;
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2(0, 0);
  private look = new THREE.Vector2(0, 0);
  private pointerOn = false;
  private hovered: Card | null = null;
  private opened: Card | null = null;
  private openMix = 0;
  private s = 0; private vel = 0; private spin = 0; private time = 0; private last = 0;
  private introAt = -1;
  private portrait = false; private camZ = 10; private fov = 40;
  private dpr = 1; private slow = 0; private frames = 0;
  private dead = false;
  private a = newPose(); private b = newPose();
  private m = new THREE.Matrix4(); private e = new THREE.Euler(); private v = new THREE.Vector3();
  private bgA = BLUE.clone(); private bgB = BLUE2.clone();
  private bgA2 = ORANGE.clone(); private bgB2 = ORANGE2.clone();
  private mask = new THREE.Vector4(-1, 2, -1, 2);
  private shared = { uFogA: { value: this.bgA }, uFogB: { value: this.bgA2 }, uMask: { value: this.mask }, uRes: { value: new THREE.Vector2(1, 1) }, uCenter: { value: new THREE.Vector2() }, uWipe: { value: -1 } };
  private env!: THREE.WebGLRenderTarget;

  constructor(private o: SceneOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance" });
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    // les mobiles coupent parfois le contexte WebGL : les reflets sont à recalculer
    o.canvas.addEventListener("webglcontextrestored", this.lightEnv);
    const key = new THREE.DirectionalLight("#ffffff", 2.9); key.position.set(-3, 6, 8);
    const rim = new THREE.DirectionalLight("#7f9bff", 2); rim.position.set(5, -4, -3);
    this.scene.add(key, rim);

    const fs = new THREE.PlaneGeometry(2, 2);
    this.bg = new THREE.ShaderMaterial({
      vertexShader: fsVert, fragmentShader: bgFrag, depthTest: false, depthWrite: false,
      uniforms: { uA: { value: this.bgA }, uB: { value: this.bgB }, uA2: { value: this.bgA2 }, uB2: { value: this.bgB2 }, uWipe: this.shared.uWipe, uCenter: this.shared.uCenter, uAspect: { value: 1 }, uTime: { value: 0 }, uTwist: { value: 3 }, uSpin: { value: 0 }, uAmount: { value: 1 } },
    });
    const bgMesh = new THREE.Mesh(fs, this.bg); bgMesh.frustumCulled = false; bgMesh.renderOrder = -10;
    this.scene.add(bgMesh);
    this.post = new THREE.ShaderMaterial({
      vertexShader: fsVert, fragmentShader: postFrag, depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: this.rt.texture }, uForce: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uVig: { value: 0.45 }, uClean: { value: 0 } },
    });
    const pMesh = new THREE.Mesh(fs, this.post); pMesh.frustumCulled = false;
    this.postScene.add(pMesh);
  }

  private lightEnv = () => {
    if (this.dead) return;
    const pm = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
    this.env?.dispose(); this.env = pm.fromScene(room);
    room.dispose(); pm.dispose();
    this.scene.environment = this.env.texture;
  };

  async load(onProgress: (n: number) => void) {
    let done = 0; const total = this.o.covers.length + 2;
    const tick = () => onProgress(++done / total);
    const loading = Promise.all([
      new FontLoader().loadAsync("/fonts/display.json").then((f) => (tick(), f)),
      ...[this.o.portrait, ...this.o.covers.map((c) => c.src)].map((src) => loadTexture(src, 8).then((t) => {
        if (!this.dead) this.renderer.initTexture(t); tick(); return t;
      })),
    ]) as Promise<[Font, THREE.Texture, ...THREE.Texture[]]>;
    this.lightEnv(); // pendant que les images arrivent
    const [font, face, ...tex] = await loading;
    if (this.dead) { [face, ...tex].forEach((t) => t.dispose()); return; }

    const geo = new THREE.PlaneGeometry(1, 1, 20, 14);
    const n = this.o.covers.length * Math.max(1, Math.round(CARDS / this.o.covers.length));
    for (let i = 0; i < n; i++) {
      const project = i % this.o.covers.length; const ratio = this.o.covers[project].ratio;
      const w = Math.min(2.3, Math.sqrt(3.5 * ratio)), h = w / ratio;
      const mat = new THREE.ShaderMaterial({
        vertexShader: cardVert, fragmentShader: cardFrag, side: THREE.DoubleSide, transparent: true, forceSinglePass: true,
        uniforms: { uMap: { value: tex[project] }, uSize: { value: new THREE.Vector2(w, h) }, uCurve: { value: 0 }, uVel: { value: 0 }, uTime: { value: 0 }, ...this.shared, uFree: { value: 0 }, uNear: { value: 9 }, uFar: { value: 26 }, uHover: { value: 0 }, uAlpha: { value: 1 } },
      });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.cards.push({ i, project, mesh, w, h, hover: 0, open: 0, film: this.filmLen + ratio / 2 });
      this.filmLen += ratio + 0.09;
      mesh.userData.card = this.cards[i];
    }
    this.film = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 120, 1), new THREE.ShaderMaterial({
      vertexShader: filmVert, fragmentShader: filmFrag, transparent: true, depthWrite: false,
      uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uShift: { value: 0 }, uColor: { value: INK } },
    }));
    this.film.frustumCulled = false; this.film.renderOrder = -1; this.film.visible = false; this.scene.add(this.film);
    const img = face.image as ImageBitmap; this.portraitRatio = img.width / img.height;
    this.portraitMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: portraitVert, fragmentShader: portraitFrag, transparent: true,
      uniforms: { uMap: { value: face }, uRes: this.shared.uRes, uMask: this.shared.uMask },
    }));
    this.portraitMesh.visible = false; this.scene.add(this.portraitMesh);
    this.hero = this.makeWord(font, [this.o.title.toUpperCase()], ORANGE);
    this.end = this.makeWord(font, innerWidth / innerHeight < 0.85 ? this.o.final : [this.o.final.join(" ")], BLUE);
    this.words = this.o.words.map((w, k) => this.makeWord(font, w.split("\n"), k < this.o.words.length / 2 ? ORANGE : BLUE));
    this.resize();
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  private glyphs = new Map<string, THREE.BufferGeometry>();
  /** Chaque lettre n'est gonflée qu'une fois, puis partagée entre les mots. */
  private glyph(font: Font, c: string, adv: number) {
    const known = this.glyphs.get(c); if (known) return known;
    let g: THREE.BufferGeometry = new TextGeometry(c, { font, size: 1, depth: 0.12, curveSegments: 7, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.035, bevelOffset: -0.012, bevelSegments: 5 });
    g = toCreasedNormals(g, 0.75);
    // faces avant/arrière bien planes, sinon la triangulation se voit dans les reflets
    const P = g.attributes.position, Nn = g.attributes.normal;
    for (let t = 0; t < P.count; t += 3) {
      const z = P.getZ(t);
      if (Math.abs(z - P.getZ(t + 1)) < 1e-5 && Math.abs(z - P.getZ(t + 2)) < 1e-5)
        for (let q = 0; q < 3; q++) Nn.setXYZ(t + q, 0, 0, z > 0.06 ? 1 : -1);
    }
    g.translate(-adv / 2, -0.36, -0.06);
    this.glyphs.set(c, g); return g;
  }

  private makeWord(font: Font, lines: string[], color: THREE.Color): Word {
    const group = new THREE.Group(); const letters: Letter[] = [];
    const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.2, specularIntensity: 0.4 });
    const data = font.data as FontData; const k = 1 / data.resolution;
    const lh = 0.98; let width = 0;
    lines.forEach((line, li) => {
      const adv = [...line].map((c) => (data.glyphs[c] ?? data.glyphs["?"]).ha * k + 0.045);
      const tot = adv.reduce((x, y) => x + y, 0); width = Math.max(width, tot);
      let x = -tot / 2;
      [...line].forEach((c, ci) => {
        if (c !== " ") {
          const g = this.glyph(font, c, adv[ci]);
          const mesh = new THREE.Mesh(g, mat);
          const base = new THREE.Vector3(x + adv[ci] / 2, ((lines.length - 1) / 2 - li) * lh, 0);
          group.add(mesh);
          letters.push({ mesh, base, pos: base.clone(), vel: new THREE.Vector3(), rot: new THREE.Vector3(), rv: new THREE.Vector3(), seed: ci * 1.7 + li * 3.1 });
        }
        x += adv[ci];
      });
    });
    group.visible = false; this.scene.add(group);
    return { group, letters, width, height: lines.length * lh };
  }

  resize() {
    const w = innerWidth, h = this.o.canvas.clientHeight || innerHeight, asp = w / h;
    this.portrait = asp < 0.85;
    this.camZ = this.portrait ? 14 : 10; this.fov = this.portrait ? 50 : 40;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.rt.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr));
    this.shared.uRes.value.set(this.rt.width, this.rt.height);
    this.camera.aspect = asp; this.bg.uniforms.uAspect.value = asp; this.post.uniforms.uAspect.value = asp;
  }
  /** largeur / hauteur visibles à une distance donnée */
  private view(d: number, fov = this.fov) {
    const h = 2 * d * Math.tan((fov * Math.PI) / 360); return { w: h * this.camera.aspect, h };
  }

  setScroll(s: number) { this.s = s; }
  setPointer(x: number, y: number, on: boolean) { this.pointer.set(x, y); this.pointerOn = on; }
  play() { this.introAt = this.time; }
  /** À l'ouverture d'une fiche, la carte passe en haute définition. */
  private loadHd(card: Card) {
    const u = card.mesh.material.uniforms.uMap, light = u.value as THREE.Texture;
    loadTexture(this.o.covers[card.project].hd, 16).then((t) => {
      if (this.dead || this.opened !== card) { t.dispose(); return; }
      this.dropHd(); u.value = t;
      this.hd = () => { u.value = light; t.dispose(); };
    }, () => {}); // en cas d'échec réseau, la carte garde sa version légère
  }
  private hd: (() => void) | null = null;
  private dropHd() { this.hd?.(); this.hd = null; }
  open(project: number | null) {
    this.dropHd();
    if (project === null) { this.opened = null; return; }
    // la carte la plus proche de la caméra parmi les copies du projet
    this.opened = this.cards.filter((c) => c.project === project)
      .sort((x, y) => y.mesh.position.z - x.mesh.position.z)[0] ?? null;
    if (this.opened) this.loadHd(this.opened);
  }
  private hidden(x: number, y: number) {
    const u = x / 2 + 0.5, v = y / 2 + 0.5, m = this.mask;
    return u < m.x - 0.06 || u > m.y + 0.05 || v < m.z - 0.04 || v > m.w + 0.03;
  }
  pick(x: number, y: number): number | null {
    if (this.hidden(x, y)) return null;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    return this.firstCard()?.project ?? null;
  }
  /** Première carte sous le rayon, sauf si le portrait est devant. */
  private firstCard(): Card | null {
    const pm = this.portraitMesh;
    const hits = this.ray.intersectObjects<THREE.Mesh>(pm.visible ? [...this.cards.map((c) => c.mesh), pm] : this.cards.map((c) => c.mesh), false);
    for (const h of hits) {
      if (h.object !== pm) return h.object.userData.card as Card;
      if (h.uv && Math.abs(h.uv.x - 0.5) < (h.uv.y > 0.66 ? 0.16 : 0.38)) return null;
    }
    return null;
  }

  /** Contact : titre et pellicule, en hauteurs d'écran depuis le centre (k : taille des lettres, h : hauteur des photogrammes). */
  private fin() {
    const asp = this.camera.aspect;
    return this.portrait ? { y: 0.115, k: 0.076, w: asp * 0.86, film: 0.295, h: 0.095 } : { y: 0.025, k: 0.21, w: asp * 0.88, film: 0.275, h: 0.175 };
  }
  private wave(x: number) { return Math.sin(x * 0.42 + (this.o.reduced ? 0 : this.time * 0.5)) * 0.1; }


  /** Les cinq formations de la spirale. */
  private pose(kind: number, rel: number, out: Pose, card: Card) {
    const N = this.cards.length, k = rel + N / 2, kr = (k / N) * 36, { p, q } = out;
    if (kind === 0) { // galaxie inclinée autour du titre
      const a = k * 0.62 + this.spin, r = (this.portrait ? 3 : 4.6) + kr * 0.1;
      p.set(Math.sin(a) * r, Math.sin(k * 1.3 + this.time * 0.8) * 0.14, Math.cos(a) * r);
      const tilt = this.portrait ? 0.72 : 0.27;
      q.setFromEuler(this.e.set(0, a, 0));
      this.e.set(tilt, 0, this.portrait ? -0.1 : -0.13); const g = new THREE.Quaternion().setFromEuler(this.e);
      p.applyQuaternion(g); q.premultiply(g);
      p.z -= 2; out.s = 0.7 + kr * 0.008; out.c = 0.07;
    } else if (kind === 1) { // colonne en hélice
      const a = rel * 0.7;
      p.set(Math.sin(a) * R, -rel * 0.34, Math.cos(a) * R);
      q.setFromEuler(this.e.set(0, a, 0));
      const f = Math.exp(-rel * rel * 2.4);
      p.z += f * (this.portrait ? 2.2 : 0.7); out.s = 0.98 + f * 0.27; out.c = 0.12 * (1 - f * 0.8);
      p.x += this.portrait ? 0 : Math.min(2.1, this.view(5).w * 0.27); p.y += this.portrait ? 1.3 : 0;
    } else if (kind === 2) { // tunnel
      const a = rel * 0.72 + this.spin * 1.3, r = this.portrait ? 3.4 : 4.9;
      p.set(Math.cos(a) * r, Math.sin(a) * r, this.camZ - 1 - k * 1.25);
      this.m.lookAt(this.v.set(0, 0, p.z + 3.4), p, new THREE.Vector3(0, 1, 0));
      q.setFromRotationMatrix(this.m); out.s = 0.95; out.c = -0.09;
    } else if (kind === 4) { // pellicule qui défile sous le menu
      const F = this.fin(), H = this.view(this.camZ).h, h = F.h * H, L = this.filmLen * h;
      const x = THREE.MathUtils.euclideanModulo(card.film * h - this.spin * 4, L) - L / 2;
      p.set(x, F.film * H + this.wave(x), 0.03);
      q.setFromEuler(this.e.set(0, 0, (this.wave(x + 0.1) - this.wave(x - 0.1)) * 5)); out.s = h / card.h; out.c = 0;
    } else { // tornade penchée autour du portrait : devant elle passe bas, derrière elle passe haut
      const u = k / N, a = rel * 0.58 + this.spin * 2.2, r = 2.3 + u * 0.9;
      p.set(Math.sin(a) * r + 0, (u - 0.5) * 2.1, Math.cos(a) * r);
      p.y -= p.z * 0.62;
      q.setFromEuler(this.e.set(0, a, 0.08)); out.s = 0.32 + u * 0.12; out.c = 0.2;
      if (this.portrait) { p.multiplyScalar(0.72); p.y += 2.7; out.s *= 0.72; } else p.x += this.portraitX();
    }
  }

  private portraitX() { return Math.min(3.4, this.view(10).w * 0.27); }
  /** Le portrait monte du bas de l'écran quand la tornade se forme, et repart avec elle. */
  private updatePortrait(g: number, om: number) {
    const m = this.portraitMesh, a = ss(2.45, 2.95, g) * (1 - ss(3.05, 3.5, g)) * (1 - om);
    m.visible = a > 0.002; if (!m.visible) return;
    const v = this.view(this.camZ), P = this.portrait;
    const h = P ? v.h * 0.52 : Math.min(v.h * 0.86, (v.w * 0.46) / this.portraitRatio);
    const y = P ? v.h * 0.41 - h / 2 : -v.h / 2 + h / 2 - 0.12;
    m.scale.set(h * this.portraitRatio, h, 1);
    m.position.set(P ? 0 : this.portraitX(), y - (1 - a) * h * 1.15, 0);
    m.rotation.set(0, this.look.x * 0.12, (1 - a) * 0.35);
  }

  private formation(s: number) {
    return ss(0.2, T.ride - 0.1, s) + ss(T.rideEnd - 0.05, T.tunnel + 0.1, s) + ss(T.tunnelEnd - 0.2, T.about, s) + ss(T.aboutEnd, T.end - 0.1, s);
  }

  private spring(l: Letter, tp: THREE.Vector3, rx: number, ry: number, rz: number, dt: number) {
    const K = 90, D = 9.5;
    l.vel.x += ((tp.x - l.pos.x) * K - l.vel.x * D) * dt;
    l.vel.y += ((tp.y - l.pos.y) * K - l.vel.y * D) * dt;
    l.vel.z += ((tp.z - l.pos.z) * K - l.vel.z * D) * dt;
    l.pos.addScaledVector(l.vel, dt);
    l.rv.x += ((rx - l.rot.x) * K - l.rv.x * D) * dt;
    l.rv.y += ((ry - l.rot.y) * K - l.rv.y * D) * dt;
    l.rv.z += ((rz - l.rot.z) * K - l.rv.z * D) * dt;
    l.rot.addScaledVector(l.rv, dt);
    l.mesh.position.copy(l.pos); l.mesh.rotation.set(l.rot.x, l.rot.y, l.rot.z);
    const sq = THREE.MathUtils.clamp(l.vel.y * 0.03, -0.25, 0.25); // squash & stretch
    l.mesh.scale.set(1 - sq * 0.6, 1 + sq, 1);
  }

  private updateBig(word: Word, away: number, dir: number, dt: number, spot?: { y: number; k: number; w: number }) {
    const g = word.group; g.visible = away < 0.995;
    if (!g.visible) return;
    const v = this.view(this.camZ);
    const k = spot ? Math.min(spot.k, spot.w / word.width) * v.h : Math.min((v.w * (this.portrait ? 0.9 : 0.62)) / word.width, (v.h * 0.42) / word.height);
    g.scale.setScalar(k);
    if (spot) { g.position.set(0, spot.y * v.h, 0.3); g.rotation.x = 0.2; } // incliné pour éviter un reflet blanc
    const px = ((this.pointer.x * v.w) / 2 - g.position.x) / k, py = ((this.pointer.y * v.h) / 2 - g.position.y) / k;
    const live = this.pointerOn && !this.o.reduced ? 1 : 0;
    const tp = this.v;
    word.letters.forEach((l, j) => {
      const side = l.base.x / (word.width / 2 || 1);
      const d2 = (l.base.x - px) ** 2 + (l.base.y - py) ** 2, push = Math.exp(-d2 * 2.2) * live;
      const t = this.o.reduced ? 0 : this.time * 1.5 + l.seed;
      const e = ss(j * 0.05, 0.6 + j * 0.05, away);
      tp.set(l.base.x + side * e * 3.2, l.base.y + Math.sin(t) * 0.035 + e * dir * (3.2 + Math.sin(l.seed * 9)), push * 0.5 + e * 2.4);
      this.spring(l, tp, (l.base.y - py) * push * 0.9 + e * 2.2 * dir, (px - l.base.x) * push * -1.2 + this.look.x * 0.25 + e * side * 2, Math.sin(t * 0.8) * 0.05 + e * side * -1.6, dt);
    });
  }

  frame(now: number) {
    if (this.dead || !this.cards.length) return;
    const raw = this.last ? (now - this.last) / 1000 : 0.016; this.last = now;
    const dt = Math.min(raw, 1 / 30);
    this.time += dt;
    const { s, time } = this; const reduced = this.o.reduced;

    // qualité adaptative : on baisse la résolution si la machine peine
    if (this.introAt >= 0 && raw < 0.25) {
      this.slow += raw; if (++this.frames === 50) {
        if (this.slow / 50 > 0.026 && this.dpr > 0.75) { this.dpr = Math.max(0.75, this.dpr * 0.8); this.resize(); }
        this.slow = 0; this.frames = 0;
      }
    }

    const f = focusAt(s), g = this.formation(s);
    const prev = this.userF ?? f; this.userF = f;
    const speed = dt > 0 ? (f - prev) / dt : 0;
    this.vel = damp(this.vel, reduced ? 0 : THREE.MathUtils.clamp(speed * 0.16, -1, 1), 6, dt);
    if (!reduced) this.spin += dt * (0.1 + Math.abs(this.vel) * 0.7);
    const inTunnel = ss(T.rideEnd, T.tunnel, s) * (1 - ss(T.tunnelEnd - 0.2, T.about - 0.2, s));
    const intro = this.introAt < 0 ? 0 : reduced ? 1 : Math.min(1, (time - this.introAt) / 2.4);
    this.openMix = damp(this.openMix, this.opened ? 1 : 0, 5, dt);
    const om = this.openMix;

    // caméra
    this.look.x = damp(this.look.x, reduced ? 0 : this.pointer.x, 4, dt);
    this.look.y = damp(this.look.y, reduced ? 0 : this.pointer.y, 4, dt);
    const io = 1 - Math.pow(1 - intro, 4);
    const calm = 1 - om;
    this.camera.fov = THREE.MathUtils.lerp(this.fov, FOV_TUNNEL, inTunnel) + (1 - io) * 45;
    this.camera.position.set(this.look.x * 0.7 * calm, this.look.y * 0.5 * calm, this.camZ);
    this.camera.lookAt(0, 0, 0);
    this.camera.rotateZ((this.vel * 0.06 + Math.sin(time * 0.35) * 0.05 * inTunnel * (reduced ? 0 : 1)) * calm + (1 - io) * -0.9);
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();

    // survol
    let hov: Card | null = null;
    if (this.pointerOn && !this.opened && intro >= 1 && this.frames % 2 === 0) {
      this.ray.setFromCamera(this.pointer, this.camera);
      hov = this.hidden(this.pointer.x, this.pointer.y) ? null : this.firstCard();
    } else if (this.pointerOn && !this.opened) hov = this.hovered;
    if (hov !== this.hovered) { this.hovered = hov; this.o.onHover(hov ? hov.project : null); }

    // couleurs
    const mid = (T.tunnel + T.tunnelEnd) / 2;
    // l'orange s'ouvre en iris depuis le fond du tunnel
    const F = this.fin(), close = ss(T.aboutEnd + 0.05, T.end - 0.2, s), last = s > T.about;
    const open = -0.05 + Math.pow(ss(mid - 0.35, mid + 0.25, s), 1.6) * (1.3 + this.camera.aspect);
    // puis il se referme sur un écran clair et uni
    this.shared.uWipe.value = THREE.MathUtils.lerp(open, -0.05, 1 - Math.pow(1 - close, 2));
    this.bgA.copy(last ? CLAIR : BLUE).lerp(INK, om); this.bgB.copy(last ? CLAIR : BLUE2).lerp(last ? INK : INK2, om);
    const fu = this.film.material.uniforms, H = this.view(this.camZ).h, roll = ss(0.45, 1, close) * (1 - om);
    this.film.visible = roll > 0.01; this.film.position.set(0, F.film * H, 0); this.film.scale.y = roll;
    fu.uSize.value.set(H * this.camera.aspect * 1.3, F.h * H * 1.36); fu.uTime.value = reduced ? 0 : time; fu.uShift.value = this.spin * 4;
    this.bgA2.copy(ORANGE).lerp(INK, om); this.bgB2.copy(ORANGE2).lerp(INK2, om);
    const bu = this.bg.uniforms;
    bu.uSpin.value = this.spin * 2.2; bu.uTwist.value = 3 + inTunnel * 5 + this.vel * 1.5;
    const rideW = Math.max(0, 1 - Math.abs(g - 1)) * (this.portrait ? 0 : 1);
    // zones de texte à dégager selon le plan
    const wHero = Math.max(0, 1 - g * 2), wEnd = Math.max(0, g * 2 - 7), wRide = Math.max(0, 1 - Math.abs(g - 1) * 1.6), wAbout = Math.max(0, 1 - Math.abs(g - 3) * 1.6);
    const P = this.portrait, bars = Math.max(wRide, inTunnel, wEnd);
    this.mask.set(
      P ? -1 : -0.05 + Math.max(wRide * 0.53, wAbout * 0.63),
      P ? 2 : 1.1 - om * 0.62,
      -0.05 + Math.max(wHero * (P ? 0.3 : 0.24), P ? wRide * 0.47 : 0, P ? wAbout * 0.65 : 0),
      1.1 - (1 - bars) * 0.24,
    );
    if (P) this.mask.z = Math.max(this.mask.z, om * 0.6);
    this.shared.uCenter.value.set(rideW * 0.32 - this.look.x * 0.04, -this.look.y * 0.04);

    // cartes
    const N = this.cards.length, k0 = Math.min(3, Math.floor(g)), fr = g - k0;
    for (const c of this.cards) {
      const rel = THREE.MathUtils.euclideanModulo(c.i - f + N / 2, N) - N / 2;
      const { a, b } = this; this.pose(k0, rel, a, c);
      if (fr > 0) {
        const st = ((rel + N / 2) / N) * 0.4, m = ss(st, st + 0.6, fr);
        this.pose(k0 + 1, rel, b, c);
        a.p.lerp(b.p, m); a.q.slerp(b.q, m); a.s += (b.s - a.s) * m; a.c += (b.c - a.c) * m;
        a.p.z += Math.sin(m * Math.PI) * 1.1; // petit bond pendant la métamorphose
      }
      const edge = ss(N / 2, N / 2 - 1.5, Math.abs(rel));
      a.s *= (k0 === 3 ? Math.max(edge, fr) : edge) || 0.0001;
      if (intro < 1) {
        const st = (c.i / N) * 0.45, m = 1 - Math.pow(1 - THREE.MathUtils.clamp((intro - st) / 0.55, 0, 1), 3);
        a.p.multiplyScalar(m); a.s *= m || 0.0001;
        a.q.multiply(new THREE.Quaternion().setFromAxisAngle(this.v.set(0, 0, 1), (1 - m) * 5));
      }
      c.hover = damp(c.hover, c === this.hovered ? 1 : 0, 10, dt);
      a.s *= 1 + c.hover * 0.1;
      c.open = damp(c.open, c === this.opened ? 1 : 0, 5.5, dt);
      if (om > 0.001) {
        const away = om * (1 - c.open);
        a.p.x *= 1 + away * 1.5; a.p.y *= 1 + away * 1.5; a.p.z -= away * 9;
      }
      if (c.open > 0.001) {
        const d = 6, v = this.view(d);
        const boxW = this.portrait ? v.w * 0.7 : v.w * 0.36, boxH = this.portrait ? v.h * 0.3 : v.h * 0.72;
        b.s = Math.min(boxW / c.w, boxH / c.h);
        b.p.set(this.portrait ? 0 : -v.w * 0.24, this.portrait ? v.h * 0.215 : 0, this.camZ - d);
        b.q.setFromEuler(this.e.set(-this.look.y * 0.22, this.look.x * 0.3 + (1 - c.open) * Math.PI * 1.2, 0));
        const m = c.open * c.open * (3 - 2 * c.open);
        a.p.lerp(b.p, m); a.q.slerp(b.q, m); a.s += (b.s - a.s) * m; a.c *= 1 - m;
      }
      c.mesh.position.copy(a.p); c.mesh.quaternion.copy(a.q); c.mesh.scale.set(c.w * a.s, c.h * a.s, a.s);
      c.mesh.updateMatrixWorld();
      const u = c.mesh.material.uniforms;
      u.uFree.value = ss(0.3, 0.9, c.open);
      u.uCurve.value = a.c; u.uVel.value = Math.min(1, Math.abs(this.vel)) * (1 - c.open) + c.hover * 0.12; u.uTime.value = time; u.uHover.value = c.hover;
      u.uNear.value = this.camZ - 2 + c.open * 50; u.uFar.value = this.camZ + 13 + c.open * 50;
      // ce qui frôle l'objectif s'efface au lieu de boucher la vue
      const near = this.v.copy(a.p).applyMatrix4(this.camera.matrixWorldInverse).z;
      u.uAlpha.value = ss(0.5, 2.2, -near);
      c.mesh.visible = u.uAlpha.value > 0.01;
    }

    this.updatePortrait(g, om);

    // titres 3D
    this.updateBig(this.hero, Math.max(ss(0.12, 1.05, s), 1 - ss(0.3, 0.75, intro)), 1, dt);
    this.updateBig(this.end, 1 - ss(T.aboutEnd + 0.25, T.end - 0.15, s), -1, dt, F);
    if (om > 0.02) { this.hero.group.scale.multiplyScalar(1 - om * 0.999); this.end.group.scale.multiplyScalar(1 - om * 0.999); }

    // mots traversés dans le tunnel
    const n = this.words.length, tt = ((s - T.tunnel) / (T.tunnelEnd - T.tunnel)) * n;
    this.words.forEach((w, k) => {
      const u = k + 1 - tt; const on = u > -0.05 && u < 1.12 && s > T.tunnel - 0.5 && om < 0.5;
      w.group.visible = on; if (!on) return;
      const d = u > 0.28 ? 7.5 + (u - 0.28) * 7 : (u / 0.28) * 7.5;
      const v = this.view(7.5, FOV_TUNNEL);
      w.group.scale.setScalar(((v.w * (this.portrait ? 0.8 : 0.52)) / w.width) * ss(1.12, 0.85, u));
      w.group.position.set(0, 0, this.camZ - d);
      w.group.rotation.set(this.look.y * -0.2, this.look.x * 0.3, (u - 0.5) * 0.12);
      w.letters.forEach((l, j) => {
        const wob = reduced ? 0 : 1;
        l.mesh.position.set(l.base.x, l.base.y + Math.sin(time * 2 + j * 0.8) * 0.06 * wob, 0);
        l.mesh.rotation.set(0, Math.sin(time * 1.4 + j) * 0.22 * wob, Math.sin(time * 1.8 + j * 1.3) * 0.06 * wob);
      });
    });

    const pu = this.post.uniforms;
    pu.uTime.value = reduced ? 0 : time;
    pu.uClean.value = Math.max(om, wRide, close); // ni grain ni aberration sur les réalisations
    const flip = Math.max(0, 1 - Math.abs(s - mid) / 0.3) * inTunnel;
    pu.uForce.value = reduced ? 0 : Math.min(1.6, Math.abs(this.vel) * 0.7 + inTunnel * 0.22 + flip * 0.7 + (1 - io) * 1.6);
    this.renderer.setRenderTarget(this.rt); this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null); this.renderer.render(this.postScene, this.postCam);
  }
  private userF?: number;

  dispose() {
    this.dead = true; this.dropHd();
    this.o.canvas.removeEventListener("webglcontextrestored", this.lightEnv);
    for (const sc of [this.scene, this.postScene]) sc.traverse((ob) => {
      const m = ob as THREE.Mesh; if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.ShaderMaterial; mat.uniforms?.uMap?.value?.dispose?.(); mat.dispose();
    });
    this.env?.dispose(); this.rt.dispose(); this.renderer.dispose();
  }
}
