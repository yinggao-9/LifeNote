import { useCallback, useEffect, useState } from 'react';
import { listReminders, markReminderRead } from '../api/reminders';
import { formatDateDisplay, formatInstant } from '../utils/format';
import Sheet from './Sheet';

// Bell with unread badge plus the reminder panel: deadline and evening
// reminders created by the scheduler. Tapping a row marks it read.
export default function ReminderBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const rows = await listReminders();
      setItems(rows.slice(0, 30));
      setUnread(rows.filter((r) => !r.read).length);
      setError('');
    } catch {
      // keep the last known state; the badge simply stops updating
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5 * 60_000);
    return () => clearInterval(id);
  }, [refresh]);

  async function handleOpen() {
    setOpen(true);
    setLoading(true);
    await refresh();
    setLoading(false);
  }

  async function handleRead(row) {
    if (row.read) return;
    try {
      await markReminderRead(row.id);
      await refresh();
    } catch {
      setError('Could not mark this reminder as read.');
    }
  }

  async function handleReadAll() {
    try {
      for (const row of items.filter((r) => !r.read)) {
        await markReminderRead(row.id);
      }
      await refresh();
    } catch {
      setError('Could not mark all reminders as read.');
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Reminders"
        title="Reminders"
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-800"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 2.25a4.25 4.25 0 0 0-4.25 4.25v2.4L3.25 11.4a.75.75 0 0 0 .66 1.12h10.18a.75.75 0 0 0 .66-1.12l-1.5-2.5V6.5A4.25 4.25 0 0 0 9 2.25Z" />
          <path d="M7.4 14.55a1.75 1.75 0 0 0 3.2 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-semibold leading-none text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        variant="bottom"
        title="Reminders"
        subtitle={unread > 0 ? `${unread} unread` : 'All caught up'}
        headerRight={
          unread > 0 ? (
            <button
              type="button"
              onClick={handleReadAll}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Mark all read
            </button>
          ) : null
        }
      >
        {error && (
          <p className="mb-3 rounded-2xl border border-warn-100 bg-warn-50 px-4 py-2.5 text-sm text-warn-700">
            {error}
          </p>
        )}
        {loading && items.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-400">Loading...</p>
        ) : items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-200 px-4 py-8 text-center text-sm text-zinc-400">
            No reminders yet. Deadline and evening check-in reminders will
            appear here.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => handleRead(row)}
                  className={
                    'w-full rounded-2xl border px-4 py-3 text-left transition ' +
                    (row.read
                      ? 'border-zinc-100 bg-white hover:bg-zinc-50'
                      : 'border-zinc-200 bg-info-50/50 hover:bg-info-50')
                  }
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold ' +
                        (row.type === 'DEADLINE'
                          ? 'bg-warn-50 text-warn-700'
                          : 'bg-info-50 text-info-700')
                      }
                    >
                      {row.type === 'DEADLINE' ? 'Due soon' : 'Evening'}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {formatDateDisplay(row.remindForDate)}
                    </span>
                    {!row.read && (
                      <span className="ml-auto h-2 w-2 rounded-full bg-zinc-900" />
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-zinc-900">{row.title}</p>
                  {row.body && (
                    <p className="mt-0.5 text-xs text-zinc-500">{row.body}</p>
                  )}
                  <p className="mt-1 text-[11px] text-zinc-400">{formatInstant(row.createdAt)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}
