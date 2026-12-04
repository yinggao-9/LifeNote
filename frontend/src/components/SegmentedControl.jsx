// Pill-style segmented control (visual precedent: the old list/calendar toggle).
export default function SegmentedControl({ options, value, onChange, size = 'md' }) {
  return (
    <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={
              'flex items-center gap-1.5 rounded-lg font-medium transition ' +
              (size === 'sm' ? 'px-2.5 py-1 text-xs ' : 'px-3.5 py-1.5 text-sm ') +
              (active
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-800')
            }
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
