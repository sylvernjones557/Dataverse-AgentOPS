import React, { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  baseAlpha: number;
  speedA: number;
  speedB: number;
  phaseA: number;
  phaseB: number;
  hue: 'white' | 'cool' | 'warm';
  bright: boolean;
  depth: number;
}

export function SpaceStarfieldCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let scrollY = window.scrollY || 0;
    let stars: Star[] = [];

    const hash = (n: number) => {
      const x = Math.sin(n) * 43758.5453123;
      return x - Math.floor(x);
    };
    const wrap = (value: number, max: number) => ((value % max) + max) % max;

    const buildStars = () => {
      const count = Math.min(280, Math.max(130, Math.floor((width * height) / 7000)));
      stars = Array.from({ length: count }, (_, idx) => {
        const r1 = hash(idx * 127.1 + 311.7);
        const r2 = hash(idx * 269.5 + 183.3);
        const r3 = hash(idx * 419.2 + 97.1);
        const r4 = hash(idx * 547.3 + 41.9);
        const r5 = hash(idx * 613.7 + 227.3);

        // Three visual layers: far dust, mid field, near radiant stars.
        const depth = r5;
        const layer = depth < 0.45 ? 0 : depth < 0.82 ? 1 : 2;
        const bright = layer === 2 && r3 > 0.45;

        return {
          x: r1 * width,
          y: r2 * height,
          vx: (r3 - 0.5) * (layer === 0 ? 0.07 : layer === 1 ? 0.13 : 0.21),
          vy: (r4 - 0.5) * (layer === 0 ? 0.07 : layer === 1 ? 0.13 : 0.21),
          r: layer === 0 ? 0.45 + r1 * 0.3 : layer === 1 ? 0.7 + r2 * 0.5 : 1.2 + r3 * 0.7,
          baseAlpha:
            layer === 0 ? 0.16 + r2 * 0.22 : layer === 1 ? 0.3 + r3 * 0.35 : 0.58 + r4 * 0.36,
          speedA: 0.7 + r1 * 2.4,
          speedB: 2.0 + r4 * 3.6,
          phaseA: r2 * Math.PI * 2,
          phaseB: r4 * Math.PI * 2,
          hue: r4 > 0.8 ? 'cool' : r4 < 0.14 ? 'warm' : 'white',
          bright,
          depth: layer === 0 ? 0.18 : layer === 1 ? 0.42 : 0.75,
        };
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      scrollY = window.scrollY || 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    };

    const onScroll = () => {
      scrollY = window.scrollY || 0;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });

    let rafId = 0;
    const t0 = performance.now();

    const loop = (now: number) => {
      const timeSec = (now - t0) / 1000;
      ctx.clearRect(0, 0, width, height);

      for (const s of stars) {
        if (!reduced) {
          s.x = wrap(s.x + s.vx, width);
          s.y = wrap(s.y + s.vy, height);
        }

        // Parallax: near stars travel further as the page scrolls.
        const y = wrap(s.y - scrollY * s.depth, height);

        const osc1 = Math.sin(timeSec * s.speedA + s.phaseA);
        const osc2 = Math.cos(timeSec * s.speedB + s.phaseB);
        const twinkle = reduced ? 0.9 : 0.14 + 0.42 * (osc1 + 1) + 0.22 * (osc2 + 1);
        const alpha = Math.min(1, Math.max(0.05, s.baseAlpha * twinkle));

        const rgb =
          s.hue === 'cool'
            ? '210, 224, 255'
            : s.hue === 'warm'
            ? '255, 232, 210'
            : '255, 255, 255';

        if (s.bright) {
          const glowR = s.r * (3.2 + twinkle * 2.4);
          const grad = ctx.createRadialGradient(s.x, y, 0, s.x, y, glowR);
          grad.addColorStop(0, `rgba(${rgb}, ${(alpha * 0.9).toFixed(3)})`);
          grad.addColorStop(0.35, `rgba(${rgb}, ${(alpha * 0.26).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(s.x, y, glowR, 0, Math.PI * 2);
          ctx.fill();

          if (twinkle > 0.85) {
            const flare = (twinkle - 0.85) * 5.5;
            const len = 3.5 + flare * 4.5;
            ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.6 * flare).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(s.x - len, y);
            ctx.lineTo(s.x + len, y);
            ctx.moveTo(s.x, y - len);
            ctx.lineTo(s.x, y + len);
            ctx.stroke();
          }
        }

        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
    };
    motionQuery.addEventListener('change', onMotionChange);

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none ${className}`} />
  );
}
