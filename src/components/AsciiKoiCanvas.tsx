import React, { useEffect, useRef } from 'react';

const RAMP = ' .,:;+*=#%@';
const CELL_W = 10;
const CELL_H = 12;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Ripple {
  x: number;
  y: number;
  born: number;
  life: number;
  phase: number;
}

// Color lookup palette [8 shades] per fish & theme — calibrated translucent ink so glyphs stay razor-sharp without crowding text
const PALETTE_LIGHT = {
  vermilion: [
    'rgba(234, 152, 74, 0.34)',  // translucent amber fin edge
    'rgba(222, 114, 48, 0.44)',  // bright tangerine scale
    'rgba(210, 88, 38, 0.50)',   // vivid koi orange
    'rgba(196, 62, 34, 0.56)',   // vermilion midtone
    'rgba(176, 44, 28, 0.62)',   // rich carmine back
    'rgba(146, 30, 22, 0.66)',   // deep lacquer head
    'rgba(244, 186, 120, 0.52)', // sunlit crest highlight
    'rgba(248, 220, 182, 0.46)', // specular highlight
  ],
  sumi: [
    'rgba(138, 134, 128, 0.34)', // translucent ash fin edge
    'rgba(112, 108, 104, 0.42)', // warm stone mottled scale
    'rgba(86, 84, 82, 0.48)',    // slate charcoal
    'rgba(60, 60, 62, 0.54)',    // graphite ink
    'rgba(38, 39, 44, 0.60)',    // deep sumi ink
    'rgba(20, 22, 28, 0.66)',    // obsidian head/crest
    'rgba(156, 154, 148, 0.48)', // sunlit ash highlight
    'rgba(192, 188, 180, 0.42)', // rim shimmer
  ],
  ripple: [
    'rgba(158, 92, 72, 0.24)',
    'rgba(128, 118, 110, 0.18)',
    'rgba(158, 92, 72, 0.10)',
  ],
};

const PALETTE_DARK = {
  vermilion: [
    'rgba(246, 168, 96, 0.32)',
    'rgba(242, 136, 76, 0.42)',
    'rgba(232, 108, 62, 0.48)',
    'rgba(218, 82, 52, 0.54)',
    'rgba(194, 58, 42, 0.60)',
    'rgba(162, 42, 34, 0.62)',
    'rgba(255, 204, 148, 0.52)',
    'rgba(255, 232, 206, 0.46)',
  ],
  sumi: [
    'rgba(136, 148, 170, 0.32)', // translucent silver fin edge
    'rgba(158, 170, 192, 0.40)', // pearl pewter scale
    'rgba(182, 192, 212, 0.48)', // cool silver midtone
    'rgba(104, 116, 138, 0.54)', // sumi charcoal patch
    'rgba(206, 214, 230, 0.58)', // bright shiro crest
    'rgba(64, 72, 92, 0.62)',    // deep ink / eye spot
    'rgba(226, 232, 244, 0.54)', // moonlit highlight
    'rgba(244, 246, 252, 0.48)', // specular glint
  ],
  ripple: [
    'rgba(236, 136, 108, 0.22)',
    'rgba(168, 182, 208, 0.18)',
    'rgba(168, 182, 208, 0.10)',
  ],
};

function readIsDark(): boolean {
  const metaContent =
    document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? 'light dark';
  return (
    metaContent === 'dark' ||
    (metaContent !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  );
}

/** 3D closed-loop braided yin-yang orbital path scaled smoothly to the viewport. */
function evalOrbitPoint(
  theta: number,
  which: 0 | 1,
  fx: number,
  fy: number,
  rx: number,
  ry: number,
  zAmp: number
): Vec3 {
  const sign = which === 0 ? 1 : -1;
  const a = which === 0 ? theta : theta + Math.PI;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const s2 = Math.sin(2 * theta);
  const c2 = Math.cos(2 * theta);
  const x = fx + rx * ca + sign * 0.26 * rx * s2;
  const y = fy + ry * sa + sign * 0.15 * ry * c2;
  // Opposing vertical weave so Fish A and Fish B smoothly pass over & under one another
  const z = sign * zAmp * Math.sin(theta + 0.45);
  return { x, y, z };
}

/** Smooth koi body width profile from snout (s=0) to tail peduncle (s=0.79). */
function koiHalfWidth(s: number, maxW: number): number {
  if (s <= 0.0) return maxW * 0.14;
  if (s >= 0.79) return maxW * 0.15;
  const u = s / 0.80;
  // Full rounded shoulders around s ~ 0.22, tapering cleanly toward tail
  const profile = Math.pow(Math.sin(Math.pow(u, 0.62) * Math.PI), 0.92);
  return maxW * (0.14 + 0.86 * profile * (1 - 0.14 * s));
}

export default function AsciiKoiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let paused = false;
    try {
      paused = reducedMotion || localStorage.getItem('koi-paused') === '1';
    } catch {
      paused = reducedMotion;
    }

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 800;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cols = Math.max(1, Math.ceil(width / CELL_W));
    let rows = Math.max(1, Math.ceil(height / CELL_H));

    // Preallocated Z-buffer and character attribute buffers (no GC churn during loop)
    let totalCells = cols * rows;
    let zBuf = new Float32Array(totalCells);
    let charBuf = new Int16Array(totalCells);
    let fishBuf = new Uint8Array(totalCells); // 0=empty, 1=vermilion, 2=sumi, 3=ripple
    let shadeBuf = new Uint8Array(totalCells); // 0..7 color shade index

    const resize = () => {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 800;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      cols = Math.max(1, Math.ceil(width / CELL_W));
      rows = Math.max(1, Math.ceil(height / CELL_H));
      totalCells = cols * rows;
      zBuf = new Float32Array(totalCells);
      charBuf = new Int16Array(totalCells);
      fishBuf = new Uint8Array(totalCells);
      shadeBuf = new Uint8Array(totalCells);
    };
    resize();

    // Pointer state: softly pulls orbital center in harmony without snapping
    const pointer = {
      active: false,
      x: width * 0.56,
      y: height * 0.48,
      lastMove: 0,
    };
    const focus = { x: width * 0.54, y: height * 0.48 };
    const ripples: Ripple[] = [];
    let lastRippleSpawn = 0;

    // Upper-left warm architectural sunlight directional vector
    const Lx = -0.44;
    const Ly = -0.52;
    const Lz = 0.73;

    const plotSample = (
      wx: number,
      wy: number,
      wz: number,
      nx: number,
      ny: number,
      nz: number,
      fishKind: 1 | 2,
      s: number,
      alphaNorm: number,
      isFin: boolean,
      isCrest: boolean,
      time: number
    ) => {
      // Gentle perspective camera (observer at z = +660)
      const scale = 660 / Math.max(180, 660 - wz);
      const sx = width * 0.5 + (wx - width * 0.5) * scale;
      const sy = height * 0.5 + (wy - height * 0.5) * scale;

      const c = Math.floor(sx / CELL_W);
      const r = Math.floor(sy / CELL_H);
      if (c < 0 || c >= cols || r < 0 || r >= rows) return;

      const idx = r * cols + c;
      if (wz <= zBuf[idx]) return;
      zBuf[idx] = wz;

      // Lambertian + subtle specular rim lighting
      const nl = Math.max(0.05, nx * Lx + ny * Ly + nz * Lz);
      const rim = Math.pow(Math.max(0, 1 - Math.abs(nz)), 1.6) * 0.14;
      const depthBoost = Math.max(-0.08, Math.min(0.10, wz / 420));
      let lum = Math.min(1, 0.18 + nl * 0.78 + rim + depthBoost + (isCrest ? 0.12 : 0));

      // Cross-stitch ASCII glyph index
      let rampPos: number;
      if (isFin) {
        rampPos = Math.max(1, Math.min(5, Math.round(1.4 + lum * 3.8)));
      } else {
        rampPos = Math.max(2, Math.min(RAMP.length - 1, Math.round(2.5 + lum * (RAMP.length - 3.5))));
      }
      charBuf[idx] = rampPos;
      fishBuf[idx] = fishKind;

      // Procedural koi pattern (mottled vermilion Kohaku / sumi charcoal scales)
      const spotNoise =
        Math.sin(s * 13.5 + alphaNorm * 3.4 + fishKind * 2.1) +
        0.55 * Math.cos(s * 23.0 - alphaNorm * 4.8);

      let shadeIdx: number;
      if (isFin) {
        shadeIdx = lum > 0.74 ? 6 : Math.max(0, Math.min(2, Math.floor((1 - s * 0.4) * 2.2)));
      } else if (isCrest) {
        shadeIdx = lum > 0.80 ? 7 : 6;
      } else if (fishKind === 1) {
        // Vermilion Koi: deep lacquer head -> fiery red/orange blotches -> sunlit amber tail
        if (s < 0.27) {
          shadeIdx = lum > 0.86 ? 6 : lum > 0.65 ? 5 : 4;
        } else if (s < 0.76) {
          if (lum > 0.90) shadeIdx = 7;
          else if (spotNoise > 0.25) shadeIdx = lum > 0.6 ? 5 : 4;
          else if (spotNoise > -0.35) shadeIdx = lum > 0.6 ? 3 : 2;
          else shadeIdx = lum > 0.55 ? 2 : 1;
        } else {
          shadeIdx = lum > 0.68 ? 1 : 0;
        }
      } else {
        // Sumi-Ink Koi: deep obsidian head -> mottled ink/ash scales -> silver-slate highlight
        if (s < 0.28) {
          shadeIdx = lum > 0.84 ? 6 : lum > 0.58 ? 5 : 4;
        } else if (s < 0.76) {
          if (lum > 0.90) shadeIdx = 7;
          else if (spotNoise > 0.15) shadeIdx = lum > 0.55 ? 5 : 4;
          else if (spotNoise > -0.45) shadeIdx = lum > 0.58 ? 3 : 2;
          else shadeIdx = lum > 0.55 ? 2 : 1;
        } else {
          shadeIdx = lum > 0.65 ? 1 : 0;
        }
      }

      // Faint animated shimmer ripple across scales + crisp twin eye accents near s ~ 0.085
      void time;
      const isEye =
        !isFin && !isCrest && s >= 0.065 && s <= 0.115 && alphaNorm >= 0.56 && alphaNorm <= 0.78;
      if (isEye) {
        charBuf[idx] = RAMP.length - 1;
        fishBuf[idx] = 2;
        shadeBuf[idx] = 5;
      } else {
        shadeBuf[idx] = shadeIdx;
      }
    };

    const drawKoiMesh = (
      which: 0 | 1,
      theta: number,
      time: number,
      rx: number,
      ry: number,
      zAmp: number,
      fishLen: number,
      maxW: number
    ) => {
      const fishKind: 1 | 2 = which === 0 ? 1 : 2;
      const swimFreq = 5.4;
      const phaseOffset = which === 0 ? 0 : 2.3;

      // Sample 26 base spine nodes backward along orbital arc so body bends naturally in turns
      const BASE_NODES = 26;
      const dsWorld = fishLen / (BASE_NODES - 1);
      const baseSpine: Vec3[] = new Array(BASE_NODES);
      let th = theta;
      baseSpine[0] = evalOrbitPoint(th, which, focus.x, focus.y, rx, ry, zAmp);

      for (let i = 1; i < BASE_NODES; i++) {
        // Adaptive step along trajectory derivative preserves constant body length
        const eps = 0.015;
        const pFwd = evalOrbitPoint(th + eps, which, focus.x, focus.y, rx, ry, zAmp);
        const pBck = evalOrbitPoint(th - eps, which, focus.x, focus.y, rx, ry, zAmp);
        const speed = Math.max(25, Math.hypot(pFwd.x - pBck.x, pFwd.y - pBck.y) / (2 * eps));
        th -= dsWorld / speed;
        baseSpine[i] = evalOrbitPoint(th, which, focus.x, focus.y, rx, ry, zAmp);
      }

      // Apply traveling S-wave swimming displacement perpendicular to curved spine
      const spine: Vec3[] = new Array(BASE_NODES);
      for (let i = 0; i < BASE_NODES; i++) {
        const s = i / (BASE_NODES - 1);
        const prev = baseSpine[Math.max(0, i - 1)];
        const next = baseSpine[Math.min(BASE_NODES - 1, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const mag = Math.max(1e-4, Math.hypot(tx, ty));
        // Lateral vector in XY plane
        const latX = -ty / mag;
        const latY = tx / mag;

        const env = 0.08 + 0.92 * Math.pow(s, 1.72);
        const wave = Math.sin(time * swimFreq - s * 6.8 + phaseOffset);
        const amp = maxW * 0.62 * env * wave;

        spine[i] = {
          x: baseSpine[i].x + latX * amp,
          y: baseSpine[i].y + latY * amp,
          z: baseSpine[i].z + Math.sin(time * 2.1 + s * 2.2 + phaseOffset) * 4.5,
        };
      }

      // Dense interpolation along spine -> crisp 3D cross-sections + fins + forked tail
      const SUB_STEPS = 54;
      for (let step = 0; step < SUB_STEPS; step++) {
        const s = step / (SUB_STEPS - 1);
        const fIdx = s * (BASE_NODES - 1);
        const i0 = Math.min(BASE_NODES - 2, Math.floor(fIdx));
        const frac = fIdx - i0;

        const cx = spine[i0].x + (spine[i0 + 1].x - spine[i0].x) * frac;
        const cy = spine[i0].y + (spine[i0 + 1].y - spine[i0].y) * frac;
        const cz = spine[i0].z + (spine[i0 + 1].z - spine[i0].z) * frac;

        const pPrev = spine[Math.max(0, i0)];
        const pNext = spine[Math.min(BASE_NODES - 1, i0 + 1)];
        const dx = pNext.x - pPrev.x;
        const dy = pNext.y - pPrev.y;
        const dz = pNext.z - pPrev.z;
        const dMag = Math.max(1e-4, Math.hypot(dx, dy, dz));
        const tx = dx / dMag;
        const ty = dy / dMag;
        const tz = dz / dMag;

        // Orthonormal lateral frame (Lx_axis, Ly_axis) and up normal (Ux, Uy, Uz)
        const xyMag = Math.max(1e-4, Math.hypot(tx, ty));
        const latX = -ty / xyMag;
        const latY = tx / xyMag;
        const latZ = 0;

        // Up = cross(T, Lat)
        const upX = ty * latZ - tz * latY;
        const upY = tz * latX - tx * latZ;
        const upZ = tx * latY - ty * latX;

        if (s < 0.80) {
          // 1. Volumetric Koi Body Cross-Section
          const wRadius = koiHalfWidth(s, maxW);
          const hRadius = wRadius * 0.86;
          const RINGS = 13;

          for (let rIdx = 0; rIdx < RINGS; rIdx++) {
            const alpha = ((rIdx / (RINGS - 1)) - 0.5) * 1.48 * Math.PI; // -0.74pi .. +0.74pi
            const sa = Math.sin(alpha);
            const ca = Math.cos(alpha);
            const alphaNorm = Math.abs(alpha) / (0.74 * Math.PI);

            const px = cx + latX * (sa * wRadius) + upX * (ca * hRadius);
            const py = cy + latY * (sa * wRadius) + upY * (ca * hRadius);
            const pz = cz + latZ * (sa * wRadius) + upZ * (ca * hRadius);

            const nx = latX * sa + upX * ca;
            const ny = latY * sa + upY * ca;
            const nz = latZ * sa + upZ * ca;
            const nMag = Math.max(1e-4, Math.hypot(nx, ny, nz));

            plotSample(
              px,
              py,
              pz,
              nx / nMag,
              ny / nMag,
              nz / nMag,
              fishKind,
              s,
              alphaNorm,
              false,
              false,
              time
            );
          }

          // 2. Sculpted Dorsal Fin Crest (s in 0.28 .. 0.62)
          if (s >= 0.28 && s <= 0.62) {
            const df = Math.sin(((s - 0.28) / 0.34) * Math.PI);
            const finH = maxW * 0.34 * df;
            const sway = Math.sin(time * swimFreq - s * 7.2 + phaseOffset) * 3.0;
            const ridgeSteps = 3;
            for (let k = 1; k <= ridgeSteps; k++) {
              const fracH = k / ridgeSteps;
              const px = cx + upX * (hRadius + finH * fracH) + latX * sway * fracH;
              const py = cy + upY * (hRadius + finH * fracH) + latY * sway * fracH;
              const pz = cz + upZ * (hRadius + finH * fracH);
              plotSample(px, py, pz, upX, upY, Math.max(0.55, upZ), fishKind, s, 0.05, true, true, time);
            }
          }

          // 3. Swept Left & Right Pectoral Fins (s in 0.22 .. 0.42)
          if (s >= 0.22 && s <= 0.42) {
            const pf = (s - 0.22) / 0.20;
            const finEnv = Math.sin(pf * Math.PI);
            const finReach = maxW * 0.96 * Math.pow(finEnv, 0.7);
            const scull = Math.sin(time * swimFreq * 0.92 - 1.3 + phaseOffset) * 0.18;

            for (const side of [-1, 1]) {
              const spanSteps = 5;
              for (let k = 1; k <= spanSteps; k++) {
                const kf = k / spanSteps;
                const latOff = side * (wRadius * 0.85 + finReach * kf);
                const sweepBack = kf * finReach * (0.45 + scull);
                const px = cx + latX * latOff + tx * sweepBack - upX * (kf * 3.5);
                const py = cy + latY * latOff + ty * sweepBack - upY * (kf * 3.5);
                const pz = cz + latZ * latOff + tz * sweepBack - upZ * (kf * 3.5);
                plotSample(px, py, pz, upX * 0.7, upY * 0.7, 0.82, fishKind, s, 0.9, true, false, time);
              }
            }
          }
        } else {
          // 4. Graceful Forked Bilobed Caudal Tail (s in 0.80 .. 1.0)
          const tf = (s - 0.80) / 0.20;
          const flare = maxW * (0.16 + 0.96 * Math.pow(tf, 0.85));
          const innerNotch = tf > 0.35 ? flare * 0.32 * Math.pow((tf - 0.35) / 0.65, 1.2) : 0;

          for (const side of [-1, 1]) {
            const wingSteps = 6;
            for (let k = 0; k < wingSteps; k++) {
              const kf = k / (wingSteps - 1);
              const offset = innerNotch + (flare - innerNotch) * kf;
              // Gently billowing vertical edge of tail silk
              const flutter = Math.sin(time * swimFreq - s * 8.4 + side * 0.7 + phaseOffset) * 4.5 * tf;
              const px = cx + latX * (side * offset) + upX * flutter;
              const py = cy + latY * (side * offset) + upY * flutter;
              const pz = cz + latZ * (side * offset) + upZ * Math.cos(kf * 1.4) * 3.0;
              plotSample(px, py, pz, upX * 0.5, upY * 0.5, 0.86, fishKind, s, kf, true, false, time);
            }
          }
        }
      }

      // Return tail tip coordinates for occasional ASCII water beads
      const tail = spine[BASE_NODES - 1];
      return { x: tail.x, y: tail.y, z: tail.z };
    };

    const renderFrame = (time: number, nowMs: number) => {
      zBuf.fill(-1e9);
      charBuf.fill(-1);
      fishBuf.fill(0);

      // Update gentle orbital focal point (slow autonomous glide + soft pointer harmony)
      const autoX = width * (0.54 + 0.14 * Math.sin(time * 0.19));
      const autoY = height * (0.48 + 0.11 * Math.cos(time * 0.23));
      const targetX =
        pointer.active && nowMs - pointer.lastMove < 12000
          ? autoX * 0.42 + Math.max(width * 0.18, Math.min(width * 0.82, pointer.x)) * 0.58
          : autoX;
      const targetY =
        pointer.active && nowMs - pointer.lastMove < 12000
          ? autoY * 0.42 + Math.max(height * 0.18, Math.min(height * 0.82, pointer.y)) * 0.58
          : autoY;

      focus.x += (targetX - focus.x) * 0.032;
      focus.y += (targetY - focus.y) * 0.032;

      const minDim = Math.min(width, height);
      const rx = Math.max(145, Math.min(width * 0.36, minDim * 0.42));
      const ry = Math.max(115, Math.min(height * 0.34, minDim * 0.33));
      const zAmp = 95;
      const fishLen = Math.max(165, Math.min(275, minDim * 0.31));
      const maxW = fishLen * 0.165;
      const theta = time * 0.52;

      const tail1 = drawKoiMesh(0, theta, time, rx, ry, zAmp, fishLen, maxW);
      const tail2 = drawKoiMesh(1, theta, time, rx, ry, zAmp, fishLen, maxW);

      // Spawn delicate ASCII water ripples every ~220ms while animating
      if (!paused && nowMs - lastRippleSpawn > 220) {
        lastRippleSpawn = nowMs;
        if (ripples.length > 26) ripples.splice(0, ripples.length - 26);
        ripples.push({ x: tail1.x, y: tail1.y, born: nowMs, life: 1350, phase: Math.random() * 3 });
        ripples.push({ x: tail2.x, y: tail2.y, born: nowMs, life: 1350, phase: Math.random() * 3 });
      }

      // Stamp fading water beads only on empty cells behind both fish
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const age = nowMs - rp.born;
        if (age > rp.life) {
          ripples.splice(i, 1);
          continue;
        }
        const tNorm = age / rp.life;
        const c = Math.floor((rp.x + Math.sin(age * 0.004 + rp.phase) * 6) / CELL_W);
        const r = Math.floor((rp.y + Math.cos(age * 0.003 + rp.phase) * 5) / CELL_H);
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        const idx = r * cols + c;
        if (fishBuf[idx] === 0) {
          fishBuf[idx] = 3;
          charBuf[idx] = tNorm < 0.35 ? 11 : tNorm < 0.7 ? 12 : 13; // 'o', '°', '·'
          shadeBuf[idx] = tNorm < 0.35 ? 0 : tNorm < 0.7 ? 1 : 2;
        }
      }

      const isDark = readIsDark();
      const pal = isDark ? PALETTE_DARK : PALETTE_LIGHT;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = width < 640 ? 0.62 : 0.92;
      ctx.font = '600 11px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'top';

      let lastStyle = '';
      for (let r = 0; r < rows; r++) {
        const rowOff = r * cols;
        const py = r * CELL_H;
        for (let c = 0; c < cols; c++) {
          const idx = rowOff + c;
          const fk = fishBuf[idx];
          if (fk === 0) continue;

          const sh = shadeBuf[idx];
          const style =
            fk === 1
              ? pal.vermilion[sh]
              : fk === 2
                ? pal.sumi[sh]
                : pal.ripple[sh];

          if (style !== lastStyle) {
            ctx.fillStyle = style;
            lastStyle = style;
          }

          const chCode = charBuf[idx];
          const ch =
            chCode === 11
              ? 'o'
              : chCode === 12
                ? '°'
                : chCode === 13
                  ? '·'
                  : RAMP[chCode] ?? '*';
          ctx.fillText(ch, c * CELL_W, py);
        }
      }

      ctx.restore();
    };

    let simTime = 1.4; // Pleasant starting diagonal Yin-Yang pose
    let rafId = 0;
    let lastFrameMs = performance.now();

    const loop = (nowMs: number) => {
      rafId = 0;
      if (paused || document.hidden) return;
      const dt = nowMs - lastFrameMs;
      if (dt >= 32) {
        // Clamp dt so tab switches never cause big orbital jumps
        simTime += Math.min(0.06, dt * 0.001);
        lastFrameMs = nowMs;
        renderFrame(simTime, nowMs);
      }
      rafId = requestAnimationFrame(loop);
    };

    // Initial paint immediately
    renderFrame(simTime, performance.now());
    if (!paused && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    }

    const onPointerMove = (e: PointerEvent) => {
      pointer.active = true;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastMove = performance.now();
    };

    const onVisibility = () => {
      if (!document.hidden && !paused && !rafId) {
        lastFrameMs = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };

    const onToggleMotion = () => {
      paused = !paused;
      try {
        localStorage.setItem('koi-paused', paused ? '1' : '0');
      } catch {}
      window.dispatchEvent(new CustomEvent('koi-motion-state', { detail: { paused } }));
      if (!paused && !rafId && !document.hidden) {
        lastFrameMs = performance.now();
        rafId = requestAnimationFrame(loop);
      } else {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        renderFrame(simTime, performance.now());
      }
    };

    const onResize = () => {
      resize();
      renderFrame(simTime, performance.now());
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('toggle-koi-motion', onToggleMotion);
    document.addEventListener('visibilitychange', onVisibility);

    const meta = document.querySelector('meta[name="color-scheme"]');
    const mo = new MutationObserver(() => renderFrame(simTime, performance.now()));
    if (meta) mo.observe(meta, { attributes: true, attributeFilter: ['content'] });

    const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = () => renderFrame(simTime, performance.now());
    darkMq.addEventListener('change', onMq);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('toggle-koi-motion', onToggleMotion);
      document.removeEventListener('visibilitychange', onVisibility);
      mo.disconnect();
      darkMq.removeEventListener('change', onMq);
    };
  }, []);

  return (
    <canvas
      id="ascii-koi-canvas"
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none select-none"
      style={{ zIndex: 30 }}
    />
  );
}
