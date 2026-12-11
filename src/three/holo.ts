// Hologram body viewer (ported from designs/b-hologram). An approximate mannequin, not anatomy: girth per region
// can be scaled from real tape measurements, but it never claims to show what the user's body looks like.
import * as THREE from 'three';

THREE.ColorManagement.enabled = false; // CSS hex in, same hex out

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const isDark = () => document.documentElement.dataset.theme !== 'light';

const VS = `varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0);
  vV = normalize(-mv.xyz); vY = (modelMatrix * vec4(position,1.0)).y; gl_Position = projectionMatrix * mv; }`;
const FS = `uniform vec3 uColor; uniform float uOpacity, uTime, uReveal;
varying vec3 vN; varying vec3 vV; varying float vY;
void main(){
  if (vY > uReveal) discard;
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  float lines = 0.5 + 0.5 * sin(vY * 150.0 - uTime * 3.0);
  float edge = smoothstep(0.07, 0.0, abs(vY - uReveal));
  float a = (0.07 + f * 0.9 + lines * 0.05 + edge * 0.9) * uOpacity;
  vec3 c = uColor * (0.55 + f * 0.75) + vec3(1.0) * edge * 0.3;
  gl_FragColor = vec4(c, min(a, 1.0));
}`;

export type Girth = Partial<Record<'chest' | 'waist' | 'hip' | 'thigh', number>>;
export type Part = 'chest' | 'waist' | 'belly' | 'arm' | 'foot';

export interface Anchor {
  el: HTMLElement;
  part: Part;
  dashed?: boolean;
}

interface Themed {
  m: THREE.Material & { color?: THREE.Color };
  role: string;
  shader?: boolean;
  base: number;
}

export interface HoloViewer {
  setAnchors(a: Anchor[]): void;
  dispose(): void;
}

/** Builds the viewer inside `stage` (which holds a canvas and an svg.leaders). Throws if WebGL is unavailable. */
export function createHoloViewer(stage: HTMLElement, opts: { girth?: Girth; autoSpin?: number } = {}): HoloViewer {
  const canvas = stage.querySelector('canvas')!;
  const svg = stage.querySelector<SVGSVGElement>('svg.leaders')!;
  const themed: Themed[] = [];
  const reduce = reduced();

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  let W = stage.clientWidth;
  let H = stage.clientHeight;
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 3.2, 8.5);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 40);
  camera.position.set(0, 1.25, 4.3);
  const look = new THREE.Vector3(0, 0.86, 0);
  camera.lookAt(look);
  const spin = new THREE.Group();
  scene.add(spin);

  const holo = (role: string, opacity: number) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: opacity }, uTime: { value: 0 }, uReveal: { value: 9 } },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
    });
    themed.push({ m, role, shader: true, base: opacity });
    return m;
  };
  const basic = <T extends THREE.Material>(role: string, m: T, base: number) => {
    themed.push({ m: m as unknown as Themed['m'], role, base });
    return m;
  };

  // floor: grid receding into fog, a pad under the feet
  const grid = new THREE.GridHelper(14, 56);
  const gm = grid.material as THREE.LineBasicMaterial;
  Object.assign(gm, { vertexColors: false, transparent: true, opacity: 0.34, depthWrite: false });
  basic('--grid', gm, 0.34);
  scene.add(grid);
  const ring = (r0: number, r1: number, op: number) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r0, r1, 80),
      basic('--holo', new THREE.MeshBasicMaterial({ transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }), op),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.003;
    scene.add(m);
    return m;
  };
  ring(0.36, 0.38, 0.9);
  const pulse = ring(0.5, 0.505, 0.35);

  // body
  const mat = holo('--holo', 1);
  const wire = basic('--holo', new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.028, depthWrite: false, wireframe: true }), 0.028);
  const k = { chest: 1, waist: 1, hip: 1, thigh: 1, ...opts.girth };
  const root = new THREE.Group();
  spin.add(root);
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, pos: [number, number, number] = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    parent.add(m);
    m.add(new THREE.Mesh(geo, wire));
    return m;
  };
  const torso = new THREE.Group();
  torso.position.y = 0.9;
  root.add(torso);
  const prof = [
    [0, -0.08], [0.13 * k.hip, -0.065], [0.165 * k.hip, 0.03], [0.162 * k.waist, 0.12], [0.155 * k.waist, 0.22],
    [0.163 * k.chest, 0.32], [0.178 * k.chest, 0.42], [0.184, 0.49], [0.16, 0.545], [0.07, 0.585], [0, 0.6],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const tg = new THREE.LatheGeometry(prof, 44);
  tg.scale(1, 1, 0.64);
  add(torso, tg);
  add(torso, new THREE.CylinderGeometry(0.046, 0.054, 0.12, 20), [0, 0.62, 0.005]);
  add(torso, new THREE.SphereGeometry(0.1, 32, 24), [0, 0.76, 0.012]).scale.set(0.86, 1.1, 0.98);
  const arms = [-1, 1].map((side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.205, 0.5, 0);
    torso.add(sh);
    add(sh, new THREE.SphereGeometry(0.06, 20, 16));
    add(sh, new THREE.CapsuleGeometry(0.047, 0.2, 6, 16), [0, -0.14, 0]);
    const el = new THREE.Group();
    el.position.y = -0.28;
    sh.add(el);
    add(el, new THREE.CapsuleGeometry(0.038, 0.19, 6, 16), [0, -0.13, 0]);
    add(el, new THREE.SphereGeometry(0.043, 16, 12), [0, -0.28, 0]);
    sh.rotation.z = side * 0.12;
    return el;
  });
  const knees = [-1, 1].map((side) => {
    const hp = new THREE.Group();
    hp.position.set(side * 0.092, 0.88, 0);
    root.add(hp);
    add(hp, new THREE.CapsuleGeometry(0.078 * k.thigh, 0.3, 6, 18), [0, -0.2, 0]);
    const kn = new THREE.Group();
    kn.position.y = -0.42;
    hp.add(kn);
    add(kn, new THREE.CapsuleGeometry(0.055, 0.3, 6, 16), [0, -0.2, 0]);
    add(kn, new THREE.CapsuleGeometry(0.04, 0.12, 4, 12), [0, -0.41, 0.05]).rotation.x = Math.PI / 2;
    return kn;
  });

  // particles drifting up around the body
  const N = 110;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.283;
    const r = 0.25 + Math.random() * 0.5;
    pos.set([Math.cos(a) * r, Math.random() * 2, Math.sin(a) * r], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  spin.add(new THREE.Points(pg, basic('--holo', new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false }), 0.55)));

  const PARTS: Record<Part, [THREE.Object3D, THREE.Vector3]> = {
    chest: [torso, new THREE.Vector3(0, 0.42, 0.08)],
    waist: [torso, new THREE.Vector3(0, 0.18, 0.08)],
    belly: [torso, new THREE.Vector3(0, 0.3, 0.1)],
    arm: [arms[1], new THREE.Vector3(0, -0.05, 0)],
    foot: [knees[1], new THREE.Vector3(0, -0.38, 0.04)],
  };

  const applyTheme = () => {
    const dark = isDark();
    for (const t of themed) {
      const color = css(t.role);
      if (t.shader) {
        const sm = t.m as unknown as THREE.ShaderMaterial;
        sm.uniforms.uColor.value.set(color);
        sm.uniforms.uOpacity.value = t.base * (dark ? 1 : 1.3);
      } else t.m.color?.set(color);
      t.m.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
      t.m.needsUpdate = true;
    }
    (scene.fog as THREE.Fog).color.set(css('--fog'));
  };
  applyTheme();
  addEventListener('habito-theme', applyTheme);

  // leader lines from HUD labels to points on the body
  const NS = 'http://www.w3.org/2000/svg';
  let anchors: { a: Anchor; ln: SVGPolylineElement; c: SVGCircleElement }[] = [];
  const setAnchors = (list: Anchor[]) => {
    svg.replaceChildren();
    anchors = list.map((a) => {
      const ln = document.createElementNS(NS, 'polyline');
      const c = document.createElementNS(NS, 'circle');
      if (a.dashed) ln.setAttribute('class', 'd');
      c.setAttribute('r', '2.5');
      svg.append(ln, c);
      return { a, ln, c };
    });
  };
  const w = new THREE.Vector3();
  const drawAnchors = () => {
    for (const { a, ln, c } of anchors) {
      const [obj, p] = PARTS[a.part];
      obj.localToWorld(w.copy(p)).project(camera);
      const x = ((w.x + 1) / 2) * W;
      const y = ((1 - w.y) / 2) * H;
      const L = a.el.offsetLeft, T = a.el.offsetTop, ew = a.el.offsetWidth, eh = a.el.offsetHeight;
      const right = L + ew / 2 > W / 2;
      const lx = right ? L : L + ew;
      const ly = T + eh / 2;
      const mx = lx + (right ? -10 : 10);
      ln.setAttribute('points', `${lx},${ly} ${mx},${ly} ${x.toFixed(1)},${y.toFixed(1)}`);
      c.setAttribute('cx', x.toFixed(1));
      c.setAttribute('cy', y.toFixed(1));
    }
  };

  // drag to rotate; auto-spin resumes 1.5 s after release
  let yaw = -0.8;
  let drag: number | null = null;
  let t = 0;
  let lastDrag = -9;
  const onDown = (e: PointerEvent) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); };
  const onMove = (e: PointerEvent) => {
    if (drag === null) return;
    yaw += (e.clientX - drag) * 0.012;
    drag = e.clientX;
    lastDrag = t;
    if (reduce) frame(performance.now());
  };
  const onUp = () => { drag = null; lastDrag = t; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const resize = new ResizeObserver(() => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    if (reduce) frame(performance.now());
  });
  resize.observe(stage);

  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(stage);

  const autoSpin = opts.autoSpin ?? 0.32;
  let last = performance.now();
  let raf = 0;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduce) {
      t += dt;
      if (drag === null && t - lastDrag > 1.5) yaw += autoSpin * dt;
      for (let i = 0; i < N; i++) {
        const y = pos[i * 3 + 1] + dt * 0.1;
        pos[i * 3 + 1] = y > 2.1 ? 0 : y;
      }
      pg.attributes.position.needsUpdate = true;
      const p = (t * 0.25) % 1;
      pulse.scale.setScalar(1 + p * 0.6);
      (pulse.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - p);
    }
    spin.rotation.y = yaw;
    mat.uniforms.uTime.value = t;
    // materialize from the feet up over the first 1.6 s
    mat.uniforms.uReveal.value = reduce ? 9 : -0.1 + Math.min(1, Math.max(0, (t - 0.1) / 1.5)) * 2.6;
    renderer.render(scene, camera);
    drawAnchors();
  }
  const loop = (now: number) => {
    if (visible && !document.hidden) frame(now);
    else last = now;
    raf = requestAnimationFrame(loop);
  };
  if (reduce) frame(performance.now());
  else raf = requestAnimationFrame(loop);

  return {
    setAnchors(list) {
      setAnchors(list);
      if (reduce) frame(performance.now());
    },
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener('habito-theme', applyTheme);
      resize.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mm = m.material;
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm?.dispose();
      });
      renderer.dispose();
    },
  };
}
