import React, { useEffect, useState } from 'react';
import ManarWifiVisualizer from './ManarWifiVisualizer';
import OranArbiterVisualizer from './OranArbiterVisualizer';
import QamConstellationVisualizer from './QamConstellationVisualizer';
import HammingEccVisualizer from './HammingEccVisualizer';
import WedgeInterferometerVisualizer from './WedgeInterferometerVisualizer';

const LABS = [
  { id: 'manar-wifi', num: '01', label: 'MANAR Lite Wi-Fi', tag: 'AI + Wireless' },
  { id: 'oran-arbiter', num: '02', label: 'O-RAN LP vs. QP', tag: 'Open RAN' },
  { id: 'qam-constellation', num: '03', label: '16-QAM SDR', tag: 'Wireless PHY' },
  { id: 'hamming-ecc', num: '04', label: 'Hamming (7,4)', tag: 'Coding' },
  { id: 'wedge-interferometer', num: '05', label: 'Wedge Optics', tag: 'Photonics' },
] as const;

type LabId = (typeof LABS)[number]['id'];

function resolveHash(): LabId {
  if (typeof window === 'undefined') return 'manar-wifi';
  const raw = window.location.hash.replace(/^#/, '');
  const found = LABS.find((l) => l.id === raw);
  return found ? found.id : 'manar-wifi';
}

export default function VisualizerWorkbench() {
  const [active, setActive] = useState<LabId>('manar-wifi');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setActive(resolveHash());
    const onHash = () => {
      setShowAll(false);
      setActive(resolveHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const selectLab = (id: LabId) => {
    setShowAll(false);
    setActive(id);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Frosted Instrument Switcher Bar */}
      <div className="prism-card p-3 sm:p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Select interactive engineering visualizer"
          className="flex flex-wrap gap-1.5"
        >
          {LABS.map((lab) => {
            const isSelected = !showAll && active === lab.id;
            return (
              <button
                key={lab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`panel-${lab.id}`}
                onClick={() => selectLab(lab.id)}
                className="tap-target inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-medium cursor-pointer transition-all"
                style={{
                  backgroundColor: isSelected ? 'var(--accent)' : 'var(--surface-solid)',
                  color: isSelected ? 'var(--accent-contrast)' : 'var(--ink-muted)',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <span
                  className="text-[0.68rem] font-mono px-1.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: isSelected
                      ? 'color-mix(in oklab, var(--accent-contrast) 18%, transparent)'
                      : 'var(--accent-soft)',
                    color: isSelected ? 'var(--accent-contrast)' : 'var(--ink-muted)',
                  }}
                >
                  {lab.num}
                </span>
                <span>{lab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-pressed={showAll}
          className="tap-target px-3.5 py-2 rounded-full border text-xs font-mono font-semibold cursor-pointer self-start lg:self-auto shrink-0"
          style={{
            backgroundColor: showAll ? 'var(--secondary-soft)' : 'var(--surface-solid)',
            borderColor: showAll ? 'var(--secondary)' : 'var(--border)',
            color: showAll ? 'var(--secondary)' : 'var(--ink-muted)',
          }}
        >
          {showAll ? 'Showing All 5' : 'Stack All 5'}
        </button>
      </div>

      {/* Active Instrument Panel(s) */}
      <div className="space-y-8">
        {(showAll || active === 'manar-wifi') && (
          <div id="panel-manar-wifi" role="tabpanel">
            <ManarWifiVisualizer />
          </div>
        )}
        {(showAll || active === 'oran-arbiter') && (
          <div id="panel-oran-arbiter" role="tabpanel">
            <OranArbiterVisualizer />
          </div>
        )}
        {(showAll || active === 'qam-constellation') && (
          <div id="panel-qam-constellation" role="tabpanel">
            <QamConstellationVisualizer />
          </div>
        )}
        {(showAll || active === 'hamming-ecc') && (
          <div id="panel-hamming-ecc" role="tabpanel">
            <HammingEccVisualizer />
          </div>
        )}
        {(showAll || active === 'wedge-interferometer') && (
          <div id="panel-wedge-interferometer" role="tabpanel">
            <WedgeInterferometerVisualizer />
          </div>
        )}
      </div>
    </div>
  );
}
