import { useState } from 'react';

// Cartoon avatar from DiceBear (free, no API key), seeded by the user's
// name so every account keeps the same picture. If the request fails
// (offline PWA), it falls back to a local gradient SVG.
const DICEBEAR = 'https://api.dicebear.com/9.x/adventurer/svg';

const PALETTES = [
  ['#6366f1', '#a855f7'],
  ['#0ea5e9', '#22d3ee'],
  ['#f59e0b', '#f43f5e'],
  ['#10b981', '#84cc16'],
  ['#8b5cf6', '#ec4899'],
  ['#3b82f6', '#06b6d4'],
];

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function GradientFallback({ name, className }) {
  const h = hashCode(name || '?');
  const [c1, c2] = PALETTES[h % PALETTES.length];
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 rounded-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`av-${h}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#av-${h})`} />
    </svg>
  );
}

export default function Avatar({ name = '?', className = 'h-8 w-8' }) {
  const [failed, setFailed] = useState(false);
  const key = name || '?';

  if (failed) return <GradientFallback name={key} className={className} />;

  return (
    <img
      src={`${DICEBEAR}?seed=${encodeURIComponent(key)}`}
      alt=""
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full bg-zinc-100 object-cover ${className}`}
    />
  );
}
