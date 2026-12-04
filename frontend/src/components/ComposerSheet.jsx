import { useEffect, useState } from 'react';
import { submitDocument } from '../api/documents';
import { ApiError } from '../api/client';
import { formatValidationErrors, messageForCode } from '../utils/errors';
import Sheet from './Sheet';
import ErrorBanner from './ErrorBanner';

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp';

// AI extraction intake: pasted text or a file (PDF/PNG/JPG/WEBP).
// Extraction runs synchronously on the backend, so submit can take a while.
// On success the parent opens the review sheet for the returned document.
export default function ComposerSheet({ open, onClose, onSubmitted }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
    }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!file && !text.trim()) {
      setError('Provide some text or a file.');
      return;
    }
    setBusy(true);
    try {
      const res = await submitDocument({ file, text: text.trim() || undefined });
      setText('');
      setFile(null);
      // Open the review sheet whether extraction succeeded or failed;
      // the review sheet offers the retry action for failures.
      onSubmitted(res);
    } catch (err) {
      if (err instanceof ApiError && err.code === 400 && err.data) {
        setError(formatValidationErrors(err.data));
      } else if (err instanceof ApiError) {
        setError(messageForCode(err.code, err.message));
      } else {
        setError('Submit failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={busy ? undefined : onClose}
      variant="full"
      title="AI task drafts"
      subtitle="Upload a photo, PDF or paste text — AI extracts task drafts for you to review."
    >
      <form onSubmit={handleSubmit}>
        <div className="rounded-2xl border border-ai-100 bg-ai-50 px-4 py-3 text-sm text-ai-700">
          Nothing is saved until you review the drafts and confirm them.
        </div>

        <label className="mt-5 block text-sm font-medium text-zinc-700">
          Paste text (up to 20000 characters)
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            maxLength={20000}
            placeholder="Paste a notice, email or any material that contains tasks..."
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm shadow-sm transition focus:border-zinc-900 focus:outline-none"
          />
        </label>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-zinc-200" />
          <span className="text-xs font-medium text-zinc-400">OR</span>
          <div className="h-px flex-1 bg-zinc-200" />
        </div>

        <label className="block text-sm font-medium text-zinc-700">
          A file (PDF, PNG, JPG, WEBP, up to 10MB)
          <input
            type="file"
            accept={ACCEPT}
            onChange={(e) => setFile(e.target.files[0] || null)}
            className="mt-1.5 block w-full text-sm text-zinc-600 file:mr-3 file:rounded-xl file:border-0 file:bg-ai-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-ai-700 hover:file:bg-ai-100"
          />
        </label>
        {file && (
          <p className="mt-2 rounded-xl bg-zinc-100 px-3 py-2 text-xs text-zinc-600">
            Selected: {file.name}
          </p>
        )}

        <div className="mt-5">
          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-50"
        >
          {busy ? 'Analyzing... this can take a minute' : 'Analyze with AI'}
        </button>
      </form>
    </Sheet>
  );
}
