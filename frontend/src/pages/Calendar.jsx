import { useCallback, useEffect, useState } from 'react';
import { listTasks } from '../api/tasks';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import { daysInMonth, formatDateDisplay, monthString, parseDate, todayString } from '../utils/format';
import { onDataChanged } from '../utils/events';
import TaskCard from '../components/TaskCard';
import Sheet from '../components/Sheet';
import Spinner from '../components/Spinner';
import ErrorBanner from '../components/ErrorBanner';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Month calendar; tapping a day opens its tasks in a centered dialog.
export default function Calendar() {
  const [month, setMonth] = useState(monthString(new Date()));
  const [monthTasks, setMonthTasks] = useState([]);
  const [selectedDay, setSelectedDay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const days = daysInMonth(month);
      const rows = await listTasks({ from: days[0], to: days[days.length - 1] });
      setMonthTasks(rows);
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  useEffect(() => onDataChanged(loadMonth), [loadMonth]);

  function shiftMonth(delta) {
    const d = parseDate(`${month}-01`);
    d.setMonth(d.getMonth() + delta);
    setMonth(monthString(d));
    setSelectedDay(null);
  }

  // Group month tasks by due date for the calendar cells.
  const byDay = {};
  for (const task of monthTasks) {
    (byDay[task.dueDate] ||= []).push(task);
  }
  const dayList = daysInMonth(month);
  const firstWeekday = (parseDate(dayList[0]).getDay() + 6) % 7; // Monday-first offset.
  const monthDate = parseDate(`${month}-01`);
  const selectedTasks = selectedDay ? byDay[selectedDay] || [] : [];

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Calendar</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              setMonth(monthString(new Date()));
              setSelectedDay(null);
            }}
            className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3l5 5-5 5" />
            </svg>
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
          {/* Horizontal scroll keeps the 7 columns usable on phones. */}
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
                      'min-h-20 bg-white p-1.5 text-left align-top transition ' +
                      (selectedDay === day ? 'bg-info-50/70 ring-2 ring-inset ring-zinc-900' : 'hover:bg-zinc-50')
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

          <Sheet
            open={Boolean(selectedDay)}
            onClose={() => setSelectedDay(null)}
            variant="center"
            title={selectedDay ? formatDateDisplay(selectedDay) : ''}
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
