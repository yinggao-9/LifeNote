import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  cancelDocument,
  confirmDocument,
  deleteDocument,
  getDocument,
  reextractDocument,
} from '../api/documents';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import { formatInstant } from '../utils/format';
import { emitDataChanged } from '../utils/events';
import { useToast } from '../context/ToastContext';
import Sheet from './Sheet';
import StatusBadge from './StatusBadge';
import CandidateEditor from './CandidateEditor';
import ConfirmDialog from './ConfirmDialog';
import Spinner from './Spinner';
import ErrorBanner from './ErrorBanner';

// Review of one AI-extracted document as a full-height sheet,
// deep-linked with ?doc=<id>. Extracted text, editable drafts and the
// confirm / cancel / retry actions (migrated from the old DocumentDetail).
export default function CandidateReviewSheet() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const id = params.get('doc');
  const open = Boolean(id);
  const navigate = useNavigate();

  const [doc, setDoc] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // 'cancel' | 'delete'

  const setParam = useCallback(
    (key, value) => {
      const next = new URLSearchParams(params);
      if (value === null) next.delete(key);
      else next.set(key, value);
      setParams(next);
    },
    [params, setParams]
  );

  const close = useCallback(() => setParam('doc', null), [setParam]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await getDocument(id);
      setDoc(data);
      const cands = data.candidates || [];
      setCandidates(cands);
      setSelectedIds(new Set(cands.map((c) => c.id)));
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load the document.');
      setDoc(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (open) load();
    else {
      setDoc(null);
      setDialog(null);
    }
  }, [open, load]);

  function toggleCandidate(cid) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cid)) next.delete(cid);
      else next.add(cid);
      return next;
    });
  }

  function updateCandidate(updated) {
    setCandidates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }

  async function handleConfirm() {
    setBusy(true);
    setError('');
    try {
      // Send only the fields CandidateUpdateRequest accepts.
      const chosen = candidates
        .filter((c) => selectedIds.has(c.id))
        .map((c) => ({
          id: c.id,
          title: c.title,
          dueDate: c.dueDate,
          dueTime: c.dueTime,
          place: c.place,
          documentsToBring: c.documentsToBring,
          notes: c.notes,
        }));
      const res = await confirmDocument(id, chosen);
      toast.success(res.message);
      emitDataChanged();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Confirm failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    setBusy(true);
    setError('');
    try {
      await cancelDocument(id);
      setDialog(null);
      toast.success('Cancelled, nothing was saved.');
      emitDataChanged();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Cancel failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReextract() {
    setBusy(true);
    setError('');
    try {
      await reextractDocument(id);
      toast.success('Re-extraction finished.');
      emitDataChanged();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Re-extraction failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      await deleteDocument(id);
      emitDataChanged();
      close();
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Delete failed.');
      setBusy(false);
      setDialog(null);
    }
  }

  const editable = doc?.status === 'PENDING_CONFIRM';

  return (
    <Sheet
      open={open}
      onClose={close}
      variant="full"
      title={doc ? doc.filename || 'Pasted text' : 'AI task drafts'}
      subtitle={doc ? `Submitted ${formatInstant(doc.createdAt)}` : undefined}
      headerRight={
        doc && (
          <div className="flex items-center gap-1.5">
            <StatusBadge value={doc.docType} />
            <StatusBadge value={doc.status} />
          </div>
        )
      }
      footer={
        doc && (editable || doc.status === 'FAILED') ? (
          <div className="flex flex-wrap items-center gap-2">
            {(doc.status === 'FAILED' || editable) && (
              <button
                type="button"
                onClick={handleReextract}
                disabled={busy}
                className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
              >
                {doc.status === 'FAILED' ? 'Retry extraction' : 'Re-extract'}
              </button>
            )}
            {editable && (
              <>
                <button
                  type="button"
                  onClick={() => setDialog('cancel')}
                  disabled={busy}
                  className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2 text-sm font-medium text-danger-700 transition hover:bg-danger-100 disabled:opacity-50"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={busy || selectedIds.size === 0}
                  className="flex-1 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
                >
                  {busy ? 'Working...' : `Confirm ${selectedIds.size} task(s)`}
                </button>
              </>
            )}
          </div>
        ) : null
      }
    >
      {loading ? (
        <Spinner />
      ) : !doc ? (
        <ErrorBanner message={error || 'Document not found.'} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDialog('delete')}
              disabled={busy}
              className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-500 transition hover:bg-zinc-50 disabled:opacity-50"
            >
              Delete document
            </button>
            {doc.status === 'CONFIRMED' && (
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate('/tasks');
                }}
                className="rounded-xl bg-ok-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-ok-700"
              >
                View tasks
              </button>
            )}
          </div>

          {doc.errorMessage && (
            <div className="mt-4 rounded-xl border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-700">
              {doc.errorMessage}
            </div>
          )}
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError('')} />
          </div>

          <div className="mt-2 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-700">
                Task drafts ({candidates.length})
              </h3>
              {editable && (
                <p className="mt-1 text-xs text-zinc-400">
                  Review and edit each draft. Unchecked drafts are not saved when you confirm.
                </p>
              )}
              <div className="mt-3 space-y-4">
                {candidates.length === 0 ? (
                  <p className="text-sm text-zinc-400">No drafts were extracted.</p>
                ) : (
                  candidates.map((c) =>
                    editable ? (
                      <CandidateEditor
                        key={c.id}
                        candidate={c}
                        selected={selectedIds.has(c.id)}
                        onToggle={() => toggleCandidate(c.id)}
                        onChange={updateCandidate}
                      />
                    ) : (
                      <div key={c.id} className="rounded-2xl border border-zinc-200/80 bg-white p-4">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-zinc-900">{c.title}</p>
                          <StatusBadge value={c.status} />
                        </div>
                        <p className="mt-1 text-sm text-zinc-500">
                          {c.dueDate}
                          {c.dueTime ? ` ${c.dueTime.slice(0, 5)}` : ''}
                          {c.place ? ` - ${c.place}` : ''}
                        </p>
                      </div>
                    )
                  )
                )}
              </div>
            </div>

            {/* Images have no stored text (the model reads the picture
                itself); only show this card when there is text to show. */}
            {doc.rawText && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white p-5">
                <h3 className="text-sm font-semibold text-zinc-700">Extracted text</h3>
                <p className="scroll-slim mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap text-sm text-zinc-700">
                  {doc.rawText}
                </p>
              </div>
            )}

            {doc.sourceUrl && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white p-5">
                <h3 className="text-sm font-semibold text-zinc-700">
                  {doc.docType === 'IMAGE' ? 'Source image' : 'Source file'}
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Preview links expire 10 minutes after the page loads.
                </p>
                {doc.docType === 'IMAGE' ? (
                  <img
                    src={doc.sourceUrl}
                    alt="Source"
                    className="mt-3 max-h-80 rounded-xl border border-zinc-200"
                  />
                ) : (
                  <a
                    href={doc.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block rounded-xl border border-ai-100 bg-ai-50 px-3.5 py-2 text-sm font-medium text-ai-700 transition hover:bg-ai-100"
                  >
                    Open original file
                  </a>
                )}
              </div>
            )}
          </div>

          <ConfirmDialog
            open={dialog === 'cancel'}
            title="Cancel this document?"
            message="All extracted drafts will be deleted. Nothing is saved to your task list."
            confirmLabel="Discard drafts"
            danger
            busy={busy}
            onConfirm={handleCancel}
            onCancel={() => setDialog(null)}
          />
          <ConfirmDialog
            open={dialog === 'delete'}
            title="Delete this document?"
            message="The uploaded file and drafts are removed. Tasks already created from it are kept."
            confirmLabel="Delete"
            danger
            busy={busy}
            onConfirm={handleDelete}
            onCancel={() => setDialog(null)}
          />
        </>
      )}
    </Sheet>
  );
}
