// Animated exercise demo: a hologram stick figure easing between the start and end of a rep.
// Side view. Angles are degrees from straight up (positive leans toward +x); each limb chain is built from the hip.
import { useEffect, useRef, useState } from 'react';
import type { DemoKey } from '../lib/exercises.ts';

interface Pose {
  s: number; t: number; r: number; ua: number; fa: number; // front shin, thigh, torso, upper arm, forearm
  s2?: number; t2?: number; ua2?: number; fa2?: number; // far-side leg and arm (default: same as near side)
  ax?: number; dy?: number; // ankle x on the floor; lift off the floor
  hip?: [number, number]; // fixed hip instead of standing on the front foot (lying poses)
  hand?: [number, number]; // pin the hand here with inverse kinematics (push-ups)
}
type Prop = 'bench' | 'cable' | 'seat' | 'load';
const L = { shin: 38, thigh: 40, torso: 52, ua: 30, fa: 28, head: 9 };
const GROUND = 170;
const stand: Pose = { s: 0, t: 0, r: 0, ua: 165, fa: 172 }; // hands just in front of the thighs, so the arm reads

const DEMOS: Record<DemoKey, { a: Pose; b: Pose; props?: Prop[] }> = {
  squat: { a: { ...stand, ua: 170, fa: 20 }, b: { s: 30, t: -75, r: 35, ua: 150, fa: 35 }, props: ['load'] },
  hinge: { a: stand, b: { s: 12, t: -15, r: 75, ua: 180, fa: 180 }, props: ['load'] },
  lunge: { a: { s: 5, t: -10, r: 0, ua: 180, fa: 180, t2: 25, s2: 10, ax: 115 }, b: { s: 10, t: -80, r: 0, ua: 180, fa: 180, t2: 5, s2: 80, ax: 115 } },
  bridge: { a: { s: -25, t: -125, r: -90, ua: 90, fa: 90, ax: 150 }, b: { s: -25, t: -95, r: -110, ua: 100, fa: 95, ax: 150 } },
  calf: { a: stand, b: { ...stand, dy: -7 } },
  pushup: { a: { s: 64, t: 64, r: 64, ua: 180, fa: 180, ax: 40, hand: [157, GROUND] }, b: { s: 78, t: 78, r: 78, ua: 180, fa: 180, ax: 40, hand: [157, GROUND] } },
  'press-lying': { a: { s: 0, t: -90, r: -90, ua: 150, fa: 0, ax: 150 }, b: { s: 0, t: -90, r: -90, ua: 0, fa: 0, ax: 150 }, props: ['bench', 'load'] },
  'press-overhead': { a: { ...stand, ua: 160, fa: 15 }, b: { ...stand, ua: 14, fa: 8 }, props: ['load'] },
  row: { a: { s: 10, t: -15, r: 70, ua: 180, fa: 180 }, b: { s: 10, t: -15, r: 70, ua: 245, fa: 175 }, props: ['load'] },
  pulldown: { a: { s: 0, t: -90, r: -10, ua: 10, fa: 10, ax: 115 }, b: { s: 0, t: -90, r: -15, ua: 200, fa: 10, ax: 115 }, props: ['seat', 'cable'] },
  curl: { a: { ...stand, ua: 170, fa: 170 }, b: { ...stand, ua: 170, fa: 25 }, props: ['load'] },
  pushdown: { a: { ...stand, r: 10, ua: 170, fa: 60 }, b: { ...stand, r: 10, ua: 170, fa: 170 }, props: ['cable'] },
  raise: { a: { ...stand, fa: 170 }, b: { ...stand, ua: 90, fa: 85 }, props: ['load'] },
  plank: { a: { s: 77, t: 77, r: 77, ua: 180, fa: 90, ax: 40 }, b: { s: 75, t: 75, r: 75, ua: 180, fa: 90, ax: 40 } },
  deadbug: {
    a: { s: -90, t: 180, r: -90, ua: 0, fa: 0, hip: [110, 150] },
    b: { s: -95, t: -105, r: -90, ua: -80, fa: -80, s2: -90, t2: 180, ua2: 0, fa2: 0, hip: [110, 150] },
  },
};

const rad = (d: number) => (d * Math.PI) / 180;
const up = (p: [number, number], len: number, deg: number): [number, number] => [p[0] + len * Math.sin(rad(deg)), p[1] - len * Math.cos(rad(deg))];
const down = (p: [number, number], len: number, deg: number): [number, number] => [p[0] - len * Math.sin(rad(deg)), p[1] + len * Math.cos(rad(deg))];

/** Elbow position so the hand lands on `h` (two-link IK); elbow bends toward the feet (−x). */
function elbowFor(sh: [number, number], h: [number, number]): [number, number] {
  const dx = h[0] - sh[0], dy = h[1] - sh[1];
  const d = Math.min(Math.hypot(dx, dy), L.ua + L.fa - 0.01);
  const a = (L.ua * L.ua - L.fa * L.fa + d * d) / (2 * d);
  const hgt = Math.sqrt(Math.max(0, L.ua * L.ua - a * a));
  const mx = sh[0] + (a * dx) / d, my = sh[1] + (a * dy) / d;
  const e1: [number, number] = [mx + (hgt * dy) / d, my - (hgt * dx) / d];
  const e2: [number, number] = [mx - (hgt * dy) / d, my + (hgt * dx) / d];
  return e1[0] < e2[0] ? e1 : e2;
}

function skeleton(p: Pose) {
  const hip: [number, number] = p.hip ?? up(up([p.ax ?? 100, GROUND + (p.dy ?? 0)], L.shin, p.s), L.thigh, p.t);
  const leg = (t: number, s: number) => { const k = down(hip, L.thigh, t); return [hip, k, down(k, L.shin, s)]; };
  const sh = up(hip, L.torso, p.r);
  const arm = (ua: number, fa: number) => {
    if (p.hand) return [sh, elbowFor(sh, p.hand), p.hand];
    const e = up(sh, L.ua, ua);
    return [sh, e, up(e, L.fa, fa)];
  };
  return {
    near: { leg: leg(p.t, p.s), arm: arm(p.ua, p.fa) },
    far: { leg: leg(p.t2 ?? p.t, p.s2 ?? p.s), arm: arm(p.ua2 ?? p.ua, p.fa2 ?? p.fa) },
    torso: [hip, sh], head: up(sh, 6 + L.head, p.r), hip,
  };
}

const lerp = (a: Pose, b: Pose, k: number): Pose => {
  const out = { ...a } as Record<string, unknown>;
  for (const key of Object.keys(b) as (keyof Pose)[]) {
    const va = a[key] ?? (b[key] as number), vb = b[key];
    if (typeof vb === 'number') out[key] = (va as number) + (vb - (va as number)) * k;
    else if (Array.isArray(vb)) out[key] = (vb as number[]).map((v, i) => ((va as number[])[i] ?? v) + (v - ((va as number[])[i] ?? v)) * k);
  }
  for (const key of ['s2', 't2', 'ua2', 'fa2'] as const) if (b[key] == null && a[key] != null) out[key] = a[key];
  return out as unknown as Pose;
};

const line = (pts: number[][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

function Figure({ pose, props, ghost }: { pose: Pose; props: Prop[]; ghost?: boolean }) {
  const k = skeleton(pose);
  const hand = k.near.arm[2];
  return (
    <g opacity={ghost ? 0.35 : 1}>
      {props.includes('cable') && <line x1={hand[0]} y1={hand[1]} x2={hand[0] + 6} y2={12} className="demo-prop" />}
      <g className="demo-far">
        <path d={line(k.far.leg)} />
        <path d={line(k.far.arm)} />
      </g>
      <path d={line(k.near.leg)} />
      <path d={line(k.torso)} />
      <circle cx={k.head[0]} cy={k.head[1]} r={L.head} />
      <path d={line(k.near.arm)} />
      {props.includes('load') && <circle cx={hand[0]} cy={hand[1]} r={6} className="demo-load" />}
    </g>
  );
}

export default function Demo({ demo, label }: { demo: DemoKey; label: string }) {
  const { a, b, props = [] } = DEMOS[demo];
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [k, setK] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    const tick = (now: number) => {
      // 2.6 s per rep; ease in and out so the end positions read clearly
      setK((1 - Math.cos(((now - start) / 2600) * 2 * Math.PI)) / 2);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [reduced, demo]);

  return (
    <svg className="demo" viewBox="0 0 200 185" role="img" aria-label={`${label}: animated demonstration`}>
      <line x1={10} x2={190} y1={GROUND + 2} y2={GROUND + 2} className="demo-ground" />
      {props.includes('bench') && <path d="M40 141 H128 M52 141 V171 M116 141 V171" className="demo-prop" />}
      {props.includes('seat') && <path d="M58 141 H92 M75 141 V171" className="demo-prop" />}
      {reduced ? (
        <>
          <Figure pose={a} props={props} ghost />
          <Figure pose={b} props={props} />
        </>
      ) : (
        <Figure pose={lerp(a, b, k)} props={props} />
      )}
    </svg>
  );
}
