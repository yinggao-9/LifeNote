const STYLES = {
  TODO: 'bg-info-50 text-info-700 ring-1 ring-info-100',
  DONE: 'bg-ok-50 text-ok-700 ring-1 ring-ok-100',
  CANCELLED: 'bg-zinc-100 text-zinc-400 line-through',
  POSTPONED: 'bg-warn-50 text-warn-700 ring-1 ring-warn-100',
  PENDING: 'bg-zinc-100 text-zinc-600',
  CONFIRMED: 'bg-ok-50 text-ok-700 ring-1 ring-ok-100',
  PENDING_CONFIRM: 'bg-ai-50 text-ai-700 ring-1 ring-ai-100',
  FAILED: 'bg-danger-50 text-danger-700 ring-1 ring-danger-100',
  DEADLINE: 'bg-warn-50 text-warn-700 ring-1 ring-warn-100',
  EVENING: 'bg-ai-50 text-ai-700 ring-1 ring-ai-100',
  MANUAL: 'bg-zinc-100 text-zinc-500',
  QUICK: 'bg-zinc-100 text-zinc-600',
  AI: 'bg-ai-50 text-ai-700 ring-1 ring-ai-100',
  TEXT: 'bg-zinc-100 text-zinc-500',
  IMAGE: 'bg-zinc-100 text-zinc-500',
  PDF: 'bg-zinc-100 text-zinc-500',
};

export default function StatusBadge({ value, label }) {
  if (!value) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        STYLES[value] || 'bg-zinc-100 text-zinc-600'
      }`}
    >
      {label || value.replace(/_/g, ' ')}
    </span>
  );
}
