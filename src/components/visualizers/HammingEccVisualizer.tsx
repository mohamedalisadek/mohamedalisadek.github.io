import React, { useMemo, useState } from 'react';

const BIT_LABELS = [
  { pos: 1, name: 'p1', kind: 'parity', covers: [1, 3, 5, 7] },
  { pos: 2, name: 'p2', kind: 'parity', covers: [2, 3, 6, 7] },
  { pos: 3, name: 'd1', kind: 'data', covers: [] },
  { pos: 4, name: 'p3', kind: 'parity', covers: [4, 5, 6, 7] },
  { pos: 5, name: 'd2', kind: 'data', covers: [] },
  { pos: 6, name: 'd3', kind: 'data', covers: [] },
  { pos: 7, name: 'd4', kind: 'data', covers: [] },
] as const;

export default function HammingEccVisualizer() {
  const [dataBits, setDataBits] = useState<[number, number, number, number]>([1, 0, 1, 1]);
  const [noiseMask, setNoiseMask] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);

  const codec = useMemo(() => {
    const [d1, d2, d3, d4] = dataBits;
    const p1 = d1 ^ d2 ^ d4;
    const p2 = d1 ^ d3 ^ d4;
    const p3 = d2 ^ d3 ^ d4;
    const encoded = [p1, p2, d1, p3, d2, d3, d4];
    const received = encoded.map((b, i) => b ^ noiseMask[i]);

    const s1 = received[0] ^ received[2] ^ received[4] ^ received[6];
    const s2 = received[1] ^ received[2] ^ received[5] ^ received[6];
    const s3 = received[3] ^ received[4] ^ received[5] ^ received[6];
    const syndrome = s1 + (s2 << 1) + (s3 << 2);

    const corrected = [...received];
    if (syndrome >= 1 && syndrome <= 7) {
      corrected[syndrome - 1] ^= 1;
    }

    const decodedData = [corrected[2], corrected[4], corrected[5], corrected[6]];
    const errorCount = noiseMask.reduce((acc, v) => acc + v, 0);
    const exactMatch = decodedData.every((b, idx) => b === dataBits[idx]);

    return { encoded, received, s1, s2, s3, syndrome, corrected, decodedData, errorCount, exactMatch };
  }, [dataBits, noiseMask]);

  const toggleData = (idx: number) => {
    setDataBits((prev) => {
      const next = [...prev] as [number, number, number, number];
      next[idx] = next[idx] ^ 1;
      return next;
    });
  };

  const toggleNoise = (idx: number) => {
    setNoiseMask((prev) => prev.map((v, i) => (i === idx ? v ^ 1 : v)));
  };

  const injectSingleError = () => {
    const bitIdx = Math.floor(Math.random() * 7);
    setNoiseMask(Array.from({ length: 7 }, (_, i) => (i === bitIdx ? 1 : 0)));
  };

  const injectDoubleError = () => {
    const a = Math.floor(Math.random() * 7);
    let b = Math.floor(Math.random() * 7);
    while (b === a) b = (b + 1) % 7;
    setNoiseMask(Array.from({ length: 7 }, (_, i) => (i === a || i === b ? 1 : 0)));
  };

  const randomizeData = () => {
    setDataBits([
      Math.round(Math.random()),
      Math.round(Math.random()),
      Math.round(Math.random()),
      Math.round(Math.random()),
    ]);
    setNoiseMask([0, 0, 0, 0, 0, 0, 0]);
  };

  const statusMeta =
    codec.errorCount === 0
      ? {
          badge: 'Channel Clean (Syndrome 000)',
          detail: 'Zero channel errors detected. All three even-parity equations hold.',
          bg: 'var(--success-bg)',
          ink: 'var(--success-ink)',
          border: 'var(--success-border)',
        }
      : codec.errorCount === 1
        ? {
            badge: `1-Bit Error Pinpointed & Corrected (Bit #${codec.syndrome})`,
            detail: `Syndrome (${codec.s3}${codec.s2}${codec.s1})₂ = ${codec.syndrome} locates the flipped bit and restores the exact original 4-bit message.`,
            bg: 'var(--accent-soft)',
            ink: 'var(--accent)',
            border: 'var(--accent)',
          }
        : {
            badge: `${codec.errorCount}-Bit Burst Error — Exceeds Hamming (7,4) SEC Limit`,
            detail: `Minimum Hamming distance d_min = 3 guarantees single-error correction. With ${codec.errorCount} flipped bits, the syndrome points to bit #${codec.syndrome || '0'} and miscorrects.`,
            bg: 'var(--private-bg)',
            ink: 'var(--private-ink)',
            border: 'var(--private-border)',
          };

  return (
    <section
      id="hamming-ecc"
      className="card-surface p-5 sm:p-7 space-y-6 scroll-mt-24"
      aria-labelledby="vis-hamming-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <span
            className="inline-block text-xs font-mono px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--secondary-soft)', color: 'var(--secondary)' }}
          >
            Information Theory &amp; Coding · Hamming (7,4)
          </span>
          <h2 id="vis-hamming-title" className="text-xl sm:text-2xl font-bold">
            Error-Correcting Code Interactive Codec
          </h2>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
            Toggle input data bits to watch parity encoding update live, then tap any transmitted bit in the noisy
            channel to inject errors and observe syndrome decoding (d_min = 3, single-error correcting).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={randomizeData}
            className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            Random 4-bit
          </button>
          <button
            type="button"
            onClick={injectSingleError}
            className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
          >
            Flip 1 bit
          </button>
          <button
            type="button"
            onClick={injectDoubleError}
            className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--private-bg)', borderColor: 'var(--private-border)', color: 'var(--private-ink)' }}
          >
            Flip 2 bits
          </button>
          <button
            type="button"
            onClick={() => setNoiseMask([0, 0, 0, 0, 0, 0, 0])}
            className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
          >
            Clear noise
          </button>
        </div>
      </div>

      {/* Step 1: Data Input */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl p-4 border space-y-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">1. Input Message (4 Data Bits)</h3>
            <span className="text-xs font-mono" style={{ color: 'var(--ink-subtle)' }}>Tap to toggle</span>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {dataBits.map((bit, i) => (
              <button
                key={i}
                type="button"
                onClick={() => toggleData(i)}
                aria-pressed={bit === 1}
                className="tap-target flex flex-col items-center justify-center py-2.5 rounded-lg border font-mono cursor-pointer transition-colors"
                style={{
                  backgroundColor: bit === 1 ? 'var(--accent)' : 'var(--surface)',
                  color: bit === 1 ? 'var(--accent-contrast)' : 'var(--ink)',
                  borderColor: bit === 1 ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <span className="text-[0.7rem] opacity-80">d{i + 1}</span>
                <span className="text-lg font-bold">{bit}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Parity Equations */}
        <div className="rounded-xl p-4 border space-y-2.5" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-semibold">2. Even-Parity Generator Equations</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
            <div className="rounded-lg p-2.5 border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <div style={{ color: 'var(--ink-subtle)' }}>p1 = d1 ⊕ d2 ⊕ d4</div>
              <div className="text-base font-bold mt-1" style={{ color: 'var(--secondary)' }}>p1 = {codec.encoded[0]}</div>
            </div>
            <div className="rounded-lg p-2.5 border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <div style={{ color: 'var(--ink-subtle)' }}>p2 = d1 ⊕ d3 ⊕ d4</div>
              <div className="text-base font-bold mt-1" style={{ color: 'var(--secondary)' }}>p2 = {codec.encoded[1]}</div>
            </div>
            <div className="rounded-lg p-2.5 border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <div style={{ color: 'var(--ink-subtle)' }}>p3 = d2 ⊕ d3 ⊕ d4</div>
              <div className="text-base font-bold mt-1" style={{ color: 'var(--secondary)' }}>p3 = {codec.encoded[3]}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Step 3: Noisy Channel (Interactive 7-bit tap row) */}
      <div className="rounded-xl p-4 border space-y-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">3. Transmitted 7-Bit Codeword — Tap Any Bit to Inject Noise</h3>
          <span className="text-xs font-mono" style={{ color: 'var(--ink-subtle)' }}>
            Tx: {codec.encoded.join('')} → Rx: {codec.received.join('')}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {BIT_LABELS.map((meta, idx) => {
            const flipped = noiseMask[idx] === 1;
            const isSyndromeTarget = codec.syndrome === meta.pos;
            return (
              <button
                key={meta.pos}
                type="button"
                onClick={() => toggleNoise(idx)}
                aria-pressed={flipped}
                aria-label={`Bit position ${meta.pos} (${meta.name}), received value ${codec.received[idx]}${flipped ? ', corrupted by noise' : ''}`}
                className="tap-target flex flex-col items-center justify-center py-2.5 px-1 rounded-lg border font-mono cursor-pointer relative"
                style={{
                  backgroundColor: flipped
                    ? 'var(--private-bg)'
                    : meta.kind === 'parity'
                      ? 'var(--secondary-soft)'
                      : 'var(--surface)',
                  borderColor: isSyndromeTarget
                    ? 'var(--accent)'
                    : flipped
                      ? 'var(--private-border)'
                      : 'var(--border)',
                  borderWidth: isSyndromeTarget || flipped ? '2px' : '1px',
                  color: flipped ? 'var(--private-ink)' : 'var(--ink)',
                }}
              >
                <span className="text-[0.65rem]" style={{ color: 'var(--ink-subtle)' }}>
                  #{meta.pos} {meta.name}
                </span>
                <span className="text-base sm:text-lg font-bold">{codec.received[idx]}</span>
                <span className="text-[0.62rem] font-semibold">
                  {flipped ? 'FLIP' : meta.kind === 'parity' ? 'PAR' : 'DATA'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 4: Syndrome & Recovery */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch" aria-live="polite">
        <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="text-xs font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>Syndrome (s3 s2 s1)₂</div>
          <div className="text-2xl font-bold font-mono mt-1" style={{ color: 'var(--ink)' }}>
            {codec.s3}{codec.s2}{codec.s1} <span className="text-sm font-normal" style={{ color: 'var(--ink-muted)' }}>= bit #{codec.syndrome}</span>
          </div>
        </div>

        <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="text-xs font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>Recovered Output</div>
          <div className="text-2xl font-bold font-mono mt-1" style={{ color: codec.exactMatch ? 'var(--success-ink)' : 'var(--private-ink)' }}>
            {codec.decodedData.join(' ')}
            <span className="text-xs font-normal ml-2" style={{ color: 'var(--ink-muted)' }}>
              ({codec.exactMatch ? 'Matches input' : 'Mismatch'})
            </span>
          </div>
        </div>

        <div
          className="rounded-xl p-4 border flex flex-col justify-center"
          style={{ backgroundColor: statusMeta.bg, borderColor: statusMeta.border, color: statusMeta.ink }}
        >
          <div className="text-xs font-mono font-bold">{statusMeta.badge}</div>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {statusMeta.detail}
          </p>
        </div>
      </div>
    </section>
  );
}
