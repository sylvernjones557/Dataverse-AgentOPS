import React, { useEffect, useRef } from 'react';

interface Particle {
  angle: number;
  speed: number;
  size: number;
  hue: string;
  delay: number;
  trail: number;
}

const COLORS = ['255, 255, 255', '165, 180, 252', '129, 140, 248', '210, 224, 255'];
const DURATION = 3600;

export function CosmicIncursionBurst({ burstKey }: { burstKey: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstKey === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = width / 2;
    const cy = height * 0.42;
    const maxR = Math.hypot(width, height) * 0.55;

    const particles: Particle[] = Array.from({ length: reduced ? 22 : 130 }, (_, i) => ({
      angle: (i / (reduced ? 22 : 130)) * Math.PI * 2 + Math.random() * 0.08,
      speed: maxR * (0.55 + Math.random() * 0.75),
      size: 0.9 + Math.random() * 2.4,
      hue: COLORS[i % COLORS.length],
      delay: Math.random() * 260,
      trail: 0.35 + Math.random() * 0.65,
    }));

    let rafId = 0;
    const start = performance.now();

    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

    const draw = (now: number) => {
      const elapsed = now - start;
      if (elapsed > DURATION) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const p = elapsed / DURATION;
      ctx.clearRect(0, 0, width, height);

      // Central flash — bright, then gone.
      if (p < 0.22) {
        const flash = 1 - p / 0.22;
        const r = 30 + easeOut(p / 0.22) * 260;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(255,255,255,${(flash * 0.85).toFixed(3)})`);
        g.addColorStop(0.25, `rgba(165,180,252,${(flash * 0.35).toFixed(3)})`);
        g.addColorStop(1, 'rgba(129,140,248,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expanding cosmic shock rings.
      for (let i = 0; i < 3; i++) {
        const rp = Math.min(1, Math.max(0, (p - i * 0.1) / 0.72));
        if (rp <= 0 || rp >= 1) continue;
        const radius = easeOut(rp) * maxR;
        const a = (1 - rp) * (0.55 - i * 0.12);
        ctx.strokeStyle = `rgba(${COLORS[i + 1]}, ${a.toFixed(3)})`;
        ctx.lineWidth = 1.6 - i * 0.35;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Radial incursion shards and drifting star particles.
      for (const part of particles) {
        const local = (elapsed - part.delay) / 1000;
        if (local <= 0) continue;
        const travel = easeOut(Math.min(1, local / 1.9)) * part.speed;
        const fade = Math.max(0, 1 - elapsed / DURATION);
        const a = Math.min(1, fade * (0.45 + part.trail * 0.55));
        const px = cx + Math.cos(part.angle) * travel;
        const py = cy + Math.sin(part.angle) * travel;

        ctx.strokeStyle = `rgba(${part.hue}, ${(a * 0.55).toFixed(3)})`;
        ctx.lineWidth = part.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(px - Math.cos(part.angle) * 14 * part.trail, py - Math.sin(part.angle) * 14 * part.trail);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = `rgba(${part.hue}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, part.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Faint full-frame wash that settles the flash.
      if (p > 0.05 && p < 0.55) {
        const wash = Math.sin(((p - 0.05) / 0.5) * Math.PI) * 0.12;
        ctx.fillStyle = `rgba(129, 140, 248, ${wash.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [burstKey]);

  if (burstKey === 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}
