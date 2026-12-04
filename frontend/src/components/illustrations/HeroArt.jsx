// Line-art illustration for the auth pages: a notebook with a checklist
// next to a small calendar. Soft accent colors so it reads like a picture
// behind the form without fighting it.
export default function HeroArt({ className = '' }) {
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="200" cy="200" r="152" stroke="#a1a1aa" strokeOpacity="0.35" />

      {/* notebook page with checklist rows */}
      <g transform="rotate(-8 200 190)">
        <rect x="118" y="104" width="172" height="206" rx="12" fill="#ffffff" stroke="#52525b" />
        <rect x="146" y="126" width="36" height="9" rx="4.5" fill="#18181b" stroke="none" />
        <line x1="146" y1="158" x2="262" y2="158" stroke="#a1a1aa" />
        <line x1="146" y1="188" x2="262" y2="188" stroke="#a1a1aa" />
        <line x1="146" y1="218" x2="230" y2="218" stroke="#a1a1aa" />
        <path d="M146 252l8 8 14-16" stroke="#22c55e" strokeWidth="2.5" />
        <line x1="182" y1="254" x2="262" y2="254" stroke="#a1a1aa" />
        <path d="M146 282l8 8 14-16" stroke="#22c55e" strokeWidth="2.5" />
        <line x1="182" y1="284" x2="238" y2="284" stroke="#a1a1aa" />
      </g>

      {/* small calendar card */}
      <g transform="translate(258 236) rotate(10)">
        <rect x="0" y="0" width="92" height="82" rx="12" fill="#eff6ff" stroke="#3b82f6" />
        <line x1="0" y1="24" x2="92" y2="24" stroke="#3b82f6" />
        <line x1="24" y1="0" x2="24" y2="13" stroke="#3b82f6" />
        <line x1="68" y1="0" x2="68" y2="13" stroke="#3b82f6" />
        <circle cx="28" cy="45" r="4.5" fill="#3b82f6" stroke="none" />
        <circle cx="47" cy="45" r="4.5" fill="#f59e0b" stroke="none" />
        <circle cx="66" cy="45" r="4.5" fill="#a78bfa" stroke="none" />
        <circle cx="28" cy="63" r="4.5" fill="#22c55e" stroke="none" />
        <circle cx="47" cy="63" r="4.5" fill="#3b82f6" stroke="none" opacity="0.5" />
      </g>

      {/* floating accents */}
      <path d="M74 112v22M63 123h22" stroke="#a78bfa" strokeWidth="2.5" />
      <path d="M322 104v18M313 113h18" stroke="#f59e0b" strokeWidth="2.5" />
      <circle cx="84" cy="306" r="7" stroke="#3b82f6" strokeWidth="2.5" />
      <circle cx="330" cy="342" r="10" stroke="#22c55e" strokeWidth="2.5" />
      <path d="M112 72l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fbbf24" stroke="none" opacity="0.85" />
    </svg>
  );
}
