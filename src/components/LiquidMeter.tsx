// Liquid meter (from designs/c-aurora): the fill level is the real value. It rises on a spring, sloshes, and
// sloshes again when tapped. Physics runs on rAF and stops once the liquid is at rest, so idle meters cost nothing.
import { useEffect, useId, useRef } from 'react';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  value: number;
  max: number;
  label: string;
  /** big number under the vessel */
  shown: string;
  /** small line under it */
  sub: string;
  colors: [string, string];
  glow: string;
  width?: number;
  height?: number;
  onClick?: () => void;
}

export default function LiquidMeter({ value, max, label, shown, sub, colors, glow, width: W = 62, height: H = 120, onClick }: Props) {
  const id = useId().replace(/:/g, '');
  const front = useRef<SVGPathElement>(null);
  const back = useRef<SVGPathElement>(null);
  const surface = useRef<SVGPathElement>(null);
  const state = useRef({ L: 0, v: 0, tilt: 0.9, tv: 0, amp: 5, ph: Math.random() * 6, f: 0, raf: 0, last: 0 });
  const f = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const r = W / 2 - 1;

  useEffect(() => {
    const s = state.current;
    s.f = f;
    const wave = (ph: number, off: number, amp: number) => {
      let d = `M0 ${H}`;
      let top = '';
      const base = H * (1 - s.L);
      for (let x = 0; x <= W; x += 3) {
        const y = Math.max(-4, base + off + amp * Math.sin(x * 0.13 + ph) + amp * 0.5 * Math.sin(x * 0.22 - ph * 1.4) + s.tilt * 14 * (x / W - 0.5));
        d += ` L${x} ${y.toFixed(2)}`;
        top += `${x ? ' L' : 'M'}${x} ${y.toFixed(2)}`;
      }
      return [`${d} L${W} ${H} Z`, top];
    };
    const draw = () => {
      const [a, top] = wave(s.ph, 0, s.amp);
      front.current?.setAttribute('d', a);
      surface.current?.setAttribute('d', top);
      back.current?.setAttribute('d', wave(s.ph * 0.8 + 2, -3, s.amp * 0.8)[0]);
    };
    if (reduced()) {
      Object.assign(s, { L: f, v: 0, tilt: 0, tv: 0, amp: 1.2 });
      draw();
      return;
    }
    const loop = (t: number) => {
      const dt = s.last ? Math.min(0.05, (t - s.last) / 1000) : 0.016;
      s.last = t;
      for (let rem = dt, h = 1 / 120; rem > 0; rem -= h) {
        s.v += (-70 * (s.L - s.f) - 8 * s.v) * h; // level spring (ζ≈0.48): rises, overshoots a little, settles
        s.L += s.v * h;
        s.tv += (-55 * s.tilt - 2.2 * s.tv) * h; // slosh: lightly damped
        s.tilt += s.tv * h;
        s.amp += (1.4 - s.amp) * h * 1.1;
        s.ph += h * 2.1;
      }
      draw();
      const resting = Math.abs(s.L - s.f) < 0.001 && Math.abs(s.v) < 0.001 && Math.abs(s.tilt) < 0.002 && s.amp < 1.45;
      // keep a gentle idle ripple going only while the tab is visible
      s.raf = resting && document.hidden ? 0 : requestAnimationFrame(loop);
    };
    s.raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(s.raf);
  }, [f, W, H]);

  const disturb = () => {
    const s = state.current;
    s.tv += (Math.random() < 0.5 ? -1 : 1) * 7;
    s.amp += 4;
    s.v -= 0.35;
    onClick?.();
  };

  const ticks = [1, 2, 3].map((q) => H - ((H - 2) * q) / 4);
  return (
    <button type="button" className="meter" onClick={disturb} aria-label={`${label}: ${shown} ${sub}`} style={{ ['--vc' as string]: glow }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
        <defs>
          <clipPath id={`${id}c`}>
            <rect x="1" y="1" width={W - 2} height={H - 2} rx={r} />
          </clipPath>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={colors[0]} />
            <stop offset="1" stopColor={colors[1]} />
          </linearGradient>
          <linearGradient id={`${id}s`} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".22" stopColor="#fff" stopOpacity=".28" />
            <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width={W - 2} height={H - 2} rx={r} fill="var(--tint)" />
        <g clipPath={`url(#${id}c)`}>
          <path ref={back} fill={`url(#${id}g)`} opacity=".4" />
          <path ref={front} fill={`url(#${id}g)`} />
          <path ref={surface} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="1.4" />
          <rect width={W} height={H} fill={`url(#${id}s)`} />
        </g>
        <g stroke="var(--edge)" strokeWidth="1">
          {ticks.map((y) => (
            <line key={y} x1={W - 9} x2={W - 3} y1={y} y2={y} />
          ))}
        </g>
        <rect x="1" y="1" width={W - 2} height={H - 2} rx={r} fill="none" stroke="var(--edge)" strokeWidth="1.2" />
        <rect x="3" y="3" width={W - 6} height={H - 6} rx={r - 2} fill="none" stroke="var(--hi)" strokeWidth="1" strokeDasharray={`${H * 0.5} ${H * 4}`} strokeDashoffset={-H * 0.1} />
      </svg>
      <b>{shown}</b>
      <span>{sub}</span>
    </button>
  );
}
