import { useCallback, useEffect, useState } from 'react';
import { exportIcs, listTasks } from '../api/tasks';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import {
  daysInMonth,
  daysInWeek,
  monthString,
  parseDate,
  todayString,
  toDateString,
} from '../utils/format';
import { onDataChanged } from '../utils/events';
import SegmentedControl from '../components/SegmentedControl';
import TaskCard from '../components/TaskCard';
import Sheet from '../components/Sheet';
import Spinner from '../components/Spinner';
import ErrorBanner from '../components/ErrorBanner';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Month grid and week agenda over the same task range. Tapping a day opens
// its tasks in a centered dialog, tapping a task opens the detail sheet.
export default function Calendar() {
  const [view, setView] = useState('month');
  const [anchor, setAnchor] = useState(todayString());
  const [tasks, setTasks] = useState([]);
  const [selectedDay, setSelectedDay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const month = monthString(parseDate(anchor));
  const dayList = view === 'month' ? daysInMonth(month) : daysInWeek(anchor);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listTasks({ from: dayList[0], to: dayList[dayList.length - 1] });
      setTasks(rows);
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
    // dayList is derived from view + anchor, so those are the real triggers.
  }, [view, anchor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => onDataChanged(load), [load]);

  function shift(delta) {
    setSelectedDay(null);
    const d = parseDate(anchor);
    if (view === 'month') {
      d.setDate(1);
      d.setMonth(d.getMonth() + delta);
    } else {
      d.setDate(d.getDate() + 7 * delta);
    }
    setAnchor(toDateString(d));
  }

  // Download the visible month/week as an .ics file.
  async function handleExport() {
    setError('');
    try {
      const blob = await exportIcs({ from: dayList[0], to: dayList[dayList.length - 1] });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lifenote.ics';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Export failed.');
    }
  }

  // Group tasks by due date for both views.
  const byDay = {};
  for (const task of tasks) {
    (byDay[task.dueDate] ||= []).push(task);
  }
  const firstWeekday = (parseDate(dayList[0]).getDay() + 6) % 7; // Monday-first offset.
  const periodLabel =
    view === 'month'
      ? parseDate(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : `${parseDate(dayList[0]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ` +
        `${parseDate(dayList[6]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  const selectedTasks = selectedDay ? byDay[selectedDay] || [] : [];
  // Like Home's Today button: only offer the jump back when we are not there.
  const onCurrentPeriod = dayList.includes(todayString());

  return (
    <div>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Calendar</h1>
        <p className="mt-1 text-sm text-zinc-500">{periodLabel}</p>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <SegmentedControl
          options={[
            { value: 'month', label: 'Month' },
            { value: 'week', label: 'Week' },
          ]}
          value={view}
          onChange={(next) => {
            setView(next);
            setSelectedDay(null);
          }}
          size="sm"
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label={view === 'month' ? 'Previous month' : 'Previous week'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </button>
          {!onCurrentPeriod && (
            <button
              type="button"
              onClick={() => {
                setAnchor(todayString());
                setSelectedDay(null);
              }}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              {view === 'month' ? 'This month' : 'Today'}
            </button>
          )}
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label={view === 'month' ? 'Next month' : 'Next week'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3l5 5-5 5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            Export .ics
          </button>
        </div>
      </div>

      <div className="mt-4">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <>
          {view === 'month' ? (
            /* Horizontal scroll keeps the 7 columns usable on phones. */
            <div className="mt-2 overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
              <div className="grid min-w-[560px] grid-cols-7 gap-px bg-zinc-100">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="bg-white px-2 py-2 text-center text-xs font-medium text-zinc-400">
                    {d}
                  </div>
                ))}
                {Array.from({ length: firstWeekday }).map((_, i) => (
                  <div key={`pad-${i}`} className="bg-zinc-50/60 p-2" />
                ))}
                {dayList.map((day) => {
                  const items = byDay[day] || [];
                  const isToday = day === todayString();
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day === selectedDay ? null : day)}
                      className={
                        'min-h-20 p-1.5 text-left align-top transition ' +
                        (selectedDay === day
                          ? 'bg-info-50/70 ring-2 ring-inset ring-zinc-900'
                          : 'bg-white hover:bg-zinc-50')
                      }
                    >
                      <span
                        className={
                          'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ' +
                          (isToday ? 'bg-zinc-900 text-white' : 'text-zinc-600')
                        }
                      >
                        {parseDate(day).getDate()}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {items.slice(0, 3).map((task) => (
                          <div
                            key={task.id}
                            className={
                              'truncate rounded-md px-1.5 py-0.5 text-xs ' +
                              (task.status === 'DONE'
                                ? 'bg-ok-50 text-ok-700'
                                : task.status === 'CANCELLED'
                                  ? 'bg-zinc-100 text-zinc-400 line-through'
                                  : task.status === 'POSTPONED'
                                    ? 'bg-warn-50 text-warn-700'
                                    : 'bg-info-50 text-info-700')
                            }
                          >
                            {task.title}
                          </div>
                        ))}
                        {items.length > 3 && (
                          <div className="px-1 text-xs text-zinc-400">+{items.length - 3} more</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Week agenda: one row per day, tasks as cards that open the detail sheet. */
            <div className="mt-2 space-y-2">
              {dayList.map((day) => {
                const items = byDay[day] || [];
                const isToday = day === todayString();
                return (
                  <div
                    key={day}
                    className={
                      'rounded-2xl border bg-white p-3 shadow-sm ' +
                      (isToday ? 'border-zinc-900/30' : 'border-zinc-200/80')
                    }
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDay(day === selectedDay ? null : day)}
                      className="flex w-full items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={
                            'text-sm font-semibold ' +
                            (isToday ? 'text-zinc-900' : 'text-zinc-700')
                          }
                        >
                          {parseDate(day).toLocaleDateString(undefined, {
                            weekday: 'long',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        {isToday && (
                          <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Today
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {items.length > 0
                          ? `${items.length} task${items.length > 1 ? 's' : ''}`
                          : 'No tasks'}
                      </span>
                    </button>
                    {items.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {items.slice(0, 4).map((task) => (
                          <TaskCard key={task.id} task={task} />
                        ))}
                        {items.length > 4 && (
                          <button
                            type="button"
                            onClick={() => setSelectedDay(day)}
                            className="w-full rounded-xl border border-dashed border-zinc-200 py-1.5 text-xs font-medium text-zinc-500 transition hover:bg-zinc-50"
                          >
                            +{items.length - 4} more
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Sheet
            open={Boolean(selectedDay)}
            onClose={() => setSelectedDay(null)}
            variant="center"
            title={selectedDay ? parseDate(selectedDay).toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric' }) : ''}
          >
            {selectedTasks.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-zinc-200 px-4 py-6 text-center text-sm text-zinc-400">
                No tasks on this day.
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedTasks.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            )}
          </Sheet>
        </>
      )}
    </div>
  );
}
