import React, { useEffect, useMemo, useRef, useState } from 'react';

const LEVELS = [-3, -1, 1, 3];
const NORM = Math.sqrt(10); // Unit average symbol energy for 16-QAM

interface SymbolSample {
  txI: number;
  txQ: number;
  nI: number;
  nQ: number;
}

function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? ans : 2 - ans;
}

function generateDeterministicBatch(seedStart: number, count: number): SymbolSample[] {
  let s = seedStart >>> 0;
  const rand = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return (s + 0.5) / 4294967296;
  };
  const gauss = () => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const out: SymbolSample[] = [];
  for (let i = 0; i < count; i++) {
    const txI = LEVELS[Math.floor(rand() * 4)];
    const txQ = LEVELS[Math.floor(rand() * 4)];
    out.push({ txI, txQ, nI: gauss(), nQ: gauss() });
  }
  return out;
}

function sliceLevel(v: number): number {
  if (v < -2) return -3;
  if (v < 0) return -1;
  if (v < 2) return 1;
  return 3;
}

export default function QamConstellationVisualizer() {
  const [snrDb, setSnrDb] = useState(18);
  const [loPhaseDeg, setLoPhaseDeg] = useState(12);
  const [pilotEqualize, setPilotEqualize] = useState(false);
  const [seed, setSeed] = useState(2026);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const batch = useMemo(() => generateDeterministicBatch(seed, 384), [seed]);

  const sim = useMemo(() => {
    const esN0 = Math.pow(10, snrDb / 10);
    const sigma = NORM / Math.sqrt(2 * esN0);
    const rad = ((pilotEqualize ? loPhaseDeg * 0.08 : loPhaseDeg) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    let symErrors = 0;
    let evmSqSum = 0;

    const points = batch.map((s) => {
      const rotI = s.txI * cosR - s.txQ * sinR;
      const rotQ = s.txI * sinR + s.txQ * cosR;
      const rxI = rotI + s.nI * sigma;
      const rxQ = rotQ + s.nQ * sigma;
      const decI = sliceLevel(rxI);
      const decQ = sliceLevel(rxQ);
      const err = decI !== s.txI || decQ !== s.txQ;
      if (err) symErrors++;
      evmSqSum += (rxI - s.txI) ** 2 + (rxQ - s.txQ) ** 2;
      return { rxI, rxQ, err };
    });

    const ser = (symErrors / batch.length) * 100;
    const evmPct = (Math.sqrt(evmSqSum / (batch.length * 10)) * 100);
    // Theoretical AWGN 16-QAM symbol error probability (ideal phase)
    const p1d = 1.5 * 0.5 * erfcApprox(Math.sqrt(esN0 / 10));
    const theoSer = (1 - Math.pow(1 - p1d, 2)) * 100;

    return { points, ser, evmPct, theoSer };
  }, [batch, snrDb, loPhaseDeg, pilotEqualize]);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.min(canvas.clientWidth || 360, 420);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      const styles = getComputedStyle(document.documentElement);
      const bg = styles.getPropertyValue('--bg-subtle').trim() || '#f0eee9';
      const border = styles.getPropertyValue('--border').trim() || '#dcd8ce';
      const ink = styles.getPropertyValue('--ink').trim() || '#131720';
      const inkMuted = styles.getPropertyValue('--ink-muted').trim() || '#444c5c';
      const accent = styles.getPropertyValue('--secondary').trim() || '#2b5b8c';
      const errColor = styles.getPropertyValue('--private-ink').trim() || '#7a4b10';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      const pad = 28;
      const span = size - pad * 2;
      const mapCoord = (v: number) => pad + ((v + 4.8) / 9.6) * span;

      // Decision boundaries at -2, 0, +2
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      for (const b of [-2, 0, 2]) {
        const p = mapCoord(b);
        ctx.beginPath();
        ctx.moveTo(p, pad);
        ctx.lineTo(p, size - pad);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pad, p);
        ctx.lineTo(size - pad, p);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Axes
      ctx.strokeStyle = inkMuted;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mapCoord(0), pad);
      ctx.lineTo(mapCoord(0), size - pad);
      ctx.moveTo(pad, mapCoord(0));
      ctx.lineTo(size - pad, mapCoord(0));
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Received samples
      for (const pt of sim.points) {
        const x = mapCoord(pt.rxI);
        const y = mapCoord(-pt.rxQ);
        if (x < pad || x > size - pad || y < pad || y > size - pad) continue;
        if (pt.err) {
          // Cross marker for symbol error (not color alone)
          ctx.strokeStyle = errColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x - 3, y - 3);
          ctx.lineTo(x + 3, y + 3);
          ctx.moveTo(x + 3, y - 3);
          ctx.lineTo(x - 3, y + 3);
          ctx.stroke();
        } else {
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.arc(x, y, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Ideal 16-QAM centroids
      for (const iVal of LEVELS) {
        for (const qVal of LEVELS) {
          const x = mapCoord(iVal);
          const y = mapCoord(-qVal);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x - 3.5, y - 3.5, 7, 7);
        }
      }

      // Axis labels
      ctx.fillStyle = inkMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('In-Phase (I)', size - pad, mapCoord(0) - 6);
      ctx.textAlign = 'left';
      ctx.fillText('Quadrature (Q)', mapCoord(0) + 6, pad + 10);
    };

    draw();
    const ro = new ResizeObserver(draw);
    if (canvasRef.current) ro.observe(canvasRef.current);

    const observer = new MutationObserver(draw);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) observer.observe(meta, { attributes: true, attributeFilter: ['content'] });

    return () => {
      ro.disconnect();
      observer.disconnect();
    };
  }, [sim]);

  return (
    <section
      id="qam-constellation"
      className="card-surface p-5 sm:p-7 space-y-6 scroll-mt-24"
      aria-labelledby="vis-qam-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <span
            className="inline-block text-xs font-mono px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--secondary-soft)', color: 'var(--secondary)' }}
          >
            Wireless Baseband &amp; SDR · 16-QAM
          </span>
          <h2 id="vis-qam-title" className="text-xl sm:text-2xl font-bold">
            16-QAM Constellation &amp; LO Phase-Offset Visualizer
          </h2>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
            Explore how AWGN noise and Local Oscillator (LO) carrier phase rotation degrade 16-QAM decision boundaries —
            reflecting the over-the-air 450 MHz USRP SDR and IEEE 802.11a pilot phase-tracking pipelines.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSeed((s) => s + 137)}
          className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer shrink-0"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          Resample 384 symbols
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-6 flex justify-center">
          <div className="w-full max-w-[380px] rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`16-QAM constellation diagram at ${snrDb} dB SNR and ${loPhaseDeg} degrees LO phase offset with ${sim.ser.toFixed(1)}% symbol error rate`}
              className="w-full aspect-square block"
            />
            <div className="px-3 py-2 text-[0.72rem] font-mono flex flex-wrap justify-between gap-2 border-t" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-subtle)' }}>
              <span>□ Ideal · ● Correct · ✕ Error</span>
              <span>Dashed = ML boundaries</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-6 space-y-4">
          <div className="rounded-xl p-4 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
            <div className="flex justify-between text-xs font-mono">
              <label htmlFor="qam-snr" style={{ color: 'var(--ink)' }}>
                Channel SNR (E_s / N_0)
              </label>
              <span style={{ color: 'var(--accent)' }}>{snrDb.toFixed(1)} dB</span>
            </div>
            <input
              id="qam-snr"
              type="range"
              min="8"
              max="28"
              step="0.5"
              value={snrDb}
              onChange={(e) => setSnrDb(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
          </div>

          <div className="rounded-xl p-4 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
            <div className="flex justify-between text-xs font-mono">
              <label htmlFor="qam-phase" style={{ color: 'var(--ink)' }}>
                Carrier LO Phase Offset
              </label>
              <span style={{ color: 'var(--accent)' }}>{loPhaseDeg > 0 ? `+${loPhaseDeg}°` : `${loPhaseDeg}°`}</span>
            </div>
            <input
              id="qam-phase"
              type="range"
              min="-35"
              max="35"
              step="1"
              value={loPhaseDeg}
              onChange={(e) => setLoPhaseDeg(parseInt(e.target.value, 10))}
              className="w-full cursor-pointer"
            />
          </div>

          <label
            className="flex items-center justify-between gap-3 rounded-xl p-4 border cursor-pointer"
            style={{
              backgroundColor: pilotEqualize ? 'var(--success-bg)' : 'var(--bg-subtle)',
              borderColor: pilotEqualize ? 'var(--success-border)' : 'var(--border)',
            }}
          >
            <div>
              <span className="text-sm font-semibold block" style={{ color: 'var(--ink)' }}>
                Pilot Phase Derotation / ZF Equalization
              </span>
              <span className="text-xs block mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Compensates residual LO rotation using known pilot subcarriers
              </span>
            </div>
            <input
              type="checkbox"
              checked={pilotEqualize}
              onChange={(e) => setPilotEqualize(e.target.checked)}
              className="w-5 h-5 cursor-pointer"
            />
          </label>

          <dl className="grid grid-cols-3 gap-2.5" aria-live="polite">
            <div className="rounded-lg p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
              <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>Empirical SER</dt>
              <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: sim.ser > 5 ? 'var(--private-ink)' : 'var(--success-ink)' }}>
                {sim.ser.toFixed(1)}%
              </dd>
            </div>
            <div className="rounded-lg p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
              <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>Ideal AWGN SER</dt>
              <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: 'var(--ink)' }}>
                {sim.theoSer.toFixed(2)}%
              </dd>
            </div>
            <div className="rounded-lg p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
              <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>RMS EVM</dt>
              <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: 'var(--ink)' }}>
                {sim.evmPct.toFixed(1)}%
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
