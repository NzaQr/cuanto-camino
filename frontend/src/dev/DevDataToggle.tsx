import React from 'react';
import { DEV_DATASETS, devDataset, type DevDataset } from './fixtures.ts';

const LABELS: Record<DevDataset | 'demo', string> = {
  demo: 'Demo data',
  worst: 'Worst case',
  empty: 'Empty',
  one: 'One',
  huge: 'Huge',
};

/**
 * Dev-only switch between the real data and the stress datasets in
 * fixtures.ts. The choice lives in `?data=`, so a reload keeps it. The page
 * reloads on a switch because the datasets feed initial state.
 */
function DevDataToggle() {
  const current = devDataset ?? 'demo';

  function pick(next: DevDataset | 'demo') {
    if (next === current) return;
    const url = new URL(window.location.href);
    if (next === 'demo') url.searchParams.delete('data');
    else url.searchParams.set('data', next);
    window.location.assign(url.toString());
  }

  return (
    <div
      role="radiogroup"
      aria-label="Dev data"
      style={{
        position: 'fixed',
        left: '50%',
        top: 'calc(8px + env(safe-area-inset-top, 0px))',
        transform: 'translateX(-50%)',
        zIndex: 2147483600,
        display: 'flex',
        maxWidth: 'calc(100vw - 16px)',
        overflowX: 'auto',
        scrollbarWidth: 'none',
        gap: 2,
        padding: 3,
        borderRadius: 999,
        background: '#e5e5e5',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        font: '12px system-ui, sans-serif',
      }}
    >
      {(['demo', ...DEV_DATASETS] as const).map((key) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={current === key}
          onClick={() => pick(key)}
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            border: 'none',
            background: current === key ? '#fff' : 'transparent',
            color: '#171717',
            font: 'inherit',
            cursor: 'pointer',
            transition: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {LABELS[key]}
        </button>
      ))}
    </div>
  );
}

export default DevDataToggle;
