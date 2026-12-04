import { NavLink } from 'react-router-dom';

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

const TABS = [
  {
    to: '/',
    label: 'Home',
    end: true,
    icon: (
      <svg {...iconProps}>
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5.5 9.5V20a1 1 0 0 0 1 1H10v-5.5h4V21h3.5a1 1 0 0 0 1-1V9.5" />
      </svg>
    ),
  },
  {
    to: '/tasks',
    label: 'Tasks',
    icon: (
      <svg {...iconProps}>
        <path d="M9 6h11M9 12h11M9 18h11" />
        <path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
      </svg>
    ),
  },
  {
    to: '/calendar',
    label: 'Calendar',
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="5" width="18" height="16" rx="2.5" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    to: '/me',
    label: 'Me',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20c1.2-3.2 3.8-5 7-5s5.8 1.8 7 5" />
      </svg>
    ),
  },
];

// Fixed bottom tab bar — the app's only navigation (mobile app style).
export default function TabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto grid max-w-2xl grid-cols-4 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              'relative flex flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[11px] font-medium transition ' +
              (isActive ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-600')
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={
                    'flex h-8 w-14 items-center justify-center rounded-full transition ' +
                    (isActive ? 'bg-zinc-900 text-white' : '')
                  }
                >
                  {tab.icon}
                </span>
                {tab.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
