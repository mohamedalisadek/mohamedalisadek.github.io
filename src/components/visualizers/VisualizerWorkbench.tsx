import React, { useEffect, useState } from 'react';
import ManarWifiVisualizer from './ManarWifiVisualizer';
import OranArbiterVisualizer from './OranArbiterVisualizer';
import QamConstellationVisualizer from './QamConstellationVisualizer';
import HammingEccVisualizer from './HammingEccVisualizer';
import WedgeInterferometerVisualizer from './WedgeInterferometerVisualizer';

const LABS = [
  { id: 'manar-wifi', label: 'MANAR Lite Wi-Fi' },
  { id: 'oran-arbiter', label: 'O-RAN LP vs. QP' },
  { id: 'qam-constellation', label: '16-QAM SDR' },
  { id: 'hamming-ecc', label: 'Hamming (7,4)' },
  { id: 'wedge-interferometer', label: 'Wedge Optics' },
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
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Select interactive engineering visualizer"
          className="flex flex-wrap gap-x-5 gap-y-1"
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
                className="tap-target border-b-2 text-sm font-medium"
                style={{
                  color: isSelected ? 'var(--ink)' : 'var(--ink-muted)',
                  borderColor: isSelected ? 'var(--red)' : 'transparent',
                }}
              >
                {lab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-pressed={showAll}
          className="tap-target px-3.5 py-2 rounded border text-sm font-medium cursor-pointer self-start lg:self-auto shrink-0"
          style={{
            backgroundColor: showAll ? 'var(--secondary-soft)' : 'var(--surface-solid)',
            borderColor: showAll ? 'var(--secondary)' : 'var(--border)',
            color: showAll ? 'var(--secondary)' : 'var(--ink-muted)',
          }}
        >
          {showAll ? 'Show one lab' : 'Show all labs'}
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
