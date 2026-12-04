import { useSearchParams } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { shortTime, formatDateDisplay } from '../utils/format';

// Compact task card. Tapping it opens the task detail sheet (deep-linked
// via the ?task= search param so it survives refresh/share).
export default function TaskCard({ task }) {
  const [, setSearchParams] = useSearchParams();

  return (
    <button
      type="button"
      onClick={() => setSearchParams({ task: task.id })}
      className="block w-full rounded-2xl border border-zinc-200/80 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium leading-snug text-zinc-900">{task.title}</p>
        <StatusBadge value={task.status} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
        <span>{formatDateDisplay(task.dueDate)}</span>
        {task.dueTime && <span>{shortTime(task.dueTime)}</span>}
        {task.place && <span>{task.place}</span>}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <StatusBadge value={task.source} />
        {task.postponedFromTaskId && (
          <span className="text-xs text-warn-600">Postponed from earlier</span>
        )}
      </div>
    </button>
  );
}
