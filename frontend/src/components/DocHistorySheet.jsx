import { useCallback, useEffect, useState } from 'react';
import { listDocuments } from '../api/documents';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import { formatInstant } from '../utils/format';
import { onDataChanged } from '../utils/events';
import Sheet from './Sheet';
import StatusBadge from './StatusBadge';
import Spinner from './Spinner';
import EmptyState from './EmptyState';
import ErrorBanner from './ErrorBanner';

// Submission history as a bottom sheet. Tapping a row opens the review
// sheet for that document via the ?doc= param.
export default function DocHistorySheet({ open, onClose, onPick }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError('');
    try {
      setDocs(await listDocuments());
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    return onDataChanged(load);
  }, [open, load]);

  return (
    <Sheet open={open} onClose={onClose} variant="center" title="Submission history">
      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {loading ? (
        <Spinner />
      ) : docs.length === 0 ? (
        <EmptyState title="No documents yet" hint="Submit your first material from the home screen." />
      ) : (
        <div className="space-y-2">
          {docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => onPick(doc.id)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white px-4 py-3 text-left transition hover:border-zinc-300 hover:shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <StatusBadge value={doc.docType} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">
                    {doc.filename || 'Pasted text'}
                  </p>
                  <p className="text-xs text-zinc-400">{formatInstant(doc.createdAt)}</p>
                </div>
              </div>
              <StatusBadge value={doc.status} />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
