import React, { useEffect, useRef } from 'react';

interface StageItem {
  t: string;
  b: string;
  c: string;
}

interface LookSpec {
  c0: [number, number, number];
  c1: [number, number, number];
  c2: [number, number, number];
  glow: [number, number, number];
  gI: number;
  freq: number;
  warp: number;
  cells: number;
  gas: number;
  shell: number;
  boil: number;
}

const STAGES: StageItem[] = [
  { t: 'Stage 01 · Squad Check-In', b: 'Arena Opens', c: 'Teams enter the AgentOps grid' },
  { t: 'Stage 02 · Chit Allocation', b: 'Problem Draw', c: 'Unseen domain challenge unlocked' },
  { t: 'Stage 03 · Deep Decode', b: 'System Framing', c: 'Constraints spark architecture plans' },
  { t: 'Round 01 · THINK-2-FLOW', b: '50 Marks', c: 'Workflow design & jury defense' },
  { t: 'Stage 05 · Shortlist Gate', b: 'Cut-Off Review', c: 'Top squads advance to Round 2' },
  { t: 'Stage 06 · Build Sprint', b: 'Code & Tools', c: 'APIs, memory & guardrails wire up' },
  { t: 'Round 02 · AGENTXEC', b: '50 Marks', c: 'Live autonomous agent execution' },
  { t: 'Stage 08 · Live Jury Test', b: 'Stress Prompts', c: 'Real-time demos under edge cases' },
  { t: 'Stage 09 · Multi-Judge Audit', b: 'Averaged Marks', c: 'Unified scoring out of 100' },
  { t: 'Stage 10 · Final Verdict', b: 'Podium Crowned', c: 'Top AgentOps champions published' },
];

// One procedural shader look per stage; every stage renders on the exact same sphere.
const LOOK: LookSpec[] = [
  { c0: [0.05, 0.01, 0.1], c1: [0.62, 0.12, 0.42], c2: [1.9, 0.85, 0.5], glow: [0.8, 0.25, 0.6], gI: 0.22, freq: 2.6, warp: 1.9, cells: 0, gas: 1, shell: 0, boil: 1 },
  { c0: [0.015, 0.004, 0], c1: [0.62, 0.05, 0.01], c2: [3, 1.1, 0.15], glow: [1.3, 0.2, 0.04], gI: 0.28, freq: 3.1, warp: 1.2, cells: 1, gas: 0, shell: 0, boil: 0.7 },
  { c0: [0.5, 0.05, 0], c1: [1.7, 0.48, 0.03], c2: [3.2, 2, 0.55], glow: [1.6, 0.5, 0.06], gI: 0.85, freq: 4.6, warp: 1.6, cells: 0.3, gas: 0, shell: 0, boil: 1.5 },
  { c0: [1, 0.26, 0.01], c1: [2.3, 1, 0.12], c2: [3.6, 2.9, 1.3], glow: [1.8, 0.68, 0.1], gI: 1, freq: 3.4, warp: 1.1, cells: 0, gas: 0, shell: 0, boil: 1.1 },
  { c0: [1.5, 0.72, 0.2], c1: [3, 2.1, 0.8], c2: [4.6, 4.3, 3.4], glow: [1.9, 1.2, 0.5], gI: 1.2, freq: 3.8, warp: 1.1, cells: 0, gas: 0, shell: 0, boil: 1.3 },
  { c0: [0.6, 0.1, 0.005], c1: [1.8, 0.5, 0.03], c2: [3, 1.5, 0.25], glow: [1.7, 0.42, 0.05], gI: 0.9, freq: 3, warp: 1.6, cells: 0.15, gas: 0, shell: 0, boil: 1.2 },
  { c0: [0.22, 0.008, 0.003], c1: [1.25, 0.1, 0.015], c2: [3, 0.95, 0.1], glow: [1.8, 0.16, 0.03], gI: 0.85, freq: 2, warp: 2.1, cells: 0.35, gas: 0, shell: 0, boil: 1.4 },
  { c0: [1.6, 0.8, 0.3], c1: [4, 3, 1.4], c2: [8, 7, 5.5], glow: [2.4, 1.6, 0.8], gI: 1.7, freq: 3.2, warp: 2, cells: 0, gas: 0, shell: 0, boil: 3 },
  { c0: [0.02, 0.09, 0.12], c1: [0.1, 0.7, 0.72], c2: [1.8, 0.42, 0.16], glow: [0.3, 0.7, 0.8], gI: 0.3, freq: 3.4, warp: 1.5, cells: 0, gas: 0.75, shell: 1, boil: 0.9 },
  { c0: [0.8, 1, 1.5], c1: [1.7, 2.1, 3], c2: [3.6, 4.2, 5.4], glow: [0.8, 1.2, 2.1], gI: 0.9, freq: 2.6, warp: 0.8, cells: 0, gas: 0, shell: 0, boil: 0.5 },
];

const LAST = STAGES.length - 1;
const PER = 4;
const N = LAST * PER + 1; // 37 ticks, a stage on every 4th
const START = 3;

const VERT_SRC = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const FRAG_SRC = `precision highp float;
  uniform vec2 res;
  uniform float sc, rad, cy, fade, t, evo, rot, blur, starX, freq, warp, cells, gas, shell, gI, flick;
  uniform vec3 c0, c1, c2, glow;
  float h(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z); }
  float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
  vec3 stars(vec2 uv){
    vec2 q = (uv + vec2(starX, 0.))*34., id = floor(q), f = fract(q)-.5;
    float r = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
    vec2 o = vec2(fract(r*17.3),fract(r*91.7))-.5;
    float tw = .55+.45*sin(t*(.7+r*1.8)+r*40.);
    vec2 g = f-o*.7; g.x *= 1./(1.+blur*7.);
    return vec3(smoothstep(.975,1.,r)*smoothstep(.06,.0,length(g))*tw*.55);
  }
  void main(){
    vec2 uv = (gl_FragCoord.xy - .5*res)/res.y, p = (uv - vec2(0., cy))/sc;
    float d = length(p), e = max(d-rad, 0.);
    vec3 col = stars(uv);

    vec2 dir = p/max(d,1e-4);
    float rays = .72 + .56*fbm(vec3(dir*2.4, evo*.5));
    float hal = exp(-e/(rad*.11))*smoothstep(rad*.6, rad*.12, e);
    col += glow*gI*.7*hal*rays*flick;

    float py = (p.y + rad + .065)/.0135, px = p.x/(rad*1.02);
    float pool = max(0., 1.-px*px) * exp(-py*py);
    col += glow*min(gI,1.)*.1*pool*pool;

    if(d < rad + .02){
      float k = min(d/rad, 1.);
      vec3 nrm = vec3(p/rad, sqrt(max(1.-k*k, 0.)));
      float cr = cos(rot), sr = sin(rot);
      vec3 n = vec3(nrm.x*cr + nrm.z*sr, nrm.y, -nrm.x*sr + nrm.z*cr);
      float sq = 1./(1.+blur*3.2);
      vec3 q = vec3(n.x*sq, n.y, n.z*sq);
      float w1 = fbm(q*freq + vec3(0.,0.,evo*.28)), w2 = fbm(q*freq*.9 + 7. - vec3(evo*.22,0.,0.));
      float v = fbm(q*freq*1.7 + warp*2.2*vec3(w1, w2, w1-w2));
      float vein = 1.-abs(2.*fbm(q*freq*1.5 + warp*1.3*vec3(w2, w1, 0.))-1.);
      vein = pow(vein, 9.);
      float s = smoothstep(.24,.76,v);
      s = mix(s, clamp(vein*1.25 + s*.14,0.,1.), cells);
      vec3 c = mix(c0, c1, smoothstep(.0,.55,s));
      c = mix(c, c2, smoothstep(.5,1.,s));
      float mu = nrm.z;
      if(shell > .001){
        vec3 sh = c0 + c1*smoothstep(.95,.3,k)*(.25+v*1.2);
        float fil = smoothstep(.5,.82,k)*smoothstep(1.,.8,k)*pow(v+.32,3.)*3.2;
        sh += c2*fil + vec3(3.5,4.,5.)*exp(-k*k/.012);
        c = mix(c, sh, shell);
      } else {
        c *= mix(mix(.34, .8, gas), 1., pow(mu,.5));
      }
      c += glow*pow(1.-mu,2.6)*.42*min(gI,1.)*(1.-gas);
      float edge = smoothstep(1., .985, k);
      float soft = smoothstep(1., .58, k + (fbm(q*3.4 + evo*.1)-.5)*.62) * smoothstep(1., .9, k);
      float a = mix(edge, soft, gas);
      col = mix(col, c, a);
    }
    col = 1. - exp(-col*1.15);
    gl_FragColor = vec4(pow(col, vec3(.4545))*fade, 1.);
  }`;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function cloneLook(l: LookSpec): LookSpec {
  return {
    c0: [...l.c0],
    c1: [...l.c1],
    c2: [...l.c2],
    glow: [...l.glow],
    gI: l.gI,
    freq: l.freq,
    warp: l.warp,
    cells: l.cells,
    gas: l.gas,
    shell: l.shell,
    boil: l.boil,
  };
}

interface ScrubOrbHeroProps {
  onStageSelect?: (stageIndex: number) => void;
}

export function ScrubOrbHero({ onStageSelect }: ScrubOrbHeroProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const capRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const ticksRef = useRef<HTMLDivElement | null>(null);
  const e0Ref = useRef<HTMLSpanElement | null>(null);
  const e1Ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const capEl = capRef.current;
    const trackEl = trackRef.current;
    const ticksEl = ticksRef.current;
    const e0El = e0Ref.current;
    const e1El = e1Ref.current;
    if (!host || !canvas || !capEl || !trackEl || !ticksEl || !e0El || !e1El) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
    };
    motionQuery.addEventListener('change', onMotionChange);

    // Populate 37 ticks
    ticksEl.innerHTML = '';
    const tickEls: HTMLElement[] = [];
    const tickH = new Float32Array(N);
    for (let j = 0; j < N; j++) {
      const el = document.createElement('i');
      tickEls.push(el);
      ticksEl.appendChild(el);
      tickH[j] = j % PER ? 0.17 : 0.28;
    }

    // WebGL setup
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    let prog: WebGLProgram | null = null;
    let buf: WebGLBuffer | null = null;
    const u: Record<string, WebGLUniformLocation | null> = {};

    if (gl) {
      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.useProgram(prog);
            buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 3, -1, -1, 3]),
              gl.STATIC_DRAW
            );
            const loc = gl.getAttribLocation(prog, 'a');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

            const names = [
              'res', 'sc', 'rad', 'cy', 'fade', 't', 'evo', 'rot', 'blur',
              'starX', 'freq', 'warp', 'cells', 'gas', 'shell', 'gI', 'flick',
              'c0', 'c1', 'c2', 'glow',
            ];
            for (const name of names) {
              u[name] = gl.getUniformLocation(prog, name);
            }
          } else {
            prog = null;
          }
        }
      }
    }

    // State
    let x = START / LAST;
    let stage = START;
    let omega = reduced ? 0 : 14;
    let rot = 0;
    let evo = 0;
    let starX = 0;
    let lastInput = -1e9;
    let hover = -1;
    let dragX: number | null = null;
    const t0 = performance.now();
    let lastNow = t0;
    let nextAuto = t0 + 5000;
    const cur = cloneLook(LOOK[START]);

    let width = host.clientWidth || window.innerWidth;
    let height = host.clientHeight || window.innerHeight;
    let sc = Math.min(1, (width / Math.max(1, height)) * 1.5);

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      sc = Math.min(1, (width / height) * 1.5);
      if (gl && prog) {
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);
    window.addEventListener('resize', resize);

    let activeLineEl: HTMLDivElement | null = null;
    const cleanupTimers: number[] = [];

    const setCaption = (idx: number, immediate = false) => {
      const s = STAGES[idx];
      if (!s) return;
      const line = document.createElement('div');
      line.className = immediate ? 'sun-line' : 'sun-line off';

      const h = document.createElement('h2');
      h.textContent = s.t;
      const p = document.createElement('p');
      const b = document.createElement('b');
      b.textContent = s.b;
      p.appendChild(b);
      p.appendChild(document.createTextNode(s.c));
      line.appendChild(h);
      line.appendChild(p);
      capEl.appendChild(line);

      if (!immediate) {
        // Force layout before clearing .off so CSS blur/opacity transitions cleanly
        void line.offsetWidth;
        line.classList.remove('off');
      }

      const prev = activeLineEl;
      activeLineEl = line;
      if (prev) {
        prev.classList.add('off');
        const tid = window.setTimeout(() => {
          prev.remove();
        }, 240);
        cleanupTimers.push(tid);
      }

      trackEl.setAttribute('aria-valuenow', String(idx));
      trackEl.setAttribute('aria-valuetext', `${s.t} — ${s.b}`);
      e0El.classList.toggle('on', idx === 0);
      e1El.classList.toggle('on', idx === LAST);
      onStageSelect?.(idx);
    };

    setCaption(START, true);

    const moveTo = (nx: number, now = performance.now()) => {
      const clamped = clamp(nx, 0, 1);
      omega += (clamped - x) * 150;
      x = clamped;
      lastInput = now;
    };

    const px = (clientX: number) => {
      const rect = trackEl.getBoundingClientRect();
      return clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    };

    const onTrackPointerMove = (e: PointerEvent) => {
      hover = px(e.clientX);
      if (e.pointerType === 'mouse' && dragX === null) {
        moveTo(hover, performance.now());
      }
    };

    const onTrackPointerLeave = () => {
      hover = -1;
    };

    const onTrackPointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      dragX = e.clientX;
      moveTo(px(e.clientX), performance.now());
    };

    const onHeroPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('a, button, input, #track')) return;
      dragX = e.clientX;
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (dragX === null) return;
      const now = performance.now();
      const target = e.target as HTMLElement | null;
      if (target && trackEl.contains(target)) {
        moveTo(px(e.clientX), now);
      } else {
        const dx = e.clientX - dragX;
        moveTo(x + dx / Math.min(window.innerWidth, 900), now);
      }
      dragX = e.clientX;
    };

    const onWindowPointerUp = () => {
      dragX = null;
    };

    const onTrackKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const curStage = Math.round(x * LAST);
        moveTo(Math.min(LAST, curStage + 1) / LAST, performance.now());
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curStage = Math.round(x * LAST);
        moveTo(Math.max(0, curStage - 1) / LAST, performance.now());
      }
    };

    // Horizontal wheel or Shift+Wheel inside hero scrubs timeline without blocking vertical page scroll
    const onHeroWheel = (e: WheelEvent) => {
      const isHorizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (!isHorizontal) return;
      e.preventDefault();
      const d = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const scale = e.deltaMode === 1 ? 0.012 : 0.00075;
      moveTo(x + d * scale, performance.now());
    };

    // Passive page scroll gently adds physical angular velocity to the orb while visible
    let prevScrollY = window.scrollY;
    const onWindowScroll = () => {
      const curScrollY = window.scrollY;
      const dy = curScrollY - prevScrollY;
      prevScrollY = curScrollY;
      if (curScrollY < height && Math.abs(dy) > 0) {
        omega = clamp(omega + dy * 0.035, -24, 24);
      }
    };

    trackEl.addEventListener('pointermove', onTrackPointerMove);
    trackEl.addEventListener('pointerleave', onTrackPointerLeave);
    trackEl.addEventListener('pointerdown', onTrackPointerDown);
    trackEl.addEventListener('keydown', onTrackKeyDown);
    host.addEventListener('pointerdown', onHeroPointerDown);
    host.addEventListener('wheel', onHeroWheel, { passive: false });
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    window.addEventListener('scroll', onWindowScroll, { passive: true });

    let isVisible = true;
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(host);

    let rafId = 0;
    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (!isVisible || document.hidden) {
        lastNow = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const f = (r: number) => 1 - Math.exp(-dt * r);
      const time = (now - t0) / 1000;

      // 1. Idle autoplay
      if (!reduced && now - lastInput > 5000 && now > nextAuto) {
        const i = Math.round(x * LAST);
        x = ((i + 1) % (LAST + 1)) / LAST;
        omega += 9;
        nextAuto = now + 2600;
      }

      // 2. Stage transition impulse + caption
      const i = Math.round(x * LAST);
      if (i !== stage) {
        omega += omega >= 0 ? 7 : -7;
        stage = i;
        setCaption(i);
      }

      // 3. Ease every numeric & colour field toward LOOK[stage]
      const target = LOOK[stage];
      const k = f(reduced ? 60 : 13);
      cur.gI += (target.gI - cur.gI) * k;
      cur.freq += (target.freq - cur.freq) * k;
      cur.warp += (target.warp - cur.warp) * k;
      cur.cells += (target.cells - cur.cells) * k;
      cur.gas += (target.gas - cur.gas) * k;
      cur.shell += (target.shell - cur.shell) * k;
      cur.boil += (target.boil - cur.boil) * k;
      for (let c = 0; c < 3; c++) {
        cur.c0[c] += (target.c0[c] - cur.c0[c]) * k;
        cur.c1[c] += (target.c1[c] - cur.c1[c]) * k;
        cur.c2[c] += (target.c2[c] - cur.c2[c]) * k;
        cur.glow[c] += (target.glow[c] - cur.glow[c]) * k;
      }

      // 4-6. Spin decay, blur smear, rotation, boil, stars
      omega *= Math.exp(-dt * 3.6);
      const spin = reduced ? 0 : 0.22 + omega;
      const blur = Math.min(1.4, Math.abs(omega) * 0.1);
      rot += spin * dt;
      evo += dt * cur.boil * (1 + Math.abs(omega) * 0.1);
      starX += omega * dt * 0.012;

      // 7-8. Uniforms + draw
      if (gl && prog) {
        const flick = 1 + 0.1 * Math.sin(time * 2.1) + 0.06 * Math.sin(time * 5.3);
        const fade = Math.min(1, (now - t0) / 500);
        gl.uniform2f(u.res, canvas.width, canvas.height);
        gl.uniform1f(u.sc, sc);
        gl.uniform1f(u.rad, 0.17);
        gl.uniform1f(u.cy, 0.13);
        gl.uniform1f(u.fade, fade);
        gl.uniform1f(u.t, time);
        gl.uniform1f(u.evo, evo);
        gl.uniform1f(u.rot, rot);
        gl.uniform1f(u.blur, blur);
        gl.uniform1f(u.starX, starX);
        gl.uniform1f(u.freq, cur.freq);
        gl.uniform1f(u.warp, cur.warp);
        gl.uniform1f(u.cells, cur.cells);
        gl.uniform1f(u.gas, cur.gas);
        gl.uniform1f(u.shell, cur.shell);
        gl.uniform1f(u.gI, cur.gI);
        gl.uniform1f(u.flick, flick);
        gl.uniform3fv(u.c0, cur.c0);
        gl.uniform3fv(u.c1, cur.c1);
        gl.uniform3fv(u.c2, cur.c2);
        gl.uniform3fv(u.glow, cur.glow);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // 9. Update 37 ticks
      const active = x * (N - 1);
      const bellAt = (hover >= 0 ? hover : x) * (N - 1);
      const tf = f(22);
      for (let j = 0; j < N; j++) {
        const q = j - bellAt;
        const bell = Math.exp((-q * q) / 5.5);
        const on = Math.exp(-((j - active) * (j - active)) / 0.22);
        const goal = Math.max((j % PER ? 0.17 : 0.28) + bell * 0.55, on);
        tickH[j] += (goal - tickH[j]) * tf;
        tickEls[j].style.transform = `scaleY(${tickH[j].toFixed(4)})`;
        tickEls[j].style.opacity = (0.3 + bell * 0.35 + on * 0.6).toFixed(3);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      cleanupTimers.forEach((id) => window.clearTimeout(id));
      motionQuery.removeEventListener('change', onMotionChange);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', resize);
      trackEl.removeEventListener('pointermove', onTrackPointerMove);
      trackEl.removeEventListener('pointerleave', onTrackPointerLeave);
      trackEl.removeEventListener('pointerdown', onTrackPointerDown);
      trackEl.removeEventListener('keydown', onTrackKeyDown);
      host.removeEventListener('pointerdown', onHeroPointerDown);
      host.removeEventListener('wheel', onHeroWheel);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('scroll', onWindowScroll);
      if (gl) {
        if (buf) gl.deleteBuffer(buf);
        if (prog) gl.deleteProgram(prog);
      }
    };
  }, [onStageSelect]);

  return (
    <div
      ref={hostRef}
      className="relative w-full h-full select-none touch-pan-y cursor-grab active:cursor-grabbing"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full block bg-black"
      />

      {/* Exact Sun Timeline Scrub Caption + 37-Tick Timeline Layer */}
      <div className="sun-ui">
        <div className="sun-cap" ref={capRef} />
        <div
          id="track"
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Hackathon stage timeline"
          aria-valuemin={0}
          aria-valuemax={LAST}
          aria-valuenow={START}
        >
          <div className="sun-ticks" ref={ticksRef} />
          <div className="sun-ends">
            <span ref={e0Ref}>Check-In</span>
            <span ref={e1Ref}>Champions</span>
          </div>
        </div>
      </div>
    </div>
  );
}
