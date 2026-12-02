import { useEffect, useRef } from 'react';

interface FloatingNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  isIndigo: boolean;
}

interface AnchorNode {
  rxLandscape: number;
  ryLandscape: number;
  rxPortrait: number;
  ryPortrait: number;
  radius: number;
  isHub?: boolean;
}

interface FlowEdge {
  from: number;
  to: number;
  curve: number;
  accent: boolean;
}

interface FlowPacket {
  edgeIdx: number;
  t: number;
  speed: number;
  reverse: boolean;
  size: number;
}

interface ArrivalPulse {
  anchorIdx: number;
  life: number;
  maxLife: number;
}

const ANCHOR_NODES: AnchorNode[] = [
  { rxLandscape: 0.72, ryLandscape: 0.48, rxPortrait: 0.54, ryPortrait: 0.34, radius: 5.5, isHub: true },
  { rxLandscape: 0.54, ryLandscape: 0.24, rxPortrait: 0.22, ryPortrait: 0.18, radius: 3.2 },
  { rxLandscape: 0.87, ryLandscape: 0.22, rxPortrait: 0.84, ryPortrait: 0.2, radius: 3.2 },
  { rxLandscape: 0.51, ryLandscape: 0.64, rxPortrait: 0.18, ryPortrait: 0.46, radius: 3.0 },
  { rxLandscape: 0.9, ryLandscape: 0.56, rxPortrait: 0.86, ryPortrait: 0.48, radius: 3.2 },
  { rxLandscape: 0.62, ryLandscape: 0.8, rxPortrait: 0.32, ryPortrait: 0.64, radius: 3.0 },
  { rxLandscape: 0.83, ryLandscape: 0.82, rxPortrait: 0.78, ryPortrait: 0.66, radius: 3.2 },
  { rxLandscape: 0.37, ryLandscape: 0.38, rxPortrait: 0.5, ryPortrait: 0.12, radius: 2.5 },
];

const FLOW_EDGES: FlowEdge[] = [
  { from: 0, to: 1, curve: -28, accent: true },
  { from: 0, to: 2, curve: 26, accent: true },
  { from: 0, to: 3, curve: 24, accent: true },
  { from: 0, to: 4, curve: -24, accent: true },
  { from: 0, to: 5, curve: -26, accent: true },
  { from: 0, to: 6, curve: 28, accent: true },
  { from: 1, to: 2, curve: -22, accent: false },
  { from: 1, to: 7, curve: -18, accent: false },
  { from: 3, to: 7, curve: 20, accent: false },
  { from: 2, to: 4, curve: 22, accent: false },
  { from: 3, to: 5, curve: 18, accent: false },
  { from: 5, to: 6, curve: 20, accent: true },
  { from: 4, to: 6, curve: -18, accent: false },
  { from: 1, to: 3, curve: -20, accent: false },
];

function evalQuadBezier(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  t: number
): [number, number] {
  const inv = 1 - t;
  const x = inv * inv * ax + 2 * inv * t * cx + t * t * bx;
  const y = inv * inv * ay + 2 * inv * t * cy + t * t * by;
  return [x, y];
}

function getControlPoint(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  curve: number
): [number, number] {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  return [mx - (dy / len) * curve, my + (dx / len) * curve];
}

export function AgentWorkflowCanvas({ className = '' }: { className?: string }) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let width = wrapper.clientWidth || 1200;
    let height = wrapper.clientHeight || 700;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let inView = true;
    let rafId = 0;
    let lastTime = performance.now();

    const pointer = { x: -9999, y: -9999, active: false };
    let floatingNodes: FloatingNode[] = [];
    const anchorPositions = ANCHOR_NODES.map(() => ({ x: 0, y: 0 }));
    const pulses: ArrivalPulse[] = [];

    const packets: FlowPacket[] = Array.from({ length: 18 }, (_, i) => ({
      edgeIdx: i % FLOW_EDGES.length,
      t: (i * 0.17) % 1,
      speed: 0.16 + (i % 4) * 0.045,
      reverse: i % 3 === 1,
      size: i % 2 === 0 ? 2.4 : 1.8,
    }));

    const buildFloatingNodes = (w: number, h: number) => {
      const count = w >= 1100 ? 34 : w >= 768 ? 24 : 16;
      floatingNodes = Array.from({ length: count }, (_, idx) => {
        const seedA = Math.sin((idx + 1) * 12.9898) * 43758.5453;
        const seedB = Math.sin((idx + 1) * 78.233) * 19341.123;
        const rx = seedA - Math.floor(seedA);
        const ry = seedB - Math.floor(seedB);
        return {
          x: rx * w,
          y: ry * h,
          vx: ((idx % 2 === 0 ? 1 : -1) * (10 + (idx % 5) * 4)),
          vy: ((idx % 3 === 0 ? 1 : -1) * (8 + (idx % 4) * 4)),
          radius: 1.2 + (idx % 3) * 0.55,
          phase: idx * 0.85,
          isIndigo: idx % 3 !== 0,
        };
      });
    };

    const syncCanvasSize = () => {
      const nextW = Math.max(280, wrapper.clientWidth);
      const nextH = Math.max(320, wrapper.clientHeight);
      const changedSize = Math.abs(nextW - width) > 2 || Math.abs(nextH - height) > 2;
      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (floatingNodes.length === 0 || changedSize) {
        buildFloatingNodes(width, height);
      }
    };

    syncCanvasSize();

    const drawFrame = (now: number, dtSec: number) => {
      ctx.clearRect(0, 0, width, height);
      const isPortrait = width < 768 || height > width * 1.05;
      const tSec = now * 0.001;

      // 1. Subtle architectural grid lines
      const step = width < 640 ? 48 : 64;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = step; gx < width; gx += step) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = step; gy < height; gy += step) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Update anchor node positions
      for (let i = 0; i < ANCHOR_NODES.length; i++) {
        const spec = ANCHOR_NODES[i];
        const bx = (isPortrait ? spec.rxPortrait : spec.rxLandscape) * width;
        const by = (isPortrait ? spec.ryPortrait : spec.ryLandscape) * height;
        const sway = reducedMotion || spec.isHub ? 0 : 7;
        anchorPositions[i].x = bx + Math.sin(tSec * 0.45 + i * 1.3) * sway;
        anchorPositions[i].y = by + Math.cos(tSec * 0.38 + i * 1.7) * sway;
      }

      const hub = anchorPositions[0];

      // 2. Controlled atmospheric indigo bloom centered on the hub
      const bloomRadius = Math.max(width, height) * (isPortrait ? 0.56 : 0.46);
      const bloom = ctx.createRadialGradient(hub.x, hub.y, 4, hub.x, hub.y, bloomRadius);
      bloom.addColorStop(0, 'rgba(99, 102, 241, 0.22)');
      bloom.addColorStop(0.38, 'rgba(67, 56, 202, 0.09)');
      bloom.addColorStop(0.75, 'rgba(99, 102, 241, 0.02)');
      bloom.addColorStop(1, 'rgba(10, 10, 10, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, width, height);

      // Subtle concentric orchestration orbital rings
      const baseOrb = Math.min(width, height) * (isPortrait ? 0.22 : 0.17);
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, baseOrb, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(hub.x, hub.y);
      if (!reducedMotion) {
        ctx.rotate(tSec * 0.06);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.setLineDash([4, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, baseOrb * 1.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Ambient interconnected data particles
      const maxLinkDist = width >= 768 ? 145 : 110;
      const maxLinkDistSq = maxLinkDist * maxLinkDist;

      for (let i = 0; i < floatingNodes.length; i++) {
        const node = floatingNodes[i];
        if (!reducedMotion) {
          node.x += node.vx * dtSec;
          node.y += node.vy * dtSec;

          if (pointer.active) {
            const pdx = node.x - pointer.x;
            const pdy = node.y - pointer.y;
            const pDistSq = pdx * pdx + pdy * pdy;
            if (pDistSq > 1 && pDistSq < 150 * 150) {
              const pDist = Math.sqrt(pDistSq);
              const force = ((150 - pDist) / 150) * 24 * dtSec;
              node.x += (pdx / pDist) * force;
              node.y += (pdy / pDist) * force;
            }
          }

          if (node.x < -10) node.x = width + 10;
          else if (node.x > width + 10) node.x = -10;
          if (node.y < -10) node.y = height + 10;
          else if (node.y > height + 10) node.y = -10;
        }
      }

      // Connect nearby floating particles cleanly
      ctx.lineWidth = 0.85;
      for (let i = 0; i < floatingNodes.length; i++) {
        const a = floatingNodes[i];
        for (let j = i + 1; j < floatingNodes.length; j++) {
          const b = floatingNodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxLinkDistSq) {
            const ratio = 1 - Math.sqrt(dSq) / maxLinkDist;
            const alpha = ratio * 0.16;
            ctx.strokeStyle =
              a.isIndigo && b.isIndigo
                ? `rgba(99, 102, 241, ${alpha * 1.45})`
                : `rgba(255, 255, 255, ${alpha * 0.75})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Render floating data particles
      for (let i = 0; i < floatingNodes.length; i++) {
        const p = floatingNodes[i];
        const pulse = reducedMotion ? 0.6 : 0.45 + 0.4 * Math.sin(tSec * 1.6 + p.phase);
        ctx.fillStyle = p.isIndigo
          ? `rgba(129, 140, 248, ${pulse * 0.72})`
          : `rgba(255, 255, 255, ${pulse * 0.42})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Primary curved orchestration flow lines
      for (let i = 0; i < FLOW_EDGES.length; i++) {
        const edge = FLOW_EDGES[i];
        const a = anchorPositions[edge.from];
        const b = anchorPositions[edge.to];
        const [cx, cy] = getControlPoint(a.x, a.y, b.x, b.y, edge.curve);

        ctx.strokeStyle = edge.accent
          ? 'rgba(99, 102, 241, 0.34)'
          : 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = edge.accent ? 1.15 : 0.9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cx, cy, b.x, b.y);
        ctx.stroke();
      }

      // 5. Indigo-accented streaming data packets with tapered tails
      for (let i = 0; i < packets.length; i++) {
        const pkt = packets[i];
        const edge = FLOW_EDGES[pkt.edgeIdx];
        const a = anchorPositions[edge.from];
        const b = anchorPositions[edge.to];
        const [cx, cy] = getControlPoint(a.x, a.y, b.x, b.y, edge.curve);

        if (!reducedMotion) {
          pkt.t += pkt.speed * dtSec;
          if (pkt.t >= 1) {
            pkt.t = pkt.t % 1;
            const destIdx = pkt.reverse ? edge.from : edge.to;
            if (pulses.length < 10) {
              pulses.push({ anchorIdx: destIdx, life: 0, maxLife: 0.75 });
            }
          }
        }

        const tHead = pkt.reverse ? 1 - pkt.t : pkt.t;
        const [hx, hy] = evalQuadBezier(a.x, a.y, cx, cy, b.x, b.y, tHead);

        // Multi-segment tapered trail (zero gradient allocations per frame)
        for (let seg = 1; seg <= 5; seg++) {
          const offset = seg * 0.022;
          const tTail = pkt.reverse
            ? Math.min(1, tHead + offset)
            : Math.max(0, tHead - offset);
          const [tx, ty] = evalQuadBezier(a.x, a.y, cx, cy, b.x, b.y, tTail);
          const alpha = (1 - seg / 6) * (edge.accent ? 0.62 : 0.38);
          ctx.strokeStyle = edge.accent
            ? `rgba(129, 140, 248, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = pkt.size * (1 - seg * 0.14);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(hx, hy);
          ctx.stroke();
        }

        ctx.fillStyle = edge.accent ? '#A5B4FC' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(hx, hy, pkt.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arrival pulse rings
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];
        pulse.life += dtSec;
        if (pulse.life >= pulse.maxLife) {
          pulses.splice(i, 1);
          continue;
        }
        const progress = pulse.life / pulse.maxLife;
        const target = anchorPositions[pulse.anchorIdx];
        ctx.strokeStyle = `rgba(99, 102, 241, ${(1 - progress) * 0.5})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(target.x, target.y, 6 + progress * 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 6. Anchor nodes (architectural precision framing)
      for (let i = 0; i < anchorPositions.length; i++) {
        const pos = anchorPositions[i];
        const spec = ANCHOR_NODES[i];

        if (spec.isHub) {
          ctx.fillStyle = '#0A0A0A';
          ctx.strokeStyle = '#6366F1';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#818CF8';
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#0F0F11';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, spec.radius + 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#6366F1';
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      if (!inView || document.hidden || reducedMotion) {
        rafId = 0;
        return;
      }
      const dtSec = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      drawFrame(now, dtSec);
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      lastTime = performance.now();
      drawFrame(lastTime, 0);
      if (!reducedMotion && inView && !document.hidden && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      drawFrame(performance.now(), 0);
    });
    resizeObserver.observe(wrapper);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView) start();
        else stop();
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(wrapper);

    const heroHost = wrapper.parentElement ?? wrapper;
    const onPointerMove = (e: PointerEvent) => {
      const rect = wrapper.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };
    heroHost.addEventListener('pointermove', onPointerMove, { passive: true });
    heroHost.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      stop();
      start();
    };
    motionQuery.addEventListener('change', onMotionChange);

    start();

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      heroHost.removeEventListener('pointermove', onPointerMove);
      heroHost.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden bg-[#0A0A0A] ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
