import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getBoard } from '../api/boards';
import { createTask, quickAdd } from '../api/tasks';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import { formatDateDisplay, parseDate, todayString, toDateString } from '../utils/format';
import { onDataChanged } from '../utils/events';
import { useToast } from '../context/ToastContext';
import TaskCard from '../components/TaskCard';
import TaskFormModal from '../components/TaskFormModal';
import ComposerSheet from '../components/ComposerSheet';
import DocHistorySheet from '../components/DocHistorySheet';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';

const GROUPS = [
  { key: 'todoTasks', label: 'To do', dot: 'bg-info-500' },
  { key: 'doneTasks', label: 'Done', dot: 'bg-ok-500' },
  { key: 'postponedTasks', label: 'Postponed', dot: 'bg-warn-500' },
  { key: 'cancelledTasks', label: 'Cancelled', dot: 'bg-zinc-300' },
];

// Home: one day of tasks and the quick-add composer (text + AI extraction).
export default function Home() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [date, setDate] = useState(todayString());
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quickText, setQuickText] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState(null);
  const [formBusy, setFormBusy] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBoard(await getBoard(date));
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load the board.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => onDataChanged(loadBoard), [loadBoard]);

  // Legacy /documents links land here with ?history=1 — open the sheet once.
  useEffect(() => {
    if (params.get('history')) {
      setHistoryOpen(true);
      const next = new URLSearchParams(params);
      next.delete('history');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  function shiftDate(days) {
    setDate((d) => {
      const next = parseDate(d);
      next.setDate(next.getDate() + days);
      return toDateString(next);
    });
  }

  async function handleQuickAdd(e) {
    e.preventDefault();
    if (!quickText.trim()) {
      setFormInitial(null);
      setFormOpen(true);
      return;
    }
    setQuickBusy(true);
    setError('');
    try {
      const res = await quickAdd(quickText.trim());
      if (res.status === 'OK') {
        setQuickText('');
        toast.success('Task created.');
        loadBoard();
      } else {
        // Parser could not fill every field; open the form pre-filled
        // with whatever it did recognize.
        setFormInitial({
          title: res.title || '',
          dueDate: res.dueDate || todayString(),
          dueTime: res.dueTime || '',
        });
        setFormOpen(true);
      }
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Quick add failed.');
    } finally {
      setQuickBusy(false);
    }
  }

  async function handleCreate(payload) {
    setFormBusy(true);
    try {
      await createTask(payload);
      setFormOpen(false);
      setFormInitial(null);
      toast.success('Task created.');
      loadBoard();
    } finally {
      setFormBusy(false);
    }
  }

  const total = board?.total ?? 0;
  const done = board?.done ?? 0;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const isToday = date === todayString();

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            {isToday ? 'Today' : 'Day board'}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{formatDateDisplay(date)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Previous day"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </button>
          <label className="relative">
            <span className="sr-only">Jump to date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="h-9 w-[8.5rem] rounded-full border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 focus:border-zinc-900 focus:outline-none"
            />
          </label>
          {!isToday && (
            <button
              type="button"
              onClick={() => setDate(todayString())}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Next day"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3l5 5-5 5" />
            </svg>
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {/* Progress */}
      {board && (
        <div className="mt-5 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-900">
              {done} of {total} done
            </span>
            <span className="text-zinc-500">
              {pct}% · {board.postponed} postponed
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-zinc-700 to-zinc-900 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="mt-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm">
        <form onSubmit={handleQuickAdd} className="flex gap-2">
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            maxLength={500}
            placeholder='Quick add, e.g. "buy milk tomorrow at 10am"'
            className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm transition focus:border-zinc-900 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={quickBusy}
            className="shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
          >
            {quickBusy ? '...' : 'Add'}
          </button>
        </form>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-ai-100 bg-ai-50 px-3 py-2.5 text-sm font-medium text-ai-700 transition hover:bg-ai-100"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 2l1.2 3.3L12.5 6.5 9.2 7.7 8 11 6.8 7.7 3.5 6.5l3.3-1.2L8 2z" />
              <path d="M12.5 10.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6z" />
            </svg>
            AI drafts from photo or file
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50"
          >
            History
          </button>
        </div>
      </div>

      {/* Task groups */}
      {loading ? (
        <Spinner />
      ) : board ? (
        <div className="mt-6 space-y-5">
          {GROUPS.map((group) => {
            const items = board[group.key] || [];
            return (
              <section key={group.key}>
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${group.dot}`} />
                  <h2 className="text-sm font-semibold text-zinc-700">{group.label}</h2>
                  <span className="text-xs text-zinc-400">{items.length}</span>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {items.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-zinc-200 px-4 py-5 text-center text-xs text-zinc-400">
                      Empty
                    </p>
                  ) : (
                    items.map((task) => <TaskCard key={task.id} task={task} />)
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState title="No data for this day" />
        </div>
      )}

      <TaskFormModal
        open={formOpen}
        initial={formInitial}
        busy={formBusy}
        onClose={() => {
          setFormOpen(false);
          setFormInitial(null);
        }}
        onSubmit={handleCreate}
      />
      <ComposerSheet
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSubmitted={(res) => {
          setComposerOpen(false);
          const next = new URLSearchParams(params);
          next.set('doc', res.documentId);
          setParams(next);
        }}
      />
      <DocHistorySheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onPick={(docId) => {
          setHistoryOpen(false);
          const next = new URLSearchParams(params);
          next.set('doc', docId);
          setParams(next);
        }}
      />
    </div>
  );
}
