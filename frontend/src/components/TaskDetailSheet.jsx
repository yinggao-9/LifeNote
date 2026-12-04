import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getTask, postponeTask, setTaskStatus, updateTask } from '../api/tasks';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import { formatDateDisplay, formatInstant, shortTime } from '../utils/format';
import { emitDataChanged } from '../utils/events';
import { useToast } from '../context/ToastContext';
import Sheet from './Sheet';
import StatusBadge from './StatusBadge';
import TaskFormModal from './TaskFormModal';
import PostponeModal from './PostponeModal';
import Spinner from './Spinner';
import ErrorBanner from './ErrorBanner';

// Task detail as a bottom sheet, deep-linked with ?task=<id>.
// Full field set, source documents, status actions and postpone.
export default function TaskDetailSheet() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const id = params.get('task');
  const open = Boolean(id);

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [postponeOpen, setPostponeOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const setParam = useCallback(
    (key, value) => {
      const next = new URLSearchParams(params);
      if (value === null) next.delete(key);
      else next.set(key, value);
      setParams(next);
    },
    [params, setParams]
  );

  const close = useCallback(() => setParam('task', null), [setParam]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      setTask(await getTask(id));
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load the task.');
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (open) load();
    else {
      setTask(null);
      setEditOpen(false);
      setPostponeOpen(false);
    }
  }, [open, load]);

  async function changeStatus(status) {
    setBusy(true);
    setError('');
    try {
      // TaskResponse from this endpoint has no sources; keep the loaded ones.
      const updated = await setTaskStatus(id, status);
      setTask((prev) => ({ ...updated, sources: prev.sources }));
      toast.success(status === 'DONE' ? 'Marked as done.' : 'Status updated.');
      emitDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Status change failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEdit(payload) {
    setBusy(true);
    try {
      const updated = await updateTask(id, payload);
      setTask((prev) => ({ ...updated, sources: prev.sources }));
      setEditOpen(false);
      toast.success('Changes saved.');
      emitDataChanged();
    } finally {
      setBusy(false);
    }
  }

  function handlePostponeDone(newCopy) {
    setPostponeOpen(false);
    // Postpone creates a copy on the new date; show that copy.
    toast.success('Task postponed. Viewing the new copy.');
    setParam('task', newCopy.id);
    emitDataChanged();
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      variant="center"
      title={task ? task.title : 'Task'}
      subtitle={
        task
          ? `Due ${formatDateDisplay(task.dueDate)}${task.dueTime ? ` at ${shortTime(task.dueTime)}` : ''}`
          : undefined
      }
      headerRight={task && <StatusBadge value={task.status} />}
    >
      {loading ? (
        <Spinner />
      ) : !task ? (
        <ErrorBanner message={error || 'Task not found.'} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={task.source} />
            {task.status !== 'DONE' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => changeStatus('DONE')}
                className="rounded-xl bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
              >
                Mark done
              </button>
            )}
            {task.status === 'DONE' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => changeStatus('TODO')}
                className="rounded-xl bg-info-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-info-700 disabled:opacity-50"
              >
                Reopen
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Edit
            </button>
            {task.status !== 'POSTPONED' && task.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => setPostponeOpen(true)}
                className="rounded-xl border border-warn-200 bg-warn-50 px-3.5 py-2 text-sm font-medium text-warn-700 transition hover:bg-warn-100"
              >
                Postpone
              </button>
            )}
            {task.status !== 'CANCELLED' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => changeStatus('CANCELLED')}
                className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2 text-sm font-medium text-danger-700 transition hover:bg-danger-100 disabled:opacity-50"
              >
                Cancel task
              </button>
            )}
          </div>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError('')} />
          </div>

          {task.postponedFromTaskId && (
            <div className="mt-2 rounded-xl border border-warn-100 bg-warn-50 px-4 py-3 text-sm text-warn-700">
              This task was postponed from an earlier date.{' '}
              <button
                type="button"
                onClick={() => setParam('task', task.postponedFromTaskId)}
                className="font-medium underline underline-offset-2"
              >
                View the original entry
              </button>
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5">
              <h3 className="text-sm font-semibold text-zinc-700">Details</h3>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Place</dt>
                  <dd className="text-zinc-900">{task.place || '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Completed at</dt>
                  <dd className="text-zinc-900">{formatInstant(task.completedAt) || '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Created at</dt>
                  <dd className="text-zinc-900">{formatInstant(task.createdAt)}</dd>
                </div>
              </dl>

              <h3 className="mt-5 text-sm font-semibold text-zinc-700">Documents to bring</h3>
              {task.documentsToBring && task.documentsToBring.length > 0 ? (
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-zinc-700">
                  {task.documentsToBring.map((doc, i) => (
                    <li key={i}>{doc}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-zinc-400">None listed.</p>
              )}

              <h3 className="mt-5 text-sm font-semibold text-zinc-700">Notes</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-700">{task.notes || '-'}</p>
            </div>

            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5">
              <h3 className="text-sm font-semibold text-zinc-700">Source material</h3>
              <p className="mt-1 text-xs text-zinc-400">
                File links are temporary and expire 10 minutes after loading.
              </p>
              {task.sources && task.sources.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {task.sources.map((src) => (
                    <li
                      key={src.documentId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-800">{src.filename || 'Pasted text'}</p>
                        <p className="text-xs text-zinc-400">{src.contentType}</p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => setParams({ doc: src.documentId })}
                          className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 transition hover:bg-zinc-50"
                        >
                          Document
                        </button>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-ai-100 bg-ai-50 px-2 py-1 text-xs text-ai-700 transition hover:bg-ai-100"
                          >
                            Open file
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-zinc-400">No linked documents.</p>
              )}
            </div>
          </div>

          <TaskFormModal
            open={editOpen}
            initial={task}
            busy={busy}
            onClose={() => setEditOpen(false)}
            onSubmit={handleEdit}
          />
          <PostponeModal
            open={postponeOpen}
            task={task}
            postpone={postponeTask}
            onClose={() => setPostponeOpen(false)}
            onDone={handlePostponeDone}
          />
        </>
      )}
    </Sheet>
  );
}
