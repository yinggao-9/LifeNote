// Small line-art drawing for empty lists.
export default function EmptyArt({ className = 'mx-auto h-24 w-24' }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="22" y="16" width="64" height="84" rx="9" fill="#ffffff" />
      <line x1="36" y1="42" x2="72" y2="42" strokeOpacity="0.35" />
      <line x1="36" y1="58" x2="72" y2="58" strokeOpacity="0.35" />
      <line x1="36" y1="74" x2="58" y2="74" strokeOpacity="0.35" />
      <circle cx="82" cy="84" r="16" fill="#ffffff" />
      <line x1="93" y1="95" x2="105" y2="107" strokeOpacity="0.5" />
    </svg>
  );
}
