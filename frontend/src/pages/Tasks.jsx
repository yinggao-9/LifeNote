import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createTask, exportIcs, listTasks, quickAdd } from '../api/tasks';
import { listPostponements } from '../api/boards';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import {
  formatDateDisplay,
  formatInstant,
  shortTime,
  todayString,
  toDateString,
} from '../utils/format';
import { onDataChanged } from '../utils/events';
import { useToast } from '../context/ToastContext';
import TaskCard from '../components/TaskCard';
import TaskFormModal from '../components/TaskFormModal';
import SegmentedControl from '../components/SegmentedControl';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';

const STATUS_OPTIONS = ['TODO', 'DONE', 'CANCELLED', 'POSTPONED'];

// Tasks: filterable list of tasks plus the postpone history log.
export default function Tasks() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'history' ? 'history' : 'list');

  // List view state. Backend defaults to "today only" when range is omitted.
  const [from, setFrom] = useState(todayString());
  const [to, setTo] = useState(todayString());
  const [status, setStatus] = useState('');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // History view state.
  const now = new Date();
  const [histFrom, setHistFrom] = useState(toDateString(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [histTo, setHistTo] = useState(toDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
  const [postponements, setPostponements] = useState([]);
  const [histLoading, setHistLoading] = useState(true);

  const [quickText, setQuickText] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState(null);
  const [formBusy, setFormBusy] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listTasks({ from, to, status: status || undefined });
      setTasks(rows);
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [from, to, status]);

  const loadHistory = useCallback(async () => {
    setHistLoading(true);
    setError('');
    try {
      setPostponements(await listPostponements({ from: histFrom, to: histTo }));
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load postponements.');
    } finally {
      setHistLoading(false);
    }
  }, [histFrom, histTo]);

  useEffect(() => {
    if (tab === 'list') loadList();
    else loadHistory();
  }, [tab, loadList, loadHistory]);

  useEffect(() => {
    return onDataChanged(() => {
      if (tab === 'list') loadList();
      else loadHistory();
    });
  }, [tab, loadList, loadHistory]);

  function changeTab(value) {
    setTab(value);
    const next = new URLSearchParams(params);
    if (value === 'history') next.set('tab', 'history');
    else next.delete('tab');
    setParams(next, { replace: true });
  }

  async function handleQuickAdd(e) {
    e.preventDefault();
    if (!quickText.trim()) return;
    setQuickBusy(true);
    setError('');
    try {
      const res = await quickAdd(quickText.trim());
      if (res.status === 'OK') {
        setQuickText('');
        toast.success('Task created.');
        loadList();
      } else {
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
      loadList();
    } finally {
      setFormBusy(false);
    }
  }

  async function handleExport() {
    setError('');
    try {
      const blob = await exportIcs({ from, to });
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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Tasks</h1>
        <SegmentedControl
          value={tab}
          onChange={changeTab}
          options={[
            { value: 'list', label: 'List' },
            { value: 'history', label: 'Postpone log' },
          ]}
        />
      </div>

      <div className="mt-4">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
      </div>

      {tab === 'list' ? (
        <>
          <form onSubmit={handleQuickAdd} className="mt-2 flex gap-2">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              maxLength={500}
              placeholder='Quick add, e.g. "buy milk tomorrow at 10am"'
              className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm shadow-sm transition focus:border-zinc-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={quickBusy}
              className="shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
            >
              {quickBusy ? '...' : 'Add'}
            </button>
          </form>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="text-xs font-medium text-zinc-500">
              From
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-zinc-500">
              To
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-zinc-500">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm focus:border-zinc-900 focus:outline-none"
              >
                <option value="">All</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setFormInitial(null);
                setFormOpen(true);
              }}
              className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50"
            >
              New task
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50"
            >
              Export .ics
            </button>
          </div>

          {loading ? (
            <Spinner />
          ) : tasks.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="No tasks in this range" hint="Try widening the date range." />
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              {tasks.map((task) => (
                <TaskCard key={task.id} task={task} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-zinc-500">
            History of moved tasks, filtered by the original due date.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs font-medium text-zinc-500">
              From
              <input
                type="date"
                value={histFrom}
                onChange={(e) => setHistFrom(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-zinc-500">
              To
              <input
                type="date"
                value={histTo}
                onChange={(e) => setHistTo(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
          </div>

          {histLoading ? (
            <Spinner />
          ) : postponements.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="No postponements in this range" />
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              {postponements.map((row) => (
                <div
                  key={row.id}
                  className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <span className="rounded-full bg-warn-50 px-2 py-0.5 text-xs font-medium text-warn-700">
                      {formatDateDisplay(row.oldDueDate)}
                      {row.oldDueTime ? ` ${shortTime(row.oldDueTime)}` : ''}
                    </span>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-zinc-400">
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                    <span className="rounded-full bg-ok-50 px-2 py-0.5 text-xs font-medium text-ok-700">
                      {formatDateDisplay(row.newDueDate)}
                      {row.newDueTime ? ` ${shortTime(row.newDueTime)}` : ''}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">Recorded {formatInstant(row.createdAt)}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setParams({ task: row.taskId })}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50"
                    >
                      Old entry
                    </button>
                    <button
                      type="button"
                      onClick={() => setParams({ task: row.newTaskId })}
                      className="rounded-lg border border-zinc-900 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-black"
                    >
                      New copy
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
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
    </div>
  );
}
