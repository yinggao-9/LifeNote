import { useEffect, useRef, useState } from 'react';

const ROW_H = 36; // px, must match the row height classes below
const VISIBLE_ROWS = 5;

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
const QUICK = ['09:00', '12:00', '18:00', '21:00'];

function Wheel({ items, index, onIndexChange }) {
  const ref = useRef(null);
  const timer = useRef(null);

  // Center the selected row when the picker opens.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = index * ROW_H;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleScroll() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const next = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ROW_H)));
      if (next !== index) onIndexChange(next);
      // snap exactly onto the row after the scroll stops
      if (Math.abs(el.scrollTop - next * ROW_H) > 1) {
        el.scrollTo({ top: next * ROW_H, behavior: 'smooth' });
      }
    }, 90);
  }

  function handleClick(i) {
    ref.current?.scrollTo({ top: i * ROW_H, behavior: 'smooth' });
    onIndexChange(i);
  }

  return (
    <div
      ref={ref}
      onScroll={handleScroll}
      className="scroll-slim h-[180px] overflow-y-auto snap-y snap-mandatory"
      style={{ scrollPaddingBlock: `${(VISIBLE_ROWS - 1) / 2 * ROW_H}px` }}
    >
      <div style={{ paddingBlock: `${(VISIBLE_ROWS - 1) / 2 * ROW_H}px` }}>
        {items.map((item, i) => (
          <button
            key={item}
            type="button"
            onClick={() => handleClick(i)}
            className={
              'block w-full snap-center text-center text-lg transition ' +
              (i === index
                ? 'font-semibold text-zinc-900'
                : 'text-zinc-400 hover:text-zinc-600')
            }
            style={{ height: ROW_H, lineHeight: `${ROW_H}px` }}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

// Wheel-style time picker replacing the browser's native time input
// (which is awkward to scroll on some platforms).
// Value: 'HH:mm' or '' when no time is set. onChange receives the same.
export default function TimePicker({ value, onChange, optional = true, label }) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState('09');
  const [minute, setMinute] = useState('00');

  function openPicker() {
    if (value) {
      const [h, m] = value.slice(0, 5).split(':');
      setHour(HOURS.includes(h) ? h : '09');
      setMinute(MINUTES.includes(m) ? m : '00');
    } else {
      setHour('09');
      setMinute('00');
    }
    setOpen(true);
  }

  function apply(h, m) {
    onChange(`${h}:${m}`);
    setOpen(false);
  }

  return (
    <div>
      {label && <span className="block text-sm font-medium text-zinc-700">{label}</span>}
      <button
        type="button"
        onClick={openPicker}
        className={
          'mt-1.5 flex w-full items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm transition focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 ' +
          (value ? 'text-zinc-900' : 'text-zinc-400')
        }
      >
        {value || 'No time'}
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-zinc-400">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 4.5V8l2.5 1.5" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-xs rounded-3xl bg-white p-5 shadow-2xl animate-pop">
            <h3 className="text-center text-sm font-semibold text-zinc-900">Select time</h3>

            <div className="relative mt-3">
              {/* highlight band behind the two wheels */}
              <div
                className="pointer-events-none absolute inset-x-2 rounded-xl bg-zinc-100"
                style={{
                  top: `${(VISIBLE_ROWS - 1) / 2 * ROW_H}px`,
                  height: ROW_H,
                }}
              />
              <div className="relative grid grid-cols-2 gap-2">
                <Wheel items={HOURS} index={HOURS.indexOf(hour)} onIndexChange={(i) => setHour(HOURS[i])} />
                <Wheel items={MINUTES} index={MINUTES.indexOf(minute)} onIndexChange={(i) => setMinute(MINUTES[i])} />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {QUICK.map((t) => {
                const active = t === `${hour}:${minute}`;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      const [h, m] = t.split(':');
                      setHour(h);
                      setMinute(m);
                      apply(h, m);
                    }}
                    className={
                      'rounded-full px-3 py-1 text-xs font-medium transition ' +
                      (active
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200')
                    }
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2">
              {optional && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="rounded-xl border border-zinc-200 px-3.5 py-2 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => apply(hour, minute)}
                className="flex-1 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
