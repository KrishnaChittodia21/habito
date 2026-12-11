// Hosts the hologram. three.js loads lazily (its own chunk), and a static outline stands in if WebGL is unavailable.
// HUD children mark where their leader line should land with data-part="chest|waist|belly|arm|foot" (+ data-dashed).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Anchor, Girth, Part } from '../three/holo.ts';

export default function HoloStage({ children, girth, height = 340, label }: { children?: ReactNode; girth?: Girth; height?: number; label: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const girthKey = JSON.stringify(girth ?? {});

  useEffect(() => {
    let viewer: { setAnchors(a: Anchor[]): void; dispose(): void } | undefined;
    let cancelled = false;
    import('../three/holo.ts')
      .then(({ createHoloViewer }) => {
        if (cancelled || !stage.current) return;
        viewer = createHoloViewer(stage.current, { girth: JSON.parse(girthKey) as Girth });
        const anchors = [...stage.current.querySelectorAll<HTMLElement>('[data-part]')].map((el) => ({
          el,
          part: el.dataset.part as Part,
          dashed: el.hasAttribute('data-dashed'),
        }));
        viewer.setAnchors(anchors);
      })
      .catch((err) => {
        console.warn('Habito 3D unavailable, showing the static outline', err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      viewer?.dispose();
    };
  }, [girthKey]);

  return (
    <div ref={stage} className="stage" style={{ height }} role="img" aria-label={label}>
      {failed ? (
        <div className="fallback" aria-hidden="true">
          <svg viewBox="0 0 120 260" height={height - 40} fill="none" stroke="var(--holo)" strokeWidth="2" opacity=".8">
            <circle cx="60" cy="26" r="16" />
            <path d="M38 62 Q60 50 82 62 L86 140 Q60 150 34 140 Z M38 64 L24 140 M82 64 L96 140 M44 146 L42 246 M76 146 L78 246" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </div>
      ) : (
        <canvas />
      )}
      <svg className="leaders" aria-hidden="true" />
      {children}
    </div>
  );
}
