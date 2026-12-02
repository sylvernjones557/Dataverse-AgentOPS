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
    let stars: Star[] = [];

    const hash = (n: number) => {
      const x = Math.sin(n) * 43758.5453123;
      return x - Math.floor(x);
    };

    const buildStars = () => {
      const count = Math.min(210, Math.max(90, Math.floor((width * height) / 9000)));
      stars = Array.from({ length: count }, (_, idx) => {
        const r1 = hash(idx * 127.1 + 311.7);
        const r2 = hash(idx * 269.5 + 183.3);
        const r3 = hash(idx * 419.2 + 97.1);
        const r4 = hash(idx * 547.3 + 41.9);
        const bright = r3 > 0.88;

        return {
          x: r1 * width,
          y: r2 * height,
          vx: (r3 - 0.5) * 0.18, // Infinite slow drifting roam velocity
          vy: (r4 - 0.5) * 0.18,
          r: bright ? 1.5 : r3 > 0.45 ? 1.0 : 0.65,
          baseAlpha: bright ? 0.85 + r4 * 0.15 : 0.15 + r3 * 0.55,
          speedA: 0.8 + r1 * 2.5,
          speedB: 2.1 + r4 * 3.8,
          phaseA: r2 * Math.PI * 2,
          phaseB: r4 * Math.PI * 2,
          hue: r4 > 0.78 ? 'cool' : r4 < 0.15 ? 'warm' : 'white',
          bright,
        };
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const t0 = performance.now();

    const loop = (now: number) => {
      const timeSec = (now - t0) / 1000;
      ctx.clearRect(0, 0, width, height);

      for (const s of stars) {
        // Infinite roaming motion across screen boundaries
        if (!reduced) {
          s.x += s.vx;
          s.y += s.vy;
          if (s.x < 0) s.x = width;
          if (s.x > width) s.x = 0;
          if (s.y < 0) s.y = height;
          if (s.y > height) s.y = 0;
        }

        // Deep dim-and-glow oscillation spanning from deep fade (0.08) to vibrant radiance (1.0)
        const osc1 = Math.sin(timeSec * s.speedA + s.phaseA);
        const osc2 = Math.cos(timeSec * s.speedB + s.phaseB);
        const twinkle = reduced ? 0.85 : 0.08 + 0.46 * (osc1 + 1) + 0.23 * (osc2 + 1);
        const alpha = Math.min(1, Math.max(0.04, s.baseAlpha * twinkle));

        const rgb =
          s.hue === 'cool'
            ? '210, 224, 255'
            : s.hue === 'warm'
            ? '255, 232, 210'
            : '255, 255, 255';

        if (s.bright) {
          // Radiant star halo when glowing bright
          const glowR = s.r * (3.8 + twinkle * 2.2);
          const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, glowR);
          grad.addColorStop(0, `rgba(${rgb}, ${(alpha * 0.9).toFixed(3)})`);
          grad.addColorStop(0.35, `rgba(${rgb}, ${(alpha * 0.25).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(s.x, s.y, glowR, 0, Math.PI * 2);
          ctx.fill();

          // 4-point starburst diffraction glint when star peaks in brightness
          if (twinkle > 0.75) {
            const flare = (twinkle - 0.75) * 4.0;
            const len = 3.5 + flare * 4.2;
            ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.65 * flare).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(s.x - len, s.y);
            ctx.lineTo(s.x + len, s.y);
            ctx.moveTo(s.x, s.y - len);
            ctx.lineTo(s.x, s.y + len);
            ctx.stroke();
          }
        }

        // Crisp luminous star core
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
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
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    />
  );
}
